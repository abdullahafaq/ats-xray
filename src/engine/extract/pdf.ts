/**
 * PDF extraction with pdf.js.
 *
 * The pdf.js library is injected so the same code runs in the browser (main
 * build + web worker, see ./pdfjs.ts) and in Node/Vitest (legacy build).
 */
import type { DocMetadata, ExtractedDocument, LinkInfo, PageInfo, TextRun } from '../types'
import { ExtractError } from './errors'
import { findHeaderFooterLines, layoutPage, type Fragment, type PageLine } from './layout'
import type { PdfJsLib } from './pdfjs'
import { pdfDocumentParams } from './pdfjs'
import {
  findUnusualCharacters,
  isBoldFontName,
  isItalicFontName,
  markIconBullets,
  summarizeFonts,
} from './text'

type PdfDocument = Awaited<ReturnType<PdfJsLib['getDocument']>['promise']>
type PdfPage = Awaited<ReturnType<PdfDocument['getPage']>>
type TextContent = Awaited<ReturnType<PdfPage['getTextContent']>>
type TextItem = Extract<TextContent['items'][number], { str: string }>

/** Pages beyond this are ignored (with a warning): no CV is this long, and it keeps the tab responsive. */
export const MAX_PDF_PAGES = 30
/** A page with images and fewer extractable characters than this is probably a scan. */
const SCAN_TEXT_THRESHOLD = 40

/** Font facts resolved from pdf.js internal font objects ("g_d0_f1" -> "ABCDEF+Calibri-Bold"). */
interface FontFacts {
  name: string
  bold: boolean
  italic: boolean
}

/** Subset of the pdf.js font object we read from `page.commonObjs`. */
interface LoadedFont {
  name?: unknown
  bold?: unknown
  black?: unknown
  italic?: unknown
}

export interface PdfExtractInput {
  bytes: Uint8Array
  fileName: string
  pdfjs: PdfJsLib
}

/** Operator-list codes that paint raster images. */
function imageOps(pdfjs: PdfJsLib): Set<number> {
  const { OPS } = pdfjs
  return new Set([
    OPS.paintImageXObject,
    OPS.paintInlineImageXObject,
    OPS.paintInlineImageXObjectGroup,
    OPS.paintImageXObjectRepeat,
    OPS.paintImageMaskXObject,
    OPS.paintImageMaskXObjectGroup,
    OPS.paintImageMaskXObjectRepeat,
  ])
}

function isTextItem(item: TextContent['items'][number]): item is TextItem {
  return 'str' in item
}

function resolveFont(page: PdfPage, internalName: string, styles: TextContent['styles'], cache: Map<string, FontFacts>): FontFacts {
  const cached = cache.get(internalName)
  if (cached) return cached
  let facts: FontFacts = { name: styles[internalName]?.fontFamily ?? internalName, bold: false, italic: false }
  if (page.commonObjs.has(internalName)) {
    const font = page.commonObjs.get(internalName) as LoadedFont | null
    if (font && typeof font.name === 'string' && font.name !== '') {
      facts = {
        name: font.name,
        bold: font.bold === true || font.black === true || isBoldFontName(font.name),
        italic: font.italic === true || isItalicFontName(font.name),
      }
    }
  }
  cache.set(internalName, facts)
  return facts
}

function readMetadata(info: unknown, pageCount: number): DocMetadata {
  const record = (info ?? {}) as Record<string, unknown>
  const pick = (key: string): string | undefined => {
    const value = record[key]
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
  }
  return {
    title: pick('Title'),
    author: pick('Author'),
    creator: pick('Creator'),
    producer: pick('Producer'),
    pageCount,
  }
}

function friendlyOpenError(error: unknown): ExtractError {
  const name = (error as { name?: unknown } | null)?.name
  if (name === 'PasswordException') {
    return new ExtractError(
      'This PDF is password-protected, so neither we nor an ATS can read it. Save an unprotected copy (in most PDF apps: Print > Save as PDF) and upload that.',
      { cause: error },
    )
  }
  if (name === 'InvalidPDFException') {
    return new ExtractError(
      'This PDF looks damaged and could not be opened. Export it again from Word, Google Docs or your CV builder and retry.',
      { cause: error },
    )
  }
  return new ExtractError('Something went wrong while reading this PDF. Try exporting it again and re-uploading.', { cause: error })
}

interface PageResult {
  info: PageInfo
  runs: TextRun[]
  lines: PageLine[]
  columns: number
  tableLike: boolean
  images: number
  chars: number
  links: LinkInfo[]
}

