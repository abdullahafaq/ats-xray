/**
 * Work history: find each position (title, company, dates) in the experience
 * and volunteering sections, then total the months worked and spot gaps.
 */
import type { ExperienceSummary, ExtractedDocument, Gap, Line, Position, Section, YearMonth } from '../types'
import { findDateRanges, fromMonthIndex, monthIndex, monthsInclusive, toYearMonth, type DateRange } from './dates'
import { companyScore, isLocationLike, titleScore } from './lexicon'
import { sectionBody } from './sections'
import { countWords, splitSegments } from './text'

/** A position plus the lines its title and company were read from. */
export interface LocatedPosition extends Position {
  titleLine?: number
  companyLine?: number
}

const POSITION_SECTIONS = new Set(['experience', 'volunteering'])
const COMPANY_SUFFIX_RE = /^(?:inc\.?|ltd\.?|llc|llp|plc|limited|corp\.?|co\.?|gmbh)$/i

interface Candidate {
  text: string
  line: number
  onDateLine: boolean
}

/** The date span that dates a position on this line, if any. Bare years only count at the end of a short line. */
export function positionDate(line: Line): DateRange | undefined {
  if (line.bullet || countWords(line.text) > 16) return undefined
  const ranges = findDateRanges(line.text)
  const span = ranges.find((r) => r.isRange)
  if (span) return span
  const last = ranges[ranges.length - 1]
  if (!last) return undefined
  const atEnd = line.text.slice(last.index + last.raw.length).replace(/[\s)|,.–-]+/g, '') === ''
  return !last.yearOnly || atEnd ? last : undefined
}

/** Break a title/company line into parts, dropping locations ("London, UK", "Remote") and gluing "Inc." back on. */
function parts(text: string): string[] {
  const out: string[] = []
  for (const segment of splitSegments(text)) {
    const pieces = segment.split(/\s*,\s*/).filter((p) => p.length > 0)
    const merged: string[] = []
    for (const piece of pieces) {
      if (COMPANY_SUFFIX_RE.test(piece) && merged.length > 0) merged[merged.length - 1] += `, ${piece}`
      else merged.push(piece)
    }
    for (const piece of merged) {
      const clean = (piece.includes('(') && piece.includes(')') ? piece : piece.replace(/^\(|\)$/g, '')).trim()
      if (clean.length > 0 && !isLocationLike(clean) && countWords(clean) <= 10) out.push(clean)
    }
  }
  return out
}

/** Positive = reads like a job title, negative = reads like an organisation. */
function lean(text: string): number {
  return titleScore(text) - companyScore(text)
}

function assignRoles(candidates: Candidate[]): { title?: Candidate; company?: Candidate } {
  if (candidates.length === 0) return {}
  const only = candidates[0]
  if (candidates.length === 1 && only) return lean(only.text) < 0 ? { company: only } : { title: only }
  // Highest title lean wins; ties go to the date line, then to reading order (the "Title, Company" pattern).
  const ranked = [...candidates].sort(
    (a, b) => lean(b.text) - lean(a.text) || Number(b.onDateLine) - Number(a.onDateLine),
  )
  const title = ranked[0]
  const rest = candidates.filter((c) => c !== title)
  const company = [...rest].sort((a, b) => lean(a.text) - lean(b.text))[0]
  return { title, company }
}

/**
 * Find positions in experience-like sections. Each dated, non-bullet line is a
 * position; its title and company come from the same line or, failing that, the
 * nearest unused lines above (company-over-title layouts) and then below.
 */
