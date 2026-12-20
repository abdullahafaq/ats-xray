# Contributing to ATS X-Ray

Thanks for helping. ATS X-Ray exists so that students and graduates do not have to pay a monthly
fee to find out why their CV is being filtered out. Every parsing fix, new skill and sharper check
makes it more useful for the next person.

## Ground rules

1. **The CV never leaves the device.** No network requests, analytics, error-reporting services,
   CDN assets or remote fonts. Pull requests that add any of these will not be merged.
2. **No real personal data**, anywhere: code, tests, fixtures, screenshots or issues. Use synthetic
   CVs.
3. **Be honest with users.** ATSs vary. Checks should explain *why* something can cause problems and
   avoid claiming certainty that no tool can have.
4. Be kind. This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Setting up

Requirements: Node.js 22.13 or newer (see [`.nvmrc`](.nvmrc); `nvm use` picks it up) and npm.

```bash
git clone https://github.com/abdullahafaq/ats-xray.git
cd ats-xray
npm ci
npm run dev
```

Before you push:

```bash
npm run check   # typecheck + lint + tests
npm run build   # make sure the production build still works
```

`npm run fixtures` regenerates the synthetic PDF fixtures used by the extraction tests.
Run it after changing the fixture generator.

## Where things live

```
src/engine/          Pure TypeScript analysis engine. No DOM, no network, no storage.
  types.ts           Contracts shared by engine and UI. Read this first.
  extract/           PDF (pdf.js) and DOCX (JSZip) extraction, layout and reading order
  content/           Sections, contact, experience, bullets, stats, skim zones
  match/             Job-ad parsing, skills taxonomy, keyword matching
  analyze.ts         Runs the layers, merges issues and computes the score
  testing.ts         docFromText(): build an ExtractedDocument from plain text for tests
src/ui/              React components
```

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains the data flow in detail.

## Branches and commits

- Branch from `main`. Name branches by type: `fix/docx-header-contact`, `feat/cover-letter-check`,
  `skills/add-data-engineering`, `docs/ats-explainer-tables`.
- Use [Conventional Commits](https://www.conventionalcommits.org/):

  ```
  feat(match): treat "k8s" as an alias of Kubernetes
  fix(extract): keep reading order for right-aligned dates
  docs: explain text boxes in the ATS explainer
  test(content): cover "Present" and "Current" end dates
  chore(deps): bump pdfjs-dist
  ```

- Keep pull requests focused. One fix or feature per PR is easiest to review.
- Fill in the pull request template, including how you tested.

## Tests are required

Every change to `src/engine` needs tests. The engine is pure, so tests are fast and need no browser.

- For structure, content and match logic, build input with `docFromText()` from
  `src/engine/testing.ts`:

  ```ts
  import { docFromText } from '../testing'
  import { detectSections } from '.'

  it('recognises "Work History" as experience', () => {
    const doc = docFromText(`Jane Doe
  jane@example.com
  **WORK HISTORY**
  • Built a thing that did a thing`)
    expect(detectSections(doc).some((s) => s.kind === 'experience')).toBe(true)
  })
  ```

- For extraction (columns, tables, headers, fonts), add a synthetic PDF to the fixture generator
  rather than committing a real file.
- A parsing bug report should become a regression test before it becomes a fix.

Test files sit next to the code they test as `*.test.ts`.

## Adding skills to the taxonomy

The job match is only as good as the skills it knows. The taxonomy lives in `src/engine/match/`.
Each entry has:

- a **canonical name**, spelled the way employers usually write it (`PostgreSQL`, `Node.js`, `CI/CD`)
- a **kind**, one of the `KeywordKind` values in `types.ts`: `hard`, `tool`, `soft`, `certification`,
  `degree`, `title` or `domain`
- **aliases**: abbreviations, alternative spellings and common variants (`postgres`, `psql`;
  `nodejs`, `node`)

Guidelines:

- Add aliases that genuinely mean the same thing. "React" and "React.js" are aliases; "React" and
  "React Native" are different skills.
- Watch for aliases that are ordinary English words or too short to be safe ("Go", "R", "C"). Make
  sure they only match in a skills context, and add tests for false positives
  ("I go to university" must not match the Go language).
- Add a test that a job ad using one spelling matches a CV using another.
- Group additions by field in one PR (e.g. "data engineering skills") so they are easy to review.

## Adding a check

A check is a function that looks at the extracted document or the analysis and returns `Issue`
objects (see `Issue` in `src/engine/types.ts`).

1. **Pick the right layer.**
   - About the file itself (layout, fonts, images, headers and footers): `src/engine/extract/`,
     returned from `extractionIssues()`.
   - About sections, contact details, dates or bullets: `src/engine/content/`, returned from
     `contentIssues()`.
   - About the job ad: `src/engine/match/`, returned in `MatchResult.issues`.
2. **Give it a stable kebab-case `id`** (`contact-in-header`, `date-format-mixed`). The UI and saved
   history rely on ids staying the same.
3. **Choose the severity honestly.**
   - `critical`: likely to lose information in many ATSs or get the CV rejected (contact details only
     in a page header, a scanned image with no text).
   - `warning`: often causes problems or weakens the CV (two columns, no metrics in most bullets).
   - `info`: worth knowing, low risk.
   - `pass`: a check the CV passed, shown as reassurance.
4. **Write for a student at midnight before a deadline.** `title` says what is wrong in a few words.
   `detail` explains why it matters in one or two sentences. `fix` says exactly what to do.
5. **Attach `evidence`** with line indexes wherever possible so the UI can highlight the problem on
   the page.
6. **Test both sides**: a CV that should trigger the check and one that should not.

## Reporting bugs and parsing problems

Use the [issue templates](https://github.com/abdullahafaq/ats-xray/issues/new/choose). If a specific
CV causes the problem, make an anonymised copy (fake name, contact details, employers and schools;
same template, layout and fonts), confirm it still reproduces, and attach that. Never attach a real
CV.

Security issues go through [private advisories](SECURITY.md), not public issues.

## License

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).
