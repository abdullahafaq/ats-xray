/**
 * Small text helpers shared by the content layer. Everything here is pure and
 * locale-independent so results are identical in every browser.
 */
import type { Line } from '../types'

/** Leading bullet glyph or list marker, including icon-font glyphs from the Unicode private-use area. */
const BULLET_PREFIX_RE = /^\s*(?:[•▪●◦○■□▫►▶▸➢➤➔→✓✔‣⁃∙·\uE000-\uF8FF]\s*|[-–—*~]\s+|\(?\d{1,2}[.)]\s+)/u

/** Remove a leading bullet glyph or list marker. */
export function stripBullet(text: string): string {
  return text.replace(BULLET_PREFIX_RE, '').trim()
}

/** Word-ish tokens: start with a letter or digit, may contain apostrophes, hyphens and a few symbols. */
export function tokens(text: string): string[] {
  return text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.%+#&/-]*/gu) ?? []
}

/** Number of words in a piece of text. */
export function countWords(text: string): number {
  return tokens(text).length
}

/** Lowercase a token and strip trailing punctuation and curly apostrophes. */
export function normalizeToken(token: string): string {
  return token.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}]+$/u, '')
}

/** True for text whose letters are all upper case (and there are at least three of them). */
export function isAllCaps(text: string): boolean {
  const letters = text.replace(/[^\p{L}]/gu, '')
  return letters.length >= 3 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()
}

/** "SOFTWARE ENGINEER" -> "Software Engineer". Keeps short all-caps acronyms (BSc stays BSc). */
export function titleCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|[\s'’-])(\p{L})/gu, (_m, sep: string, ch: string) => sep + ch.toUpperCase())
}

/** Capitalise the first letter only. */
export function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1)
}

export function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2
}

/** Typical body text size: the median font size across lines, weighted by line count. */
export function bodyFontSize(lines: Line[]): number {
  return median(lines.map((l) => l.fontSize)) || 10
}

/** Split a line on visual separators: pipes, dots, dashes with spaces, wide gaps and " at ". */
export function splitSegments(text: string): string[] {
  return text
    .split(/\s*[|•·◦▪\uE000-\uF8FF]\s*|\s+[–—-]\s+|\s{3,}|\t+|\s+@\s+|\s+at\s+(?=[A-Z])/u)
    .map((s) => trimUnbalanced(s.replace(/^[\s,;:[\]–—-]+|[\s,;:[\]–—-]+$/g, '').trim()))
    .filter((s) => s.length > 0)
}

/** Drop a stray "(" or ")" at either end, but keep balanced ones: "Assistant (Part-time)" stays intact. */
function trimUnbalanced(text: string): string {
  let t = text
  if (t.startsWith('(') && !t.includes(')')) t = t.slice(1)
  if (t.endsWith(')') && !t.includes('(')) t = t.slice(0, -1)
  if (t.startsWith('(') && t.endsWith(')')) t = t.slice(1, -1)
  return t.trim()
}

/** Escape a string for use inside a RegExp. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Build a case-insensitive whole-phrase matcher for a list of words or phrases. */
export function phraseRegExp(phrases: readonly string[], flags = 'gi'): RegExp {
  const body = [...phrases]
    .sort((a, b) => b.length - a.length)
    .map((p) => escapeRegExp(p).replace(/[\s-]+/g, '[\\s-]?'))
    .join('|')
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, flags.includes('u') ? flags : `${flags}u`)
}

/** Truncate long evidence text for display. */
export function clip(text: string, max = 90): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean
}

/** "a, b and c" */
export function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}
