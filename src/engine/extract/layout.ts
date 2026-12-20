/**
 * Geometry: turn positioned text runs into visual lines in human reading order.
 *
 * Pipeline per page:
 *   1. group runs into rows that share a baseline;
 *   2. find column gutters: vertical strips of whitespace that almost no row
 *      crosses, with aligned text on both sides;
 *   3. split each row at the gutters into lines and read the page column by
 *      column, top to bottom. Rows that span a gutter (a full-width name or
 *      heading) act as separators: columns above them are read first.
 *
 * Everything here is deterministic and works in PDF points with a top-left origin.
 */
import type { Line, TextRun } from '../types'
import { collapseWhitespace, startsWithBullet } from './text'

/** A run plus what we need to place it: its baseline and its offset in the ATS stream text. */
export interface Fragment {
  run: TextRun
  baseline: number
  /** Index of the fragment's first character in ExtractedDocument.atsText. */
  atsOffset: number
}

export interface PageGeometry {
  page: number
  width: number
  height: number
  fragments: Fragment[]
}

/** A line before it receives its global reading-order index. */
export type PageLine = Omit<Line, 'index'>

export interface PageLayout {
  lines: PageLine[]
  columns: number
  tableLike: boolean
}

interface Row {
  baseline: number
  fragments: Fragment[]
}

interface Gutter {
  start: number
  end: number
}

/* Tunables, in points or fractions of a page's rows. */
const BASELINE_TOLERANCE = 0.35 // x font size
const MIN_GUTTER_WIDTH = 9
const GUTTER_CROSSING_SHARE = 0.08
const MIN_SIDE_ROWS = 4
const MIN_SIDE_SHARE = 0.18
const EDGE_ALIGN_TOLERANCE = 3
const MIN_ALIGNED_SHARE = 0.4
const MAX_COLUMNS = 3
const SPACE_GAP = 0.15 // x font size: smaller gaps are kerning, larger ones are word breaks
const CELL_GAP = 1.2 // x font size: gaps that separate table cells
const MIN_TABLE_ROWS = 3
const MIN_TABLE_CELLS = 3

const right = (f: Fragment): number => f.run.x + f.run.width

/** Group fragments into rows sharing a baseline, top to bottom, each row sorted left to right. */
function buildRows(fragments: Fragment[]): Row[] {
  const sorted = [...fragments].sort((a, b) => a.baseline - b.baseline || a.run.x - b.run.x)
  const rows: Row[] = []
  for (const fragment of sorted) {
    const row = rows[rows.length - 1]
    const tolerance = Math.max(1.5, BASELINE_TOLERANCE * fragment.run.fontSize)
    if (row && Math.abs(fragment.baseline - row.baseline) <= tolerance) {
      row.fragments.push(fragment)
    } else {
      rows.push({ baseline: fragment.baseline, fragments: [fragment] })
    }
  }
  for (const row of rows) row.fragments.sort((a, b) => a.run.x - b.run.x)
  return rows
}

/** Largest group of values that fall within `tolerance` of each other. */
function largestCluster(values: number[], tolerance: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  let best = 0
  let lo = 0
  for (let hi = 0; hi < sorted.length; hi++) {
    while ((sorted[hi] ?? 0) - (sorted[lo] ?? 0) > tolerance) lo++
    best = Math.max(best, hi - lo + 1)
  }
  return best
}

function crosses(fragment: Fragment, gutter: Gutter): boolean {
  return fragment.run.x < gutter.start + 1 && right(fragment) > gutter.end - 1
}

/**
 * Score a candidate gutter, or return 0 when it does not separate two real
 * columns: both sides need enough rows, and the right side needs a shared left
 * edge (right-aligned dates in a single-column CV do not have one).
 */
function scoreGutter(rows: Row[], gutter: Gutter): number {
  const mid = (gutter.start + gutter.end) / 2
  let leftRows = 0
  let rightRows = 0
  const rightEdges: number[] = []
  for (const row of rows) {
    let hasLeft = false
    let firstRight: number | undefined
    for (const fragment of row.fragments) {
      if (crosses(fragment, gutter)) continue
      if (right(fragment) <= mid) hasLeft = true
      else if (fragment.run.x >= mid && firstRight === undefined) firstRight = fragment.run.x
    }
    if (hasLeft) leftRows++
    if (firstRight !== undefined) {
      rightRows++
      rightEdges.push(firstRight)
    }
  }
  const minRows = Math.max(MIN_SIDE_ROWS, Math.ceil(MIN_SIDE_SHARE * rows.length))
  if (leftRows < minRows || rightRows < minRows) return 0
  if (largestCluster(rightEdges, EDGE_ALIGN_TOLERANCE) < MIN_ALIGNED_SHARE * rightRows) return 0
  return Math.min(leftRows, rightRows) * (gutter.end - gutter.start)
}

