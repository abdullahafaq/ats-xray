/**
 * Date parsing for CVs.
 *
 * Handles the formats students actually write: "Jan 2023 – Present",
 * "January 2023 - Mar 2024", "01/2023 – 06/2023", "2021–2023", "Sept. 2021 to May 2022",
 * "Summer 2022", "Jun '22 – Current", "2023-01", "2022/23" and plain years.
 */
import type { YearMonth } from '../types'

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}
const FULL_MONTH_NAMES = new Set([
  'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
])
/** Season -> [first month, last month]. */
const SEASONS: Record<string, [number, number]> = {
  spring: [3, 5], summer: [6, 8], autumn: [9, 11], fall: [9, 11], winter: [1, 2],
}

const MONTH_SRC =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?'
const YEAR_SRC = '((?:19|20)\\d{2})'

/**
 * One date point. Capture groups, by alternative:
 *  1-3  month name + year ("Jan 2023", "January, 2023", "Jun '22")
 *  4-5  season + year ("Summer 2022")
 *  6-7  numeric month/year ("01/2023", "1.2023")
 *  8-9  ISO year-month ("2023-01")
 *  10-11 academic year ("2022/23")
 *  12   bare year ("2023")
 *  13   open end ("Present", "Current", "Now")
 */
const POINT_RE = new RegExp(
  '(?<![\\p{L}\\p{N}])(?:' +
    `${MONTH_SRC}\\s*,?\\s*(?:${YEAR_SRC}|['’](\\d{2}))` +
    `|(spring|summer|autumn|fall|winter)\\s*,?\\s*${YEAR_SRC}` +
    `|(0?[1-9]|1[0-2])\\s*[/.]\\s*${YEAR_SRC}` +
    `|${YEAR_SRC}-(0[1-9]|1[0-2])` +
    `|${YEAR_SRC}\\s*/\\s*(\\d{2})` +
    `|${YEAR_SRC}` +
    '|(present|current(?:ly)?|now|today|ongoing|date|pres\\.)' +
    ')(?![\\p{L}\\p{N}])',
  'giu',
)

/** Text allowed between the two ends of a range. */
const CONNECTOR_RE = /^\s*(?:[-–—−~→>]+|to|until|till|through|thru)\s*$/i

/** A parsed date span found in a line of text. */
export interface DateRange {
  start: YearMonth
  /** Undefined when the range is open-ended (current). */
  end?: YearMonth
  current: boolean
  /** Exact text matched, e.g. "Jan 2023 – Present". */
  raw: string
  /** Offset of `raw` within the searched text. */
  index: number
  /** True for "A – B" spans, seasons ("Summer 2022") and academic years ("2022/23"); false for a single date such as "June 2024". */
  isRange: boolean
  /** True when every end of the span is a bare year (no month). */
  yearOnly: boolean
  /** Normalised format shapes of each written date, e.g. ["Jan 2023"]. Open ends are excluded. */
  shapes: string[]
}

interface Point {
  index: number
  length: number
  raw: string
  present: boolean
  start?: YearMonth
  /** Last month the point covers (seasons span three months, academic years two calendar years). */
  end?: YearMonth
  shape: string | null
  /** Bare year with no month. */
  yearOnly: boolean
  /** The point itself covers a span (a season or an academic year). */
  spans: boolean
}

function ym(year: number, month: number, monthKnown = true): YearMonth {
  return { year, month, monthKnown }
}

