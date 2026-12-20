/**
 * Section detection: find heading lines and split the CV into sections the way
 * an ATS parser would, flagging headings it is unlikely to recognise.
 */
import type { ExtractedDocument, Line, Section } from '../types'
import { findDateRanges } from './dates'
import { classifyHeading, type HeadingMatch } from './headings'
import { companyScore, titleScore } from './lexicon'
import { bodyFontSize, isAllCaps, tokens } from './text'

interface HeadingHit {
  line: number
  text: string
  match: HeadingMatch
}

/** Heading text with decoration removed: trailing colon, leading icons and rules. */
function headingText(line: Line): string {
  return line.text
    .replace(/^[\s#|•·▪■□►▶➤→—–=_*\uE000-\uF8FF]+/u, '')
    .replace(/[\s:|—–=_*]+$/u, '')
    .trim()
}

/** Short, label-like text: 1-5 words, no digits, emails, URLs or sentence punctuation. */
function isHeadingShaped(line: Line, text: string): boolean {
  if (line.bullet || text.length === 0 || text.length > 48) return false
  if (/[\d@]|https?:|www\.|\.(?:com|io|dev|uk)\b|[.,;!?]$/i.test(text)) return false
  const words = tokens(text.replace(/^(?:\p{L}\s){2,}\p{L}$/u, (m) => m.replace(/\s/g, '')))
  return words.length >= 1 && words.length <= 5
}

/** The line holding the candidate's name: the largest text near the top of page one, else the first line. */
export function findNameLine(doc: ExtractedDocument): number {
  const first = doc.lines[0]
  if (!first) return -1
  const pageHeight = doc.pages[0]?.height ?? 842
  const top = doc.lines.filter((l) => l.page === 0 && l.y <= pageHeight * 0.3)
  let best = first
  for (const l of top) if (l.fontSize > best.fontSize) best = l
  return best.index
}

function styleKey(line: Line, text: string): string {
  return `${Math.round(line.fontSize * 2) / 2}|${line.bold ? 'b' : ''}|${isAllCaps(text) ? 'c' : ''}`
}

function hasDates(line: Line | undefined): boolean {
  return line !== undefined && findDateRanges(line.text).some((r) => r.isRange || !r.yearOnly)
}

/**
 * Split the document into sections.
 *
 * A heading is a short line that is bold, larger than body text, ALL CAPS, or
 * otherwise followed by content. Known headings (standard or creative) are
 * found first; their visual style then identifies unrecognised headings that
 * share it. Lines before the first heading form an implicit contact section.
 */
export function detectSections(doc: ExtractedDocument): Section[] {
  const lines = doc.lines
  if (lines.length === 0) return []
  const body = bodyFontSize(lines)
  const nameLine = findNameLine(doc)
  const hits = new Map<number, HeadingHit>()
  const styles = new Map<string, number>()

  const emphasised = (line: Line, text: string): boolean =>
    line.bold || isAllCaps(text) || line.fontSize >= body * 1.12

  // Pass 1: dictionary headings.
  for (const line of lines) {
    if (line.index === nameLine) continue
    const text = headingText(line)
    if (!isHeadingShaped(line, text)) continue
    const match = classifyHeading(text)
    if (!match.known) continue
    const strong = emphasised(line, text) || /:\s*$/.test(line.text)
    const hasContent = lines[line.index + 1] !== undefined
    if (match.weak ? !strong : !(strong || hasContent)) continue
    hits.set(line.index, { line: line.index, text, match })
    if (emphasised(line, text)) styles.set(styleKey(line, text), (styles.get(styleKey(line, text)) ?? 0) + 1)
  }

  // Pass 2: unrecognised headings that look exactly like the recognised ones.
  const knownCount = hits.size
  for (const line of lines) {
    if (line.index === nameLine || hits.has(line.index)) continue
    const text = headingText(line)
    if (!isHeadingShaped(line, text)) continue
    const key = styleKey(line, text)
    const sharesStyle = knownCount >= 2 && (styles.get(key) ?? 0) > 0
    // With no reliable style to copy, demand a lot: emphasised and either ALL CAPS or clearly larger.
    const standsOut =
      knownCount < 2 &&
      (line.bold || line.fontSize >= body * 1.12) &&
      (isAllCaps(text) || line.fontSize >= body * 1.2)
    if (!sharesStyle && !standsOut) continue
    const next = lines[line.index + 1]
    if (next === undefined) continue
    const match = classifyHeading(text)
    // Bold job titles and company names often share the heading style; skip anything that reads like a role.
    const roleLike =
      titleScore(text) > 0 || companyScore(text) > 0 || [line, next, lines[line.index + 2]].some(hasDates)
    if (roleLike && (match.kind === 'other' || titleScore(text) > 0)) continue
    // Plain bold text at body size needs a recognisable keyword to count.
    if (!isAllCaps(text) && line.fontSize < body * 1.12 && match.kind === 'other') continue
    hits.set(line.index, { line: line.index, text, match })
  }

  const ordered = [...hits.values()].sort((a, b) => a.line - b.line)
  const sections: Section[] = []
  const lastLine = lines.length - 1
  const firstHeading = ordered[0]?.line ?? lines.length

  if (firstHeading > 0) {
    sections.push({
      kind: 'contact',
      heading: '',
      standardHeading: true,
      startLine: 0,
      endLine: firstHeading - 1,
      text: lines.slice(0, firstHeading).map((l) => l.text).join('\n'),
    })
  }
  ordered.forEach((hit, i) => {
    const endLine = (ordered[i + 1]?.line ?? lastLine + 1) - 1
    sections.push({
      kind: hit.match.kind,
      heading: hit.text,
      standardHeading: hit.match.standard,
      startLine: hit.line,
      endLine,
      text: lines.slice(hit.line + 1, endLine + 1).map((l) => l.text).join('\n'),
    })
  })
  return sections
}

/** Body line indices of a section (the heading line itself excluded). */
export function sectionBody(section: Section): { from: number; to: number } {
  return { from: section.heading === '' ? section.startLine : section.startLine + 1, to: section.endLine }
}

/** The section containing a given line, if any. */
export function sectionAt(sections: Section[], line: number): Section | undefined {
  return sections.find((s) => line >= s.startLine && line <= s.endLine)
}
