import type { Line } from '../../engine/types'

export interface OrderInfo {
  /** Lines in the order a naive ATS reads them. */
  atsSequence: Line[]
  /** ATS rank (0-based) per visual line index. */
  rankByIndex: Map<number, number>
  /** Visual line indices where the ATS jumps somewhere other than the next visual line. */
  jumps: Set<number>
  /** 0..1 share of lines read out of order. */
  scramble: number
}

/**
 * `line.atsOrder` may be a rank or a character offset into atsText; sorting by
 * it gives the ATS sequence either way.
 */
export function readingOrder(lines: Line[]): OrderInfo {
  const atsSequence = [...lines].sort((a, b) => a.atsOrder - b.atsOrder || a.index - b.index)
  const rankByIndex = new Map<number, number>()
  atsSequence.forEach((l, i) => rankByIndex.set(l.index, i))
  const jumps = new Set<number>()
  for (let i = 1; i < atsSequence.length; i++) {
    const prev = atsSequence[i - 1]
    const cur = atsSequence[i]
    if (prev && cur && cur.index !== prev.index + 1) jumps.add(cur.index)
  }
  const first = atsSequence[0]
  if (first && first.index !== 0) jumps.add(first.index)
  const scramble = lines.length > 1 ? jumps.size / (lines.length - 1) : 0
  return { atsSequence, rankByIndex, jumps, scramble: Math.min(1, scramble) }
}
