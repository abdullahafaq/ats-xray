/**
 * Text and font helpers shared by the PDF and DOCX extractors.
 */
import type { FontUsage, Line } from '../types'

/* ------------------------------------------------------------------------ */
/* Bullets                                                                   */
/* ------------------------------------------------------------------------ */

/** Glyphs people use as list markers. A trailing space or tab is required for "-", "*" and the dashes. */
const BULLET_GLYPHS = '•▪●◦‣►▶▸▹➢➤➔→✓✔✗☐■□▫◆◇○◉❖⁃∙·'
const BULLET_RE = new RegExp(`^\\s*(?:[${BULLET_GLYPHS}]\\s*|[-–—*]\\s+|\\(?\\d{1,2}[.)]\\s+|\\(?[a-z][.)]\\s+)`, 'u')

/** True when a line of text starts with a bullet glyph or list marker. */
export function startsWithBullet(text: string): boolean {
  return BULLET_RE.test(text)
}

/** Unicode private-use areas: icon fonts (Font Awesome, Material Icons, ...) map their glyphs here. */
export function isPrivateUse(codePoint: number): boolean {
  return (
    (codePoint >= 0xe000 && codePoint <= 0xf8ff) ||
    (codePoint >= 0xf0000 && codePoint <= 0xffffd) ||
    (codePoint >= 0x100000 && codePoint <= 0x10fffd)
  )
}

/**
 * Mark lines that start with an icon-font glyph as bullets, but only when the
 * same glyph opens at least two lines: a lone envelope icon before an email
 * address is decoration, a repeated one is being used as a list marker.
 */
export function markIconBullets(lines: Line[]): void {
  const counts = new Map<string, number>()
  const leading = lines.map((line) => {
    const first = line.text.trimStart().codePointAt(0)
    if (first === undefined || !isPrivateUse(first)) return undefined
    const glyph = String.fromCodePoint(first)
    counts.set(glyph, (counts.get(glyph) ?? 0) + 1)
    return glyph
  })
  lines.forEach((line, i) => {
    const glyph = leading[i]
    if (glyph !== undefined && (counts.get(glyph) ?? 0) >= 2) line.bullet = true
  })
}

/* ------------------------------------------------------------------------ */
/* Characters that trip up parsers                                           */
/* ------------------------------------------------------------------------ */

const MAX_UNUSUAL = 24

function isUnusual(codePoint: number): boolean {
  if (isPrivateUse(codePoint)) return true
  if (codePoint === 0xfffd) return true // replacement character: the PDF had no Unicode mapping
  if (codePoint >= 0xfb00 && codePoint <= 0xfb06) return true // ﬀ ﬁ ﬂ ﬃ ﬄ ﬅ ﬆ ligatures
  if (codePoint === 0x00ad) return true // soft hyphen splits words invisibly
  if (codePoint >= 0x200b && codePoint <= 0x200f) return true // zero-width and direction marks
  if (codePoint === 0x2060 || codePoint === 0xfeff) return true // word joiner, BOM
  if (codePoint < 0x20 && codePoint !== 0x09 && codePoint !== 0x0a && codePoint !== 0x0d) return true
  return false
}

/** Distinct parser-hostile characters in order of first appearance (capped). */
export function findUnusualCharacters(texts: Iterable<string>): string[] {
  const found = new Set<string>()
  for (const text of texts) {
    for (const char of text) {
      const codePoint = char.codePointAt(0)
      if (codePoint !== undefined && isUnusual(codePoint)) {
        found.add(char)
        if (found.size >= MAX_UNUSUAL) return [...found]
      }
    }
  }
  return [...found]
}

