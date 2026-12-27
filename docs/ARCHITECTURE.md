# Architecture

ATS X-Ray is a static single-page app. There is no server: the browser downloads the app once,
and everything after that, from reading the file to scoring it, happens on the user's device.

The code is split in two:

- **`src/engine`**: a pure TypeScript analysis engine. It knows nothing about React, the page,
  storage or the network. Given the bytes of a CV (and optionally a job ad), it returns a `Report`.
- **`src/ui`**: React components that render a `Report` and handle files, themes, history and export.

The contract between them is [`src/engine/types.ts`](../src/engine/types.ts). If you read one file,
read that one.

## Data flow

```mermaid
flowchart TD
    F[File: PDF or DOCX] -->|"file.arrayBuffer()"| X

    subgraph extract ["extract/ (async)"]
        X["extractDocument(data, fileName)"]
        X --> PDF["PDF: pdf.js in a local worker<br/>text runs, fonts, links, images"]
        X --> DOCX["DOCX: JSZip<br/>document, tables, text boxes,<br/>headers and footers"]
        PDF --> L["Layout reconstruction<br/>runs → lines → columns<br/>visual order + naive ATS order"]
        DOCX --> L
    end

    L --> D[(ExtractedDocument)]

    D --> A["analyze(doc, jobDescription?)  (pure, sync)"]

    subgraph analyze ["analyze.ts"]
        A --> S["content/ detectSections"]
        S --> C["extractContact"]
        S --> E["analyzeExperience"]
        C --> AF["buildAutofill"]
        E --> AF
        S --> B["analyzeBullets"]
        B --> ST["computeStats"]
        S --> SK["computeSkim"]
        S --> M["match/ matchJob<br/>(only with a job ad)"]
        E --> M
        A --> D2["extract/ extractionIssues"]
        D2 --> I
        C --> I["contentIssues"]
        B --> I
        E --> I
        M --> SC["Scoring + issue ranking"]
        I --> SC
    end

    SC --> R[(Report)]
    R --> UI["src/ui: views, fix list,<br/>history, print, text export"]
```

The UI calls a single function:

```ts
// src/engine/index.ts
analyzeFile(file: File, jobDescription?: string): Promise<Report>
```

which is `extractDocument` followed by `analyze`. Only extraction is asynchronous (pdf.js works in a
worker and DOCX needs unzipping). Everything after it is synchronous and deterministic: the same
document and job ad always give the same report, apart from the `createdAt` timestamp. That makes
the engine easy to test and means re-running a match against a new job ad is instant, because the
document does not need to be extracted again.

## Module map

| Module | Responsibility | Main exports |
| --- | --- | --- |
| `engine/types.ts` | Every shared type: extraction output, issues, sections, experience, bullets, match, report | `ExtractedDocument`, `Issue`, `Report`, … |
| `engine/extract/` | Validate the file (magic bytes, size limits, zip-bomb guard), extract text runs, rebuild lines and columns, compute both reading orders, collect fonts, links, images, headers and footers | `extractDocument`, `extractionIssues`, `ExtractError` |
| `engine/extract/pdfjs.ts` | The single place pdf.js is loaded and its local worker wired up, shared with the UI page renderer | `loadPdfjs` |
| `engine/content/` | Section detection, contact parsing, experience and date parsing, gaps, autofill simulation, bullet analysis, content statistics, skim zones, content issues | `detectSections`, `extractContact`, `analyzeExperience`, `buildAutofill`, `analyzeBullets`, `computeStats`, `computeSkim`, `contentIssues` |
| `engine/match/` | Job-ad parsing into a `JobProfile`, skills taxonomy with aliases, keyword weighting, required vs preferred, proof detection, years, degree and title checks | `parseJob`, `matchJob` |
| `engine/analyze.ts` | Orchestrates the layers, merges and ranks issues, computes the `ScoreBreakdown` | `analyze` |
| `engine/index.ts` | Public entry point for the UI | `analyzeFile` and re-exports |
| `engine/testing.ts` | `docFromText()` builds an `ExtractedDocument` from plain text so layers can be tested without PDFs | `docFromText` |
| `src/ui/` | Components, page renderer, overlays, history, theming, print and export | |

## Key data structures

### `ExtractedDocument`

The output of extraction and the input to everything else.

- `lines: Line[]` are the visual lines of the CV **in human reading order**: columns are read
  top-to-bottom one at a time. `lines[i].index === i`.