export function locatePositions(doc: ExtractedDocument, sections: Section[], now: Date = new Date()): LocatedPosition[] {
  const positions: LocatedPosition[] = []
  const today = toYearMonth(now)

  for (const section of sections) {
    if (!POSITION_SECTIONS.has(section.kind)) continue
    const { from, to } = sectionBody(section)
    const used = new Set<number>()
    const isUsable = (i: number): boolean => {
      const l = doc.lines[i]
      return l !== undefined && i >= from && i <= to && !used.has(i) && !l.bullet && positionDate(l) === undefined && countWords(l.text) <= 12
    }

    for (let i = from; i <= to; i++) {
      const line = doc.lines[i]
      if (!line) continue
      const date = positionDate(line)
      if (!date) continue
      used.add(i)

      const remainder = line.text.slice(0, date.index) + ' ' + line.text.slice(date.index + date.raw.length)
      const candidates: Candidate[] = parts(remainder.replace(/\(\s*\)/g, '')).map((text) => ({ text, line: i, onDateLine: true }))
      for (let j = i - 1; candidates.length < 2 && isUsable(j); j--) {
        candidates.push(...parts(doc.lines[j]?.text ?? '').map((text) => ({ text, line: j, onDateLine: false })))
        used.add(j)
      }
      // A date on its own line with nothing above it ("Jun 2023 – Sep 2023" / title / company) may take two lines below.
      const belowLimit = candidates.length === 0 ? 2 : 1
      for (let j = i + 1; j <= i + belowLimit && candidates.length < 2 && isUsable(j); j++) {
        candidates.push(...parts(doc.lines[j]?.text ?? '').map((text) => ({ text, line: j, onDateLine: false })))
        used.add(j)
      }

      const { title, company } = assignRoles(candidates.slice(0, 3))
      const end = date.current ? undefined : date.end
      positions.push({
        title: title?.text,
        company: company?.text,
        start: date.start,
        end,
        current: date.current,
        months: monthsInclusive(date.start, effectiveEnd(date.start, end, today)),
        dateText: date.raw,
        line: i,
        titleLine: title?.line,
        companyLine: company?.line,
      })
    }
  }
  return positions
}

/** End month used for durations: today for current roles; for a bare-year end, January (December if same year as the start). */
function effectiveEnd(start: YearMonth, end: YearMonth | undefined, today: YearMonth): YearMonth {
  if (!end) return today
  if (end.monthKnown) return end
  return end.year === start.year ? { year: end.year, month: 12, monthKnown: false } : end
}

/** Drop the internal line references so reports carry only the public Position shape. */
function toPosition(p: LocatedPosition): Position {
  return {
    title: p.title,
    company: p.company,
    start: p.start,
    end: p.end,
    current: p.current,
    months: p.months,
    dateText: p.dateText,
    line: p.line,
  }
}

interface Interval {
  from: number
  to: number
  fromKnown: boolean
  toKnown: boolean
}

/** Merge overlapping intervals (assumes sorted by `from`). Adjacent months count as continuous. */
function merge(intervals: Interval[]): Interval[] {
  const out: Interval[] = []
  for (const iv of intervals) {
    const last = out[out.length - 1]
    if (last && iv.from <= last.to + 1) {
      if (iv.to > last.to) {
        last.to = iv.to
        last.toKnown = iv.toKnown
      }
    } else out.push({ ...iv })
  }
  return out
}

/** Summarise positions: total months (overlaps merged), gaps over three months, and the date formats used. */
export function analyzeExperience(doc: ExtractedDocument, sections: Section[], now: Date = new Date()): ExperienceSummary {
  const located = locatePositions(doc, sections, now)
  const today = toYearMonth(now)
  const dated = located.filter((p): p is LocatedPosition & { start: YearMonth } => p.start !== undefined)

  const actual = merge(
    dated
      .map((p) => ({
        from: monthIndex(p.start),
        to: monthIndex(effectiveEnd(p.start, p.end, today)),
        fromKnown: p.start.monthKnown,
        toKnown: p.end?.monthKnown ?? true,
      }))
      .sort((a, b) => a.from - b.from),
  )
  const totalMonths = actual.reduce((sum, iv) => sum + (iv.to - iv.from + 1), 0)

  // For gaps, read year-only dates generously (start in January, end in December) so we never invent one.
  const generous = merge(
    dated
      .map((p) => ({
        from: monthIndex(p.start),
        to: p.end ? monthIndex(p.end.monthKnown ? p.end : { ...p.end, month: 12 }) : monthIndex(today),
        fromKnown: p.start.monthKnown,
        toKnown: p.end?.monthKnown ?? true,
      }))
      .sort((a, b) => a.from - b.from),
  )
  const gaps: Gap[] = []
  for (let i = 1; i < generous.length; i++) {
    const prev = generous[i - 1]
    const next = generous[i]
    if (!prev || !next) continue
    const months = next.from - prev.to - 1
    if (months > 3) {
      gaps.push({
        from: fromMonthIndex(prev.to + 1, prev.toKnown),
        to: fromMonthIndex(next.from - 1, next.fromKnown),
        months,
      })
    }
  }

  const dateFormats: string[] = []
  for (const p of located) {
    for (const shape of findDateRanges(p.dateText).flatMap((r) => r.shapes)) {
      if (!dateFormats.includes(shape)) dateFormats.push(shape)
    }
  }

  return { positions: located.map(toPosition), totalMonths, gaps, dateFormats }
}
