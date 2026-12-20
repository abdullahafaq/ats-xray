import type { YearMonth } from '../../engine/types'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

export function clamp(n: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, n))
}

export function pct(ratio: number): string {
  return `${Math.round(clamp(ratio, 0, 1) * 100)}%`
}

/** "2 yrs 3 mo", "8 mo", "1 yr". */
export function formatMonths(months: number): string {
  const m = Math.max(0, Math.round(months))
  const years = Math.floor(m / 12)
  const rest = m % 12
  const parts: string[] = []
  if (years > 0) parts.push(`${years} ${years === 1 ? 'yr' : 'yrs'}`)
  if (rest > 0 || years === 0) parts.push(`${rest} mo`)
  return parts.join(' ')
}

export function formatYearMonth(ym: YearMonth): string {
  return ym.monthKnown ? `${MONTHS[ym.month - 1] ?? ''} ${ym.year}`.trim() : String(ym.year)
}

/** Months since year 0, for placing dates on a linear scale. */
export function ymToIndex(ym: YearMonth): number {
  return ym.year * 12 + (ym.month - 1)
}

export function indexToLabel(index: number): string {
  const year = Math.floor(index / 12)
  const month = index - year * 12
  return `${MONTHS[month] ?? ''} ${year}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

/** File name without extension, safe for use in a download name. */
export function baseName(fileName: string): string {
  const stem = fileName.replace(/\.[^.]+$/, '')
  const safe = stem.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '')
  return safe || 'cv'
}
