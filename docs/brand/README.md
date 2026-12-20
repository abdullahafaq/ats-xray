# ATS X-Ray brand

**Tagline:** See your CV the way the robots do.

The visual idea is a lightbox and a radiograph: a dark film, a document outline, and a single cyan
scan line that reveals what a machine reads. Keep it quiet and technical. One glow per composition,
not glow on everything.

## Mark

A document outline with a folded corner, crossed by a horizontal glowing scan line. Text bars above
the line are "read" (cyan), bars below are not yet scanned (dim).

| File | Use |
| --- | --- |
| `mark.svg` | App icon tile, 64×64, dark background |
| `favicon.svg` | Simplified mark for 16–32 px (also at `public/favicon.svg`) |
| `logo.svg` | Mark and wordmark for dark backgrounds (also at `public/logo.svg`) |
| `logo-light.svg` | Mark and wordmark for light backgrounds |
| `apple-touch-icon.svg` | Source for `public/apple-touch-icon.png` (180×180, square; iOS rounds it) |
| `og-image.svg` | Source for `public/og-image.png` (1200×630 social preview) |

Give the mark clear space of at least a quarter of its width on every side. Do not recolour the scan
line, add effects, or set the wordmark in another typeface.

## Colour

| Token | Hex | Use |
| --- | --- | --- |
| Background | `#05080d` | Page, the "film" |
| Surface 1 | `#0b121b` | Cards, the document |
| Surface 2 | `#101a26` | Raised panels, readouts |
| Line | `#1d3142` | Hairlines and borders |
| Ink | `#eaf6f8` | Primary text on dark |
| Muted | `#8ea4b5` | Secondary text |
| Phosphor | `#7df9ff` | Accent, scan line, "read" state |
| Critical | `#ff5d6c` | Critical issues |
| Warning | `#ffb547` | Warnings, naive reading-order path |
| Info | `#7aa7ff` | Informational findings |
| Pass | `#5be49b` | Passed checks, matched keywords |

On light backgrounds the accent darkens to `#0891a6` for text so it keeps contrast.

## Type

- **Inter** for interface and headings.
- **JetBrains Mono** for anything the machine "sees": the raw ATS text, readouts, code.

Both are self-hosted in the app. The SVG sources use system font fallbacks
(`SF Pro`, `Segoe UI`, `Helvetica`, `Menlo`) so they render anywhere without web fonts.

## Regenerating the PNGs

The PNGs are rendered from the SVG sources with headless Chrome:

```bash
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"   # or google-chrome / chromium
"$CHROME" --headless=new --hide-scrollbars --force-device-scale-factor=1 \
  --window-size=1200,630 --screenshot=public/og-image.png "file://$PWD/docs/brand/og-image.svg"
"$CHROME" --headless=new --hide-scrollbars --force-device-scale-factor=1 \
  --window-size=180,180 --screenshot=public/apple-touch-icon.png "file://$PWD/docs/brand/apple-touch-icon.svg"
```

Then check the size with `sips -g pixelWidth -g pixelHeight <file>` (macOS) or `file <file>`.
