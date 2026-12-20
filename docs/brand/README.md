# ATS X-Ray brand

**Tagline:** Check your CV before a robot rejects it.

The look is a calm, Apple-style utility: system type, a soft grey canvas, white cards and one blue
for actions. Red, orange and green appear only when they mean something (a problem, a warning,
a pass). Clarity first: every screen should say what it shows and what to do next.

## Mark

A blue rounded tile holding a page with a folded corner, crossed by a white scan line.

| File | Use |
| --- | --- |
| `mark.svg` | The tile on its own |
| `favicon.svg` | Favicon (also at `public/favicon.svg`) |
| `logo.svg`, `logo-light.svg` | Tile and wordmark for light backgrounds (also at `public/logo.svg`) |
| `logo-dark.svg` | Tile and wordmark for dark backgrounds |
| `apple-touch-icon.svg` | Source for `public/apple-touch-icon.png` (180×180, square; iOS rounds it) |
| `og-image.svg` | Source for `public/og-image.png` (1200×630 social preview) |

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| Canvas | `#f5f5f7` | `#000000` | Page background |
| Surface | `#ffffff` | `#1c1c1e` | Cards |
| Ink | `#1d1d1f` | `#f5f5f7` | Primary text |
| Muted | `#6e6e73` | `#98989d` | Secondary text |
| Accent | `#0071e3` | `#0a84ff` | Buttons, links, the mark |
| Critical | `#d70015` | `#ff453a` | Must-fix problems |
| Warning | `#c15c00` | `#ff9f0a` | Should-fix problems |
| Pass | `#1f8a3c` | `#30d158` | Passed checks, matched keywords |

## Type

The platform's system font (SF Pro on Apple devices, Segoe UI on Windows, Roboto on Android).
Headings are semibold with slightly tightened tracking. JetBrains Mono is used only for the raw text
an ATS extracts, because that text is the thing being shown.