function parsePoint(m: RegExpExecArray): Point {
  const raw = m[0]
  const base = { index: m.index, length: raw.length, raw, present: false, yearOnly: false, spans: false }
  const g = (i: number): string | undefined => m[i]

  const monthName = g(1)
  if (monthName !== undefined) {
    const key = monthName.toLowerCase().replace('.', '')
    const month = MONTHS[key.slice(0, 3)] ?? 1
    const year = g(2) !== undefined ? Number(g(2)) : 2000 + Number(g(3))
    const shortYear = g(2) === undefined
    let shape: string | null
    if (key === 'may') shape = shortYear ? "Jan '23" : null // "May" reads the same abbreviated or not
    else if (FULL_MONTH_NAMES.has(key)) shape = shortYear ? "January '23" : 'January 2023'
    else shape = shortYear ? "Jan '23" : 'Jan 2023'
    const point = ym(year, month)
    return { ...base, start: point, end: point, shape }
  }
  const season = g(4)
  if (season !== undefined) {
    const year = Number(g(5))
    const [from, to] = SEASONS[season.toLowerCase()] ?? [6, 8]
    return { ...base, start: ym(year, from), end: ym(year, to), shape: 'Summer 2023', spans: true }
  }
  if (g(6) !== undefined) {
    const point = ym(Number(g(7)), Number(g(6)))
    return { ...base, start: point, end: point, shape: raw.includes('.') ? '01.2023' : '01/2023' }
  }
  if (g(8) !== undefined) {
    const point = ym(Number(g(8)), Number(g(9)))
    return { ...base, start: point, end: point, shape: '2023-01' }
  }
  if (g(10) !== undefined) {
    const from = Number(g(10))
    const to = Math.floor(from / 100) * 100 + Number(g(11))
    return { ...base, start: ym(from, 1, false), end: ym(to >= from ? to : to + 100, 1, false), shape: '2022/23', yearOnly: true, spans: true }
  }
  if (g(12) !== undefined) {
    const point = ym(Number(g(12)), 1, false)
    return { ...base, start: point, end: point, shape: '2023', yearOnly: true }
  }
  return { ...base, present: true, shape: null }
}

/** Find every date range or single date in a line of text, left to right. */
export function findDateRanges(text: string): DateRange[] {
  const points: Point[] = []
  POINT_RE.lastIndex = 0
  for (let m = POINT_RE.exec(text); m !== null; m = POINT_RE.exec(text)) points.push(parsePoint(m))

  const ranges: DateRange[] = []
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    if (a === undefined || a.present || a.start === undefined) continue
    const b = points[i + 1]
    const between = b ? text.slice(a.index + a.length, b.index) : ''
    if (b && CONNECTOR_RE.test(between)) {
      const raw = text.slice(a.index, b.index + b.length)
      const shapes = [a.shape, b.shape].filter((s): s is string => s !== null)
      if (b.present) {
        ranges.push({ start: a.start, current: true, raw, index: a.index, isRange: true, yearOnly: a.yearOnly, shapes })
      } else if (b.end !== undefined) {
        let start = a.start
        let end = b.end
        if (monthIndex(end) < monthIndex(start)) [start, end] = [b.start ?? end, a.end ?? start]
        ranges.push({ start, end, current: false, raw, index: a.index, isRange: true, yearOnly: a.yearOnly && b.yearOnly, shapes })
      }
      i++
      continue
    }
    const since = /\b(?:since|from)\s*$/i.test(text.slice(0, a.index))
    ranges.push({
      start: a.start,
      end: since ? undefined : a.end,
      current: since,
      raw: a.raw,
      index: a.index,
      isRange: since || a.spans,
      yearOnly: a.yearOnly,
      shapes: a.shape === null ? [] : [a.shape],
    })
  }
  return ranges
}

/** Months since year 0, for arithmetic. */
export function monthIndex(value: YearMonth): number {
  return value.year * 12 + (value.month - 1)
}

export function fromMonthIndex(index: number, monthKnown = true): YearMonth {
  return { year: Math.floor(index / 12), month: (index % 12) + 1, monthKnown }
}

export function toYearMonth(date: Date): YearMonth {
  return { year: date.getFullYear(), month: date.getMonth() + 1, monthKnown: true }
}

/** Inclusive month count from start to end ("Jan 2023 – Mar 2023" = 3). Never negative. */
export function monthsInclusive(start: YearMonth, end: YearMonth): number {
  return Math.max(0, monthIndex(end) - monthIndex(start) + 1)
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Jan 2023", or "2023" when the month is unknown. */
export function formatYearMonth(value: YearMonth): string {
  return value.monthKnown ? `${MONTH_ABBR[value.month - 1] ?? ''} ${value.year}` : String(value.year)
}

/** "1 yr 8 mo", "5 mo", "3 yrs". */
export function formatDuration(months: number): string {
  const years = Math.floor(months / 12)
  const rest = months % 12
  const parts: string[] = []
  if (years > 0) parts.push(`${years} yr${years === 1 ? '' : 's'}`)
  if (rest > 0 || years === 0) parts.push(`${rest} mo`)
  return parts.join(' ')
}