/** Readable label for a character, e.g. "U+F0E0 (icon glyph)". */
export function describeCharacter(char: string): string {
  const codePoint = char.codePointAt(0) ?? 0
  const hex = `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`
  if (isPrivateUse(codePoint)) return `${hex} (icon-font glyph)`
  if (codePoint === 0xfffd) return `${hex} (unreadable character)`
  if (codePoint >= 0xfb00 && codePoint <= 0xfb06) return `"${char}" ${hex} (ligature)`
  if (codePoint === 0x00ad) return `${hex} (soft hyphen)`
  if (codePoint >= 0x200b && codePoint <= 0x200f) return `${hex} (invisible character)`
  if (codePoint === 0x2060 || codePoint === 0xfeff) return `${hex} (invisible character)`
  return `${hex} (control character)`
}

/* ------------------------------------------------------------------------ */
/* Fonts                                                                     */
/* ------------------------------------------------------------------------ */

const BOLD_RE = /bold|black|heavy|semi-?bold|demi-?bold|extra-?bold|ultra-?bold|(?:^|[-,_ ])(?:sb|bd)$/i
const ITALIC_RE = /italic|oblique|(?:^|[-,_ ])(?:it|ital)$/i
const STYLE_WORDS =
  /(?:[-_ ]?(?:Regular|Bold|Black|Heavy|Semibold|SemiBold|Demibold|DemiBold|ExtraBold|UltraBold|Light|ExtraLight|UltraLight|Thin|Medium|Book|Italic|Oblique|Condensed|Narrow|BoldItalic|Variable|VF))+$/
const ICON_FONT_RE =
  /font\s?awesome|fontawesome|material\s?(icons|symbols)|glyphicons|ionicons|icomoon|feather|remixicon|bootstrap-?icons|wingdings|webdings|zapf\s?dingbats|dingbats|\bicons?\b|lineicons|tabler/i

const GENERIC_FAMILIES = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy'])

/** Bold weight implied by a font name such as "Calibri-Bold" or "Inter Semibold". */
export function isBoldFontName(name: string): boolean {
  return BOLD_RE.test(stripSubsetPrefix(name))
}

/** Italic style implied by a font name such as "Georgia-Italic". */
export function isItalicFontName(name: string): boolean {
  return ITALIC_RE.test(stripSubsetPrefix(name))
}

/** Icon and symbol fonts (Font Awesome, Wingdings, ...). */
export function isIconFont(name: string): boolean {
  return ICON_FONT_RE.test(name)
}

/** "ABCDEF+Calibri-Bold" -> "Calibri-Bold". */
export function stripSubsetPrefix(name: string): string {
  return name.replace(/^[A-Z]{6}\+/, '')
}

/**
 * Human family name from a PostScript-style font name:
 * "ABCDEF+TimesNewRomanPS-BoldMT" -> "Times New Roman", "Arial,Bold" -> "Arial".
 */
export function fontFamilyName(name: string): string {
  if (GENERIC_FAMILIES.has(name)) return name
  let base = stripSubsetPrefix(name).trim()
  base = base.split(',')[0] ?? base
  // "Calibri-Bold" -> "Calibri", but keep hyphenated families with no style suffix intact.
  const dash = base.indexOf('-')
  if (dash > 0) base = base.slice(0, dash)
  base = base.replace(/(?:PSMT|PS|MT)$/, '')
  base = base.replace(STYLE_WORDS, '')
  // CamelCase -> spaced words ("OpenSans" -> "Open Sans"), keeping acronyms together.
  base = base.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
  base = base.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim()
  return base || stripSubsetPrefix(name)
}

/** Aggregate per-run font names into FontUsage entries, most used first. */
export function summarizeFonts(fontNames: Iterable<string>): FontUsage[] {
  const counts = new Map<string, number>()
  for (const name of fontNames) counts.set(name, (counts.get(name) ?? 0) + 1)
  return [...counts.entries()]
    .map(([name, runs]) => ({ name, family: fontFamilyName(name), runs }))
    .sort((a, b) => b.runs - a.runs || a.name.localeCompare(b.name))
}

/* ------------------------------------------------------------------------ */
/* Misc                                                                      */
/* ------------------------------------------------------------------------ */

/** Collapse runs of whitespace (including tabs and NBSP) into single spaces. */
export function collapseWhitespace(text: string): string {
  return text.replace(/[\s\u00a0]+/g, ' ').trim()
}