/** Find up to MAX_COLUMNS - 1 column gutters on a page, sorted left to right. */
function findGutters(rows: Row[]): Gutter[] {
  const all = rows.flatMap((row) => row.fragments)
  if (rows.length < 2 * MIN_SIDE_ROWS || all.length === 0) return []
  const minX = Math.floor(Math.min(...all.map((f) => f.run.x)))
  const maxX = Math.ceil(Math.max(...all.map(right)))
  const span = maxX - minX
  if (span <= 0) return []

  // How many rows put ink on each 1pt column of the page.
  const coverage = new Int32Array(span + 1)
  for (const row of rows) {
    const touched = new Uint8Array(span + 1)
    for (const fragment of row.fragments) {
      const from = Math.max(0, Math.floor(fragment.run.x) - minX)
      const to = Math.min(span, Math.ceil(right(fragment)) - minX)
      for (let x = from; x < to; x++) touched[x] = 1
    }
    for (let x = 0; x <= span; x++) coverage[x] = (coverage[x] ?? 0) + (touched[x] ?? 0)
  }

  const allowance = Math.max(2, Math.ceil(GUTTER_CROSSING_SHARE * rows.length))
  const candidates: { gutter: Gutter; score: number }[] = []
  let runStart = -1
  for (let x = 0; x <= span + 1; x++) {
    const open = x <= span && (coverage[x] ?? 0) <= allowance
    if (open && runStart === -1) runStart = x
    if (!open && runStart !== -1) {
      const gutter = { start: minX + runStart, end: minX + x }
      const touchesEdge = runStart === 0 || x > span
      if (!touchesEdge && gutter.end - gutter.start >= MIN_GUTTER_WIDTH) {
        const score = scoreGutter(rows, gutter)
        if (score > 0) candidates.push({ gutter, score })
      }
      runStart = -1
    }
  }
  return candidates
    .sort((a, b) => b.score - a.score || a.gutter.start - b.gutter.start)
    .slice(0, MAX_COLUMNS - 1)
    .map((c) => c.gutter)
    .sort((a, b) => a.start - b.start)
}

/** Join fragments (sorted left to right) into one line. */
function makeLine(fragments: Fragment[], page: number, column: number): PageLine {
  let text = ''
  let previous: Fragment | undefined
  const sizeWeight = new Map<number, number>()
  let boldChars = 0
  let chars = 0
  for (const fragment of fragments) {
    const { run } = fragment
    if (previous) {
      const samePlace =
        previous.run.text === run.text && Math.abs(previous.run.x - run.x) < 1 && Math.abs(previous.baseline - fragment.baseline) < 1
      if (samePlace) continue // text drawn twice to fake bold
      const gap = run.x - right(previous)
      const needsSpace = gap > SPACE_GAP * Math.max(run.fontSize, previous.run.fontSize)
      if (needsSpace && !/\s$/.test(text) && !/^\s/.test(run.text)) text += ' '
    }
    text += run.text
    const n = run.text.trim().length
    chars += n
    if (run.bold) boldChars += n
    const size = Math.round(run.fontSize * 10) / 10
    sizeWeight.set(size, (sizeWeight.get(size) ?? 0) + n)
    previous = fragment
  }
  const x = Math.min(...fragments.map((f) => f.run.x))
  const y = Math.min(...fragments.map((f) => f.run.y))
  const bottom = Math.max(...fragments.map((f) => f.run.y + f.run.height))
  const fontSize = [...sizeWeight.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0
  const clean = collapseWhitespace(text)
  return {
    text: clean,
    page,
    x,
    y,
    width: Math.max(...fragments.map(right)) - x,
    height: bottom - y,
    fontSize,
    bold: chars > 0 && boldChars / chars > 0.5,
    column,
    bullet: startsWithBullet(clean),
    atsOrder: fragments[0]?.atsOffset ?? 0,
  }
}

/** Split a row into cells separated by wide gaps (used for table detection). */
function cells(fragments: Fragment[]): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = []
  for (const fragment of fragments) {
    const last = out[out.length - 1]
    if (last && fragment.run.x - last.end < CELL_GAP * fragment.run.fontSize) {
      last.end = Math.max(last.end, right(fragment))
    } else {
      out.push({ start: fragment.run.x, end: right(fragment) })
    }
  }
  return out
}

