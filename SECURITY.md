# Security policy

ATS X-Ray handles CVs, which are full of personal data. The whole design is built around one
promise: **the file never leaves the user's device.** Security reports that could break that promise
are the most important issues this project can receive.

## Supported versions

| Version | Supported |
| --- | --- |
| 1.x (latest release, and the live site at `tools.iabd.dev/ats-xray`, mirrored at `abdullahafaq.github.io/ats-xray`) | Yes |
| Anything older | No, please upgrade |

Fixes ship to `main`. GitHub Pages redeploys automatically; tools.iabd.dev builds from `main` on its next deploy.

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report privately through GitHub Security Advisories:
**[Report a vulnerability](https://github.com/abdullahafaq/ats-xray/security/advisories/new)**
(Security tab → "Report a vulnerability").

Include what you can of:

- a description of the issue and its impact
- steps or a proof-of-concept file to reproduce it (a crafted PDF or DOCX is fine, but it must not
  contain anyone's real personal data)
- the browser and version you tested in

What to expect:

- acknowledgement within 3 working days
- an initial assessment within 7 days
- a fix or mitigation plan agreed with you, and credit in the advisory and changelog if you want it

Good-faith research that respects users' privacy and avoids disrupting the live site is welcome.

## Threat model

ATS X-Ray is a static single-page app with no backend. The realistic threats are therefore in the
browser, not on a server.

### Assets

1. The contents of the CV and job ad the user loads.
2. Scan history saved in the browser's localStorage (keys prefixed `atsx:`).
3. The integrity of the code served from GitHub Pages.

### Untrusted input

Every CV and job ad is treated as hostile input. PDF and DOCX are complex formats, and a crafted file
could try to exploit the parser, exhaust memory or CPU, or inject markup into the page.

| Threat | Mitigation |
| --- | --- |
| Data exfiltration (the file or extracted text is sent somewhere) | There is no backend and no code path that sends data. A strict Content Security Policy limits `connect-src`, `script-src`, `img-src` and `font-src` to the app's own origin, so injected or malicious code cannot make outbound requests either. No analytics, no third-party scripts, no remote fonts. |
| Malicious PDF exploiting the PDF engine | pdf.js runs with `isEvalSupported: false`, JavaScript in PDFs is never executed, and the worker is bundled locally rather than loaded from a CDN. |
| Wrong file type passed off by extension | Files are identified by magic bytes (`%PDF-` for PDF, a ZIP header plus `word/document.xml` for DOCX), not by extension or MIME type. Anything else is rejected with a clear message. |
| Oversized files | Files over 15 MB are rejected before parsing. Real CVs are a few hundred KB. |
| Zip bombs in DOCX | Two layers. The ZIP central directory is inspected before JSZip touches the archive, rejecting more than 2,000 entries, more than 50 MB of declared uncompressed data, or implausible compression ratios. Entries are then streamed with a running byte budget, so an archive that lies about its sizes is still stopped. |
| XML attacks in DOCX (entity expansion, external entities, deep nesting) | DOCX parts are read with a small purpose-built XML reader: `<!DOCTYPE>` is skipped and never interpreted, only the five predefined entities and numeric references are expanded (no "billion laughs"), the tree builder is iterative with a depth cap, and external resources referenced from a DOCX are never fetched. |
| Markup injection from CV text into the page (XSS) | Extracted text is rendered as text through React, never via `innerHTML` or `dangerouslySetInnerHTML`. Links found in a CV are displayed, never auto-opened, and only `http(s)` and `mailto` schemes are made clickable. |
| Tampered dependency or build | Dependencies are locked with `package-lock.json` and installed with `npm ci`. CI runs typecheck, lint, tests and build on every pull request. Dependabot raises update PRs weekly. Workflows run with least-privilege `permissions`. |
| Data left on shared computers | History stays in localStorage on that device only and can be cleared from the app. Nothing is synced. |

### Out of scope

- Attacks that require a compromised browser, operating system or malicious browser extension.
  Extensions can read any page you open; ATS X-Ray cannot defend against that.
- The privacy practices of the job sites and ATS vendors you apply to.
- Self-hosted forks that change the code or the Content Security Policy.

## Hardening checklist for contributors

- Do not add network calls, analytics, error-reporting services, CDN assets or remote fonts.
- Never render extracted text with `dangerouslySetInnerHTML`.
- Keep pdf.js options `isEvalSupported: false` and do not enable scripting.
- Keep or tighten the size and decompression limits (`src/engine/extract/sniff.ts`, `zip.ts`) when touching extraction.
- Do not commit real CVs. Test fixtures must be synthetic (see `npm run fixtures`).
