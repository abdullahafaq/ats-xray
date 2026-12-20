/**
 * Test helper: build an ExtractedDocument from plain text so engine layers can be
 * unit-tested without real PDFs. One input line = one Line, single column, page 0.
 *
 * Conventions in the input text:
 *   - Lines starting with a bullet glyph (• ▪ ● ◦ - * ►) get `bullet: true`.
 *   - Lines wrapped in `**double stars**` are bold (stars removed), e.g. "**EXPERIENCE**".
 *   - The first non-empty line gets fontSize 20 (a name); others 10.5.
 */
import type { ExtractedDocument, Line } from './types'

const BULLET_RE = /^\s*[•▪●◦\-*►]\s+/

export function docFromText(text: string, fileName = 'test.pdf'): ExtractedDocument {
  const raw = text.replace(/\r\n/g, '\n').split('\n').map((l) => l.trimEnd()).filter((l) => l.trim() !== '')
  const lines: Line[] = raw.map((rawLine, i) => {
    const bold = /^\*\*.*\*\*$/.test(rawLine.trim())
    const clean = bold ? rawLine.trim().slice(2, -2) : rawLine.trim()
    return {
      index: i,
      text: clean,
      page: 0,
      x: 50,
      y: 50 + i * 14,
      width: Math.min(500, clean.length * 5),
      height: 12,
      fontSize: i === 0 ? 20 : 10.5,
      bold: bold || i === 0,
      column: 0,
      bullet: BULLET_RE.test(clean),
      atsOrder: i,
    }
  })
  const visualText = lines.map((l) => l.text).join('\n')
  return {
    fileName,
    fileKind: 'pdf',
    fileSize: visualText.length,
    pages: [{ index: 0, width: 595, height: 842 }],
    atsText: visualText,
    visualText,
    lines,
    runs: [],
    links: [],
    fonts: [{ name: 'Helvetica', family: 'Helvetica', runs: lines.length }],
    layout: {
      columns: 1,
      columnsPerPage: [1],
      hasTables: false,
      headerFooterText: [],
      imageCount: 0,
      textInImagesSuspected: false,
      unusualCharacters: [],
    },
    metadata: { pageCount: 1 },
    warnings: [],
  }
}
