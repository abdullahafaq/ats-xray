# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- A CV made by another tool on the same site (Shortlist on tools.iabd.dev) can open here already
  loaded and checked. It is handed over inside the browser, opened once and deleted.
- Where the site around the app has its own Cmd+K menu (tools.iabd.dev), the app offers its actions to it and shows a button for
  it. Nothing changes anywhere else, and nothing is sent.

### Changed

- Production builds no longer include a source map. The code is all here on GitHub, and the map was 2.8 MB.

## [1.0.0] - 2026-12-20

First public release.

### Added

- **What the ATS reads**: raw-text view of the CV in naive parser order, side by side with the page,
  with a reading-order overlay that exposes scrambled multi-column layouts.
- **Parsing and formatting checks**: columns, tables, text boxes, header and footer content, icon
  fonts and unusual characters, images and scanned pages, fonts, links hidden behind anchor text,
  and file naming.
- **Job-ad match**: weighted keyword score with required vs preferred keywords, acronym and alias
  matching, "listed but never proven" skills, and years of experience, degree and job title checks.
- **Bullet Doctor**: per-bullet scoring for weak openers, missing metrics, first person, passive
  voice, buzzwords, repeated verbs and tense, each with a fix tip.
- **Autofill Preview**: simulation of how an ATS application form pre-fills from the CV, with a
  confidence for each field.
- **6-Second Skim**: heatmap of where a recruiter's eye lands first.
- **Experience timeline** with total experience, gap detection and date-format consistency.
- **Prioritised fix checklist** combining every issue, most severe first.
- **Scan history** stored locally in the browser.
- **Printable report** and **ATS-safe plain-text export**.
- PDF and DOCX support.
- Dark and light themes.
- Privacy and security hardening: fully client-side processing, strict Content Security Policy,
  pdf.js with eval disabled, magic-byte file detection, file size limits and a zip-bomb guard.
- CI (typecheck, lint, tests, build) and automatic deployment to GitHub Pages.
- Documentation: architecture, an explainer on how ATS parsing works, privacy notice, security
  policy and contributing guide.

[Unreleased]: https://github.com/abdullahafaq/ats-xray/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/abdullahafaq/ats-xray/releases/tag/v1.0.0