- Each `Line` also carries `atsOrder`, its position in the **naive parser order**: the order text
  appears in the file's content stream, which is roughly what a simple ATS reads. For a clean
  single-column CV the two orders agree. For a two-column CV they diverge, and the "What the ATS
  reads" view and its reading-order overlay are built from that difference.
- `atsText` and `visualText` are the same content joined in those two orders.
- `column`, `bullet`, `bold`, `fontSize` and the box (`x`, `y`, `width`, `height` in PDF points,
  origin top-left) let later layers reason about headings and structure, and let the UI draw
  highlights exactly on the rendered page.
- `layout` summarises risk factors: column count per page, tables, header and footer text, images,
  suspected scans and unusual characters.

### Line indexes as the shared coordinate system

Almost every finding points back to the page through a line index: `Issue.evidence[].line`,
`Section.startLine`/`endLine`, `Position.line`, `BulletAnalysis.line`, `KeywordMatch.lines`,
`AutofillField.line`, `SkimZone.line`. The UI only needs `doc.lines[i]` to highlight any of them,
so new checks get on-page highlighting for free.

### `Issue`

Every check, in every layer, reports through the same shape: a stable kebab-case `id`, a `category`,
a `severity` (`critical`, `warning`, `info`, `pass`), a plain-English `title` and `detail`, an
optional concrete `fix` and optional `evidence`. `analyze` merges issues from all layers and sorts
them most severe first, which is what the prioritised fix checklist shows.

### `Report`

```
Report
├── doc          ExtractedDocument
├── score        ScoreBreakdown  { overall, parsing, formatting, sections, content, match? }
├── issues       Issue[]         all layers, most severe first
├── sections     Section[]
├── contact      ContactInfo
├── autofill     AutofillField[] simulated application form
├── experience   ExperienceSummary  positions, total months, gaps, date formats
├── bullets      BulletAnalysis[]   flags, score and tips per bullet
├── stats        ContentStats       words, quantified ratio, verbs, buzzwords, reading ease
├── skim         SkimZone[]         6-second skim heatmap
├── match?       MatchResult        only when a job ad is provided
└── createdAt    ISO timestamp
```

The overall score is a weighted blend of the sub-scores. `match` is included only when a job ad is
given, so the score without a job ad is about the CV's readability to machines and people, and the
score with one also reflects fit.

## Design rules

1. **No egress.** The engine has no network, DOM or storage access, and the app has no backend.
   The Content Security Policy enforces this at runtime.
2. **Pure after extraction.** No hidden state, no randomness, no clocks (except `createdAt`).
3. **Pessimistic by default.** The naive reading order models the simplest parser that might handle
   the CV. If a CV reads cleanly that way, it will read cleanly in better parsers too.
4. **Explain, don't just score.** Every point lost should be traceable to an `Issue` with a fix.
5. **Hostile input.** Files are validated by content, not extension, and every limit (size,
   decompressed bytes, entry count) fails closed with a clear message.

## Testing

- Unit tests sit next to the code as `*.test.ts` and run in Node with Vitest.
- Structure, content and match layers are tested with `docFromText()` inputs.
- Extraction is tested against synthetic PDFs produced by `npm run fixtures`, never real CVs.
- CI runs typecheck, lint, tests and a production build on every push and pull request.

## Build and deploy

`npm run build` type-checks and produces a static `dist/` with relative asset paths (`base: './'`),
so it works under `/ats-xray/` on any sub-path. The main copy is https://tools.iabd.dev/ats-xray/
(the canonical URL in `index.html`): the tools.iabd.dev site fetches this repository's `main`,
runs `npm ci && npm run build` and serves `dist/`, each time that site deploys. Two rules keep that
working: the build must stay `npm ci && npm run build` → `dist/`, and it must load nothing from
other domains. The old address, `abdullahafaq.github.io/ats-xray`, now only redirects there: `deploy.yml`
publishes `pages-redirect/` (an `index.html` and `404.html` that forward to tools.iabd.dev and
keep the `#/route`).

## Living inside another site

ATS X-Ray works on its own. A site that hosts it next to other tools may add a menu to the page, and the two then talk through
events on `window` (`src/ui/hooks/useSiteMenu.ts`):

| Event | From | Meaning |
| --- | --- | --- |
| `tools:ready` | site | There is a menu. Its shortcut is in `data-tools-menu` on `<html>`. The app shows a button for it. |
| `tools:actions` | site | The menu is opening. The app adds `{ label, words?, run }` for each thing it can do to the array in `detail`. |
| `tools:menu` | app | The button was pressed: open the menu. |

Action labels never contain anything from the CV.