async function readPage(
  pdf: PdfDocument,
  pageIndex: number,
  pdfjs: PdfJsLib,
  stream: { text: string },
  fontCache: Map<string, FontFacts>,
  paintsImage: Set<number>,
): Promise<PageResult> {
  const page = await pdf.getPage(pageIndex + 1)
  try {
    const viewport = page.getViewport({ scale: 1 })
    const info: PageInfo = { index: pageIndex, width: viewport.width, height: viewport.height }

    // The operator list resolves fonts into commonObjs and tells us about images.
    const operators = await page.getOperatorList()
    let images = 0
    for (const op of operators.fnArray) if (paintsImage.has(op)) images++

    const content = await page.getTextContent()
    const runs: TextRun[] = []
    const fragments: Fragment[] = []
    let chars = 0
    for (const item of content.items) {
      if (!isTextItem(item)) continue
      const atsOffset = stream.text.length
      stream.text += item.str
      if (item.hasEOL) stream.text += '\n'
      if (item.str.trim() === '') continue

      const m = pdfjs.Util.transform(viewport.transform, item.transform) as number[]
      const fontSize = Math.hypot(m[2] ?? 0, m[3] ?? 0) || item.height || 0
      const baseline = m[5] ?? 0
      const ascent = content.styles[item.fontName]?.ascent
      const ascentRatio = typeof ascent === 'number' && ascent > 0.3 && ascent < 1.2 ? ascent : 0.8
      const font = resolveFont(page, item.fontName, content.styles, fontCache)
      const run: TextRun = {
        text: item.str,
        page: pageIndex,
        x: m[4] ?? 0,
        y: baseline - ascentRatio * fontSize,
        width: item.width * viewport.scale,
        height: fontSize,
        fontName: font.name,
        fontSize,
        bold: font.bold,
        italic: font.italic,
      }
      runs.push(run)
      fragments.push({ run, baseline, atsOffset })
      chars += item.str.replace(/\s/g, '').length
    }

    const links: LinkInfo[] = []
    for (const annotation of (await page.getAnnotations()) as Record<string, unknown>[]) {
      if (annotation.subtype !== 'Link') continue
      const url = typeof annotation.url === 'string' ? annotation.url : typeof annotation.unsafeUrl === 'string' ? annotation.unsafeUrl : undefined
      if (!url || !Array.isArray(annotation.rect)) continue
      const [ax, ay, bx, by] = annotation.rect as number[]
      const [x1, y1] = viewport.convertToViewportPoint(ax ?? 0, ay ?? 0) as number[]
      const [x2, y2] = viewport.convertToViewportPoint(bx ?? 0, by ?? 0) as number[]
      const rect = {
        left: Math.min(x1 ?? 0, x2 ?? 0),
        right: Math.max(x1 ?? 0, x2 ?? 0),
        top: Math.min(y1 ?? 0, y2 ?? 0),
        bottom: Math.max(y1 ?? 0, y2 ?? 0),
      }
      const anchor = runs
        .filter((r) => {
          const cx = r.x + r.width / 2
          const cy = r.y + r.height / 2
          return cx >= rect.left - 2 && cx <= rect.right + 2 && cy >= rect.top - 2 && cy <= rect.bottom + 2
        })
        .sort((a, b) => a.y - b.y || a.x - b.x)
        .map((r) => r.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
      links.push(anchor ? { url, text: anchor, page: pageIndex } : { url, page: pageIndex })
    }

    const layout = layoutPage({ page: pageIndex, width: info.width, height: info.height, fragments })
    return { info, runs, lines: layout.lines, columns: layout.columns, tableLike: layout.tableLike, images, chars, links }
  } finally {
    page.cleanup()
  }
}

/** Extract a PDF into the shared ExtractedDocument shape. Throws ExtractError with a user-facing message. */
export async function extractPdf({ bytes, fileName, pdfjs }: PdfExtractInput): Promise<ExtractedDocument> {
  const task = pdfjs.getDocument(pdfDocumentParams(bytes))
  let pdf: PdfDocument
  try {
    pdf = await task.promise
  } catch (error) {
    await task.destroy()
    throw friendlyOpenError(error)
  }

  try {
    const warnings: string[] = []
    const pageCount = pdf.numPages
    const readable = Math.min(pageCount, MAX_PDF_PAGES)
    if (pageCount > MAX_PDF_PAGES) {
      warnings.push(`This PDF has ${pageCount} pages. Only the first ${MAX_PDF_PAGES} were analysed.`)
    }

    const stream = { text: '' }
    const fontCache = new Map<string, FontFacts>()
    const paintsImage = imageOps(pdfjs)
    const pages: PageResult[] = []
    for (let i = 0; i < readable; i++) {
      if (i > 0) stream.text = stream.text.replace(/\n*$/, '\n\n')
      try {
        pages.push(await readPage(pdf, i, pdfjs, stream, fontCache, paintsImage))
      } catch (error) {
        if (error instanceof ExtractError) throw error
        warnings.push(`Page ${i + 1} could not be read and was skipped.`)
      }
    }

    const metadata = readMetadata((await pdf.getMetadata().catch(() => ({ info: {} }))).info, pageCount)

    const lines = pages.flatMap((p) => p.lines).map((line, index) => ({ ...line, index }))
    markIconBullets(lines)
    const runs = pages.flatMap((p) => p.runs)
    const pageInfos = pages.map((p) => p.info)
    const totalChars = pages.reduce((sum, p) => sum + p.chars, 0)
    const textInImagesSuspected =
      totalChars < SCAN_TEXT_THRESHOLD || pages.some((p) => p.images > 0 && p.chars < SCAN_TEXT_THRESHOLD)

    if (totalChars === 0) {
      warnings.push('No selectable text was found. This PDF is probably a scan or a picture of your CV.')
    }

    const pageHeights: number[] = []
    for (const page of pageInfos) pageHeights[page.index] = page.height

    return {
      fileName,
      fileKind: 'pdf',
      fileSize: bytes.byteLength,
      pages: pageInfos,
      atsText: stream.text.trimEnd(),
      visualText: lines.map((l) => l.text).join('\n'),
      lines,
      runs,
      links: pages.flatMap((p) => p.links),
      fonts: summarizeFonts(runs.map((r) => r.fontName)),
      layout: {
        columns: Math.max(1, ...pages.map((p) => p.columns)),
        columnsPerPage: pages.map((p) => p.columns),
        hasTables: pages.some((p) => p.tableLike),
        headerFooterText: pageInfos.length > 0 ? findHeaderFooterLines(lines, pageHeights) : [],
        imageCount: pages.reduce((sum, p) => sum + p.images, 0),
        textInImagesSuspected,
        unusualCharacters: findUnusualCharacters(runs.map((r) => r.text)),
      },
      metadata,
      warnings,
    }
  } finally {
    await task.destroy()
  }
}
