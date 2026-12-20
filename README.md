<div align="center">

<a href="https://tools.iabd.dev/ats-xray/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/brand/logo-light.svg">
    <img alt="ATS X-Ray" src="docs/brand/logo-light.svg" width="260">
  </picture>
</a>

### See your CV the way the robots do.

A free, private ATS checker for students and graduates. Drop in your CV, paste a job ad,
and see exactly what an applicant tracking system reads, what it misses, and what to fix first.
Your CV never leaves your device.

[![CI](https://github.com/abdullahafaq/ats-xray/actions/workflows/ci.yml/badge.svg)](https://github.com/abdullahafaq/ats-xray/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0071e3?style=flat-square)](LICENSE)
[![100% client-side](https://img.shields.io/badge/100%25-client--side-0071e3?style=flat-square)](docs/PRIVACY.md)
[![No tracking](https://img.shields.io/badge/tracking-none-1f8a3c?style=flat-square)](docs/PRIVACY.md)

**[Open ATS X-Ray](https://tools.iabd.dev/ats-xray/)** &nbsp;·&nbsp;
[How ATS parsing works](docs/HOW-ATS-PARSING-WORKS.md) &nbsp;·&nbsp;
[Architecture](docs/ARCHITECTURE.md) &nbsp;·&nbsp;
[Privacy](docs/PRIVACY.md)

<br>

<img src="docs/screenshot.png" alt="ATS X-Ray report overview: a score of 74 out of 100, the top problems to fix, and how the score is made" width="900">

</div>

---

## Why this exists

Most large employers, and plenty of small ones, put applications through an applicant tracking
system before a person reads them. The ATS turns your PDF or Word file into plain text, splits it
into fields and lets recruiters search and filter on it. If the text comes out scrambled, if your
email sits in a page header the parser skips, or if the job ad says "SQL" and your CV never does,
you can be filtered out without anyone reading a word. Nobody tells you why.

The tools that show you this problem mostly sit behind monthly subscriptions: Jobscan, Resume Worded,
Teal, Enhancv and others give a taste for free and charge for the full report. That is a real cost
for students sending dozens of applications a term, and every one of them asks you to upload a
document full of personal details to their servers.

ATS X-Ray does the job in your browser instead. No account, no upload, no limit, no paywall.

## Free vs paid

| | Jobscan | Resume Worded | Teal | **ATS X-Ray** |
| --- | --- | --- | --- | --- |
| Cost | Limited free scans, paid plan for more | Free score, paid plan for full feedback | Free tier, paid plan for advanced matching | **Free, MIT-licensed** |
| Account needed | Yes | Yes | Yes | **No** |
| Where your CV is processed | Their servers | Their servers | Their servers | **Only in your browser** |
| Scan limit | Capped on free | Capped on free | Capped on free | **None** |
| Job-ad keyword match | Yes (full report on paid plan) | Paid plan | Paid plan | **Yes** |
| Raw text an ATS extracts, with reading-order overlay | Not a focus | Not a focus | Not a focus | **Yes** |
| Line-by-line bullet feedback | Partial | Paid plan | Partial | **Yes** |
| Source code you can audit | No | No | No | **Yes** |

<sub>Competitor plans change often. The table describes their free and paid tiers in general terms
as publicly presented at the time of writing; check each product for current details.
ATS X-Ray is not affiliated with any of them.</sub>

## What you get

### What the ATS reads
The core view. ATS X-Ray extracts your CV the way a simple parser does, in raw content-stream order,
and shows it side by side with your page. A reading-order overlay draws the path the parser actually
took, so a two-column layout that comes out as "Python Software Intern 2023 Teamwork Acme Ltd"
is obvious at a glance.

### Parsing and formatting checks
Multi-column layouts, tables, text boxes, content in headers and footers, icon fonts and
private-use glyphs, images and scanned pages with no real text, unusual fonts, links hidden behind
anchor text, and file names like `CV_final_v3 (2).pdf`. Each finding explains why it matters and how
to fix it.

### Job-ad match
Paste a job ad and get a match score built from weighted keywords, split into **required** and
**preferred**. Acronyms and aliases are matched (JS and JavaScript, ML and machine learning,
Postgres and PostgreSQL). It flags skills that appear in your skills list but are **never proven**
in your experience or projects, and checks years of experience, degree level and job title against
what the ad asks for.

### Bullet points
Every bullet point is scored and flagged for weak openers ("Responsible for", "Helped with"),
missing metrics, first person, passive voice, buzzwords, repeated verbs and tense that does not
match the role's dates. Each flag comes with a concrete fix tip, not a vague "be more specific".

### Form autofill
When you click "Apply with CV" on Workday or Greenhouse-style forms, the system pre-fills fields
from your file. ATS X-Ray simulates that form so you can see if your name, email, current title,
school and graduation date land in the right boxes, and how confident the parse was.

### 6-second skim
Recruiters skim. A heatmap shows where the eye lands first on your page (name, current title,
companies, schools, headings) and whether the things you want seen are in those spots.

### Experience timeline
Your roles on a timeline with total experience (overlaps merged), gaps called out, and mixed date
formats flagged.

### Overview and to-do list
The report opens on an overview: your score in one plain sentence and the few things to fix first. The to-do list has every issue across every check, most damaging first, so you know what to do in the
twenty minutes before a deadline.

### History, report and export
Past scans are kept locally in your browser so you can compare versions of your CV. Print a
clean report, or export an ATS-safe plain-text version of your CV for copy-paste application forms.

### And the basics
PDF and DOCX. Dark and light themes. Nothing to install, nothing to sign up for.

## Privacy

Your CV is personal data: name, phone, address, education and work history. ATS X-Ray is built so
that it physically cannot send it anywhere.

- Files are read with the browser's File API and parsed in memory, on your device.
- The app makes no network requests with your data. There is no backend, no analytics, no cookies,
  no third-party scripts, no fonts or assets loaded from CDNs.
- A strict Content Security Policy blocks outbound connections, so even a bug could not upload
  your file.
- Scan history stays in your browser's own storage on your device, and you can clear it at any time.

Details in [docs/PRIVACY.md](docs/PRIVACY.md). Security model in [SECURITY.md](SECURITY.md).

## How it works

```
 PDF / DOCX
     │
     ▼
 1. Extraction ───────── pdf.js (eval disabled) for PDF text runs, fonts, links and images
     │                   JSZip + XML parsing for DOCX paragraphs, tables, headers and footers
     ▼
 2. Layout reconstruction  runs → lines → columns; two reading orders:
     │                     visual (how you read it) and naive ATS stream (how a parser reads it)
     ▼
 3. Structure            sections and headings, contact details, positions and dates,
     │                   experience timeline, autofill fields
     ▼
 4. Content              bullet analysis, action verbs, metrics, buzzwords, readability, skim zones
     ▼
 5. Job match            job-ad parsing, skills taxonomy with aliases, required vs preferred,
     │                   years / degree / title checks
     ▼
 6. Scoring              parsing, formatting, sections, content and match sub-scores,
                         issues ranked by severity into one fix list
```

The engine in `src/engine` is plain TypeScript with no DOM, network or storage access. After
extraction every step is pure and synchronous: the same CV and job ad always produce the same report.
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the module map, and
[docs/HOW-ATS-PARSING-WORKS.md](docs/HOW-ATS-PARSING-WORKS.md) for the background on why columns,
tables and headers cause trouble.

## Tech stack

| Area | Choice |
| --- | --- |
| UI | React 19, Tailwind CSS v4, Motion, Lucide icons |
| Language | TypeScript (strict) |
| Build | Vite 8 |
| PDF | pdf.js (`pdfjs-dist`), local worker, eval disabled |
| DOCX | JSZip with a zip-bomb guard, plus a small hardened XML reader |
| Type | Inter and JetBrains Mono, self-hosted |
| Quality | Vitest, oxlint, GitHub Actions CI |
| Hosting | tools.iabd.dev (Cloudflare Pages), static files only; the old GitHub Pages address redirects there |

## Getting started

You need Node.js 22.13 or newer (see [`.nvmrc`](.nvmrc)) and npm.

```bash
git clone https://github.com/abdullahafaq/ats-xray.git
cd ats-xray
npm ci
npm run dev        # start the dev server
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start Vite in development mode |
| `npm run build` | Type-check and build the static site into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run check` | Type-check, lint and run the test suite |
| `npm run fixtures` | Regenerate the synthetic test CVs used by the tests |
| `npm test` | Run the tests once |

The production build is a folder of static files with relative paths, so it can be served from
any static host or sub-path: GitHub Pages, Netlify, Cloudflare Pages or an S3 bucket.

## Project structure

```
ats-xray/
├── .github/              CI, GitHub Pages redirect deploy, issue and PR templates
├── docs/                 Architecture, ATS explainer, privacy, brand assets
├── pages-redirect/       What GitHub Pages serves: a redirect to tools.iabd.dev/ats-xray
├── public/               Favicon, logo, social image, sample CVs
├── scripts/              Synthetic fixture generator for tests
└── src/
    ├── engine/           Analysis engine: pure TypeScript, no DOM or network
    │   ├── extract/      PDF and DOCX extraction, layout and reading-order reconstruction
    │   ├── content/      Sections, contact, experience, bullets, stats, skim zones
    │   ├── match/        Job-ad parsing, skills taxonomy, keyword matching
    │   ├── analyze.ts    Runs every layer and scores the result
    │   ├── types.ts      Shared contracts between engine and UI
    │   └── index.ts      Public entry point
    ├── ui/               React components
    ├── App.tsx
    └── main.tsx
```

## Roadmap

- [ ] Rewrite suggestions from a small on-device model that runs in the browser (WebGPU), still with no server
- [ ] More languages for section headings, dates and the skills taxonomy
- [ ] Browser extension that runs the match straight from a job board listing
- [ ] First-class support for LinkedIn "Save to PDF" profile exports
- [ ] Cover letter keyword check against the same job ad
- [ ] Side-by-side diff between two versions of a CV from your history

Ideas and votes are welcome in [issues](https://github.com/abdullahafaq/ats-xray/issues).

## Contributing

Bug reports, parsing failures, new skills for the taxonomy and new checks are all welcome.
Read [CONTRIBUTING.md](CONTRIBUTING.md) to get set up. Please never attach a real CV with personal
details to a public issue; the [parsing problem template](.github/ISSUE_TEMPLATE/parsing_problem.yml)
explains how to share an anonymised one.

## A note on accuracy

There is no single "ATS". Workday, Greenhouse, Lever, iCIMS, Taleo and the rest all parse
differently and change over time, and recruiters configure them differently. ATS X-Ray models the
failure modes they have in common and is deliberately conservative. Treat the score as a guide to
what to fix, not as a prediction of whether you will get an interview.

## License

[MIT](LICENSE) © 2026 Abdullah Afaq
