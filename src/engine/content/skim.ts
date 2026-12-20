/**
 * The 6-second skim: where a recruiter's eyes land first. Weights follow the
 * F-pattern: strongest at the top-left, fading down the page and to the right.
 */
import type { ExtractedDocument, Section, SkimZone } from '../types'
import { findNameLine } from './sections'

export function computeSkim(doc: ExtractedDocument, sections: Section[]): SkimZone[] {
  const page = doc.pages[0]
  if (!page) return []
  const zones = new Map<number, SkimZone>()
  const position = (line: number) => {
    const l = doc.lines[line]
    if (!l) return 0
    const down = 1 - Math.min(1, l.y / page.height) * 0.75
    const across = 1 - Math.min(1, l.x / page.width) * 0.35
    return down * across
  }
  const add = (line: number | undefined, role: string, base: number) => {
    if (line === undefined || line < 0 || !doc.lines[line] || doc.lines[line]!.page !== 0) return
    const weight = Math.min(1, base * (0.55 + 0.45 * position(line)))
    const prev = zones.get(line)
    if (!prev || prev.weight < weight) zones.set(line, { line, weight, role })
  }

  const nameLine = findNameLine(doc)
  add(nameLine, 'name', 1)
  // The line right under the name is usually a headline or current title.
  const headline = doc.lines.find((l) => l.index > nameLine && l.page === 0 && l.column === doc.lines[nameLine]?.column)
  if (headline && headline.text.split(/\s+/).length <= 8) add(headline.index, 'headline', 0.85)

  for (const s of sections) {
    if (s.heading) add(s.startLine, 'heading', 0.55)
    const first = s.heading ? s.startLine + 1 : s.startLine
    if (s.kind === 'experience') {
      add(first, 'current-title', 0.9)
      add(first + 1, 'company', 0.75)
    }
    if (s.kind === 'education') {
      add(first, 'degree', 0.8)
      add(first + 1, 'school', 0.7)
    }
  }
  // Bold lines in the top third catch the eye too.
  for (const l of doc.lines) if (l.page === 0 && l.bold && l.y < page.height / 3) add(l.index, 'bold', 0.5)

  return [...zones.values()].sort((a, b) => b.weight - a.weight).slice(0, 14)
}
