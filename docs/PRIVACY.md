# Privacy

**Short version:** your CV and the job ads you paste are processed entirely in your browser. They are
never uploaded, stored on a server, shared or sold. There is no account, no analytics, no cookies and
no tracking.

Last updated: 28 December 2026.

## What happens to your CV

1. You choose or drop a file. The browser reads it into memory with the standard File API.
2. ATS X-Ray parses it on your device: pdf.js for PDFs (in a web worker bundled with the app) and
   JSZip for Word documents.
3. The analysis runs in the same browser tab. The results are shown to you and nowhere else.

If you come from another tool on the same site that made your CV, such as
[Shortlist](https://tools.iabd.dev/shortlist/), step 1 is done for you: that page leaves the file, and
the job ad if you added one, in your browser's own storage (IndexedDB), and ATS X-Ray picks it up and
deletes it in the same step. It is never part of the address, it can be opened once, and it is refused
if it is more than two minutes old.

At no point is the file, the extracted text or the job ad sent over the network. There is no server
that could receive it: ATS X-Ray is a set of static files.

## What is stored, and where

Some things are saved in your browser's `localStorage`, on your device only, under keys that start
with `atsx:`:

| What | Why |
| --- | --- |
| Theme preference (dark or light) | So the app opens the way you left it |
| Scan history | So you can compare versions of your CV over time |
| Small UI preferences | So views open the way you left them |

This data never leaves your browser and is not synced anywhere. To remove it:

- clear your history from within the app, or
- clear site data for the ATS X-Ray site in your browser settings, or
- use a private or incognito window, where nothing persists after you close it.

If you use a shared or public computer, clear your history before you leave.

## What is not collected

- No analytics or telemetry of any kind
- No cookies
- No advertising or third-party tracking scripts
- No fonts, scripts or images loaded from third-party servers or CDNs
- No error-reporting services
- No account, email address or sign-in

## Hosting

The main copy is at [tools.iabd.dev/ats-xray](https://tools.iabd.dev/ats-xray/), served by
Cloudflare Pages. The old address on GitHub Pages (`abdullahafaq.github.io/ats-xray`) only
redirects there. Like any web host, each receives standard technical information when your browser downloads the app's
files (for example your IP address and browser user agent) and may log it for security and
operations. That happens before your CV is ever involved, and neither host ever sees your CV or
job ad. The app itself loads nothing from any other domain. See the
[tools.iabd.dev privacy page](https://tools.iabd.dev/privacy/) and the
[GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

If you would rather not use a hosted copy at all, you can run ATS X-Ray yourself; see the
[README](../README.md#getting-started).

## How you can check

You do not have to take this on trust:

- **Watch the network.** Open your browser's developer tools (F12), go to the Network tab, then load
  and analyse a CV. You will see the app's own files load and nothing sent afterwards.
- **Read the policy.** The page ships a strict Content Security Policy that only allows connections
  to its own origin. You can see it in the page source.
- **Read the code.** Everything is open source under the MIT licence at
  [github.com/abdullahafaq/ats-xray](https://github.com/abdullahafaq/ats-xray).

## Exports

The printable report and the plain-text export are created in your browser and saved through your
browser's normal print or download dialog. Where they go after that is up to you.

## Changes

Any change to this notice will be recorded in the [changelog](../CHANGELOG.md). A change that
involved sending data off the device would go against the purpose of the project and is not planned.

## Questions

Open an issue at [github.com/abdullahafaq/ats-xray/issues](https://github.com/abdullahafaq/ats-xray/issues),
without including any personal data. For security concerns, see [SECURITY.md](../SECURITY.md).