function alignedCells(a: { start: number; end: number }[], b: { start: number; end: number }[]): number {
  let matches = 0
  for (const cell of a) {
    const hit = b.some(
      (other) => Math.abs(other.start - cell.start) <= 2 || Math.abs(other.end - cell.end) <= 2,
    )
    if (hit) matches++
  }
  return matches
}

/**
 * Conservative grid detection: at least three consecutive rows inside one
 * column, each split into three or more cells whose edges line up.
 */
function hasTableGrid(rowsPerColumn: Fragment[][][]): boolean {
  for (const rows of rowsPerColumn) {
    let streak = 1
    for (let i = 1; i < rows.length; i++) {
      const previous = cells(rows[i - 1] ?? [])
      const current = cells(rows[i] ?? [])
      const grid =
        previous.length >= MIN_TABLE_CELLS &&
        current.length >= MIN_TABLE_CELLS &&
        alignedCells(current, previous) >= MIN_TABLE_CELLS
      streak = grid ? streak + 1 : 1
      if (streak >= MIN_TABLE_ROWS) return true
    }
  }
  return false
}

/** Lay out one page: columns, lines in reading order and table-like grids. */
export function layoutPage(geometry: PageGeometry): PageLayout {
  const fragments = geometry.fragments.filter((f) => f.run.text.trim() !== '')
  const rows = buildRows(fragments)
  const gutters = findGutters(rows)
  const columns = gutters.length + 1

  const columnOf = (fragment: Fragment): number => {
    const centre = fragment.run.x + fragment.run.width / 2
    return gutters.filter((g) => (g.start + g.end) / 2 < centre).length
  }

  const lines: PageLine[] = []
  const buffers: PageLine[][] = Array.from({ length: columns }, () => [])
  const rowsPerColumn: Fragment[][][] = Array.from({ length: columns }, () => [])
  const flush = (): void => {
    for (const buffer of buffers) lines.push(...buffer.splice(0))
  }

  for (const row of rows) {
    const spanning = row.fragments.some((f) => gutters.some((g) => crosses(f, g)))
    if (spanning) {
      flush()
      lines.push(makeLine(row.fragments, geometry.page, 0))
      continue
    }
    const byColumn: Fragment[][] = Array.from({ length: columns }, () => [])
    for (const fragment of row.fragments) byColumn[columnOf(fragment)]?.push(fragment)
    byColumn.forEach((group, column) => {
      if (group.length === 0) return
      buffers[column]?.push(makeLine(group, geometry.page, column))
      rowsPerColumn[column]?.push(group)
    })
  }
  flush()

  return {
    lines: lines.filter((line) => line.text !== ''),
    columns,
    tableLike: hasTableGrid(rowsPerColumn),
  }
}

/* ------------------------------------------------------------------------ */
/* Headers and footers                                                       */
/* ------------------------------------------------------------------------ */

const BAND = 0.08
const PAGE_NUMBER_RE = /^(?:page\s*)?#+(?:\s*(?:of|\/)\s*#+)?$|^[-–—]\s*#+\s*[-–—]$/i

const normalizeBandText = (text: string): string => text.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim()

/**
 * Text in the top or bottom band of the page that repeats across pages, plus
 * page numbers. These are the PDF equivalent of Word headers and footers.
 */
export function findHeaderFooterLines(lines: Pick<Line, 'text' | 'page' | 'y' | 'height'>[], pageHeights: number[]): string[] {
  const inBand = lines.filter((line) => {
    const height = pageHeights[line.page] ?? 842
    return line.y < BAND * height || line.y + line.height > (1 - BAND) * height
  })
  const pagesByText = new Map<string, Set<number>>()
  for (const line of inBand) {
    const key = normalizeBandText(line.text)
    const pages = pagesByText.get(key) ?? new Set<number>()
    pages.add(line.page)
    pagesByText.set(key, pages)
  }
  const out: string[] = []
  const seen = new Set<string>()
  for (const line of inBand) {
    const key = normalizeBandText(line.text)
    const repeated = (pagesByText.get(key)?.size ?? 0) >= 2
    if ((repeated || PAGE_NUMBER_RE.test(key)) && !seen.has(key)) {
      seen.add(key)
      out.push(line.text)
    }
  }
  return out
}
