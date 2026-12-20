/**
 * DOCX extraction: read the Office Open XML parts with a bounded ZIP reader
 * and our own XML parser, then synthesize page geometry so DOCX results have
 * the same shape as PDF results.
 *
 * Reading-order model for `atsText`: body text in document order, then text
 * boxes, then headers and footers. That mirrors parsers that read the main
 * story first and either append or drop the rest.
 */
import type { DocMetadata, ExtractedDocument, Line, LinkInfo, PageInfo, TextRun } from '../types'
import { ExtractError } from './errors'
import { collapseWhitespace, findUnusualCharacters, markIconBullets, startsWithBullet, summarizeFonts } from './text'
import { child, childElements, localName, parseXml, textContent, XmlError, type XmlElement } from './xml'
import { BoundedZipReader } from './zip'

/** Prefix of the warning emitted when a DOCX contains text boxes. `extractionIssues` keys off it. */
export const TEXT_BOX_WARNING_PREFIX = 'Text boxes found:'

const DAMAGED = 'This Word file looks damaged, so it could not be read. Save it again from Word or Google Docs and retry.'

/* ------------------------------------------------------------------------ */
/* Part loading                                                              */
/* ------------------------------------------------------------------------ */

async function readXml(zip: BoundedZipReader, name: string): Promise<XmlElement | undefined> {
  const text = await zip.text(name)
  if (text === undefined) return undefined
  try {
    return parseXml(text)
  } catch (error) {
    if (error instanceof XmlError) throw new ExtractError(DAMAGED, { cause: error })
    throw error
  }
}

function notWordError(names: string[]): ExtractError {
  const has = (prefix: string): boolean => names.some((n) => n.startsWith(prefix))
  if (has('xl/')) return new ExtractError('This is an Excel spreadsheet, not a CV. Upload your CV as a PDF or Word (.docx) file.')
  if (has('ppt/')) return new ExtractError('This is a PowerPoint file, not a CV. Upload your CV as a PDF or Word (.docx) file.')
  if (names.includes('index.xml') || has('Index/')) {
    return new ExtractError('This looks like an Apple Pages file. In Pages choose File > Export To > PDF (or Word), then upload that.')
  }
  if (names.includes('content.xml')) {
    return new ExtractError('This is an OpenDocument file. Save it as .docx or export it as PDF, then upload that.')
  }
  return new ExtractError('This is a ZIP archive, not a Word document. Upload your CV as a PDF or .docx file.')
}

/* ------------------------------------------------------------------------ */
/* Styles, theme fonts and numbering                                         */
/* ------------------------------------------------------------------------ */

interface RunProps {
  font?: string
  size?: number
  bold?: boolean
  italic?: boolean
}

interface StyleDef {
  basedOn?: string
  run: RunProps
  numId?: string
  ilvl?: number
}

interface StyleSheet {
  defaults: RunProps
  paragraph: Map<string, StyleDef>
  character: Map<string, StyleDef>
  defaultParagraphStyle?: string
}

interface ThemeFonts {
  major?: string
  minor?: string
}

const attr = (element: XmlElement | undefined, name: string): string | undefined => element?.attrs[name]

function onOff(element: XmlElement | undefined): boolean | undefined {
  if (!element) return undefined
  const value = attr(element, 'w:val')
  return !(value === '0' || value === 'false' || value === 'off' || value === 'none')
}

function readRunProps(rPr: XmlElement | undefined, theme: ThemeFonts): RunProps {
  if (!rPr) return {}
  const props: RunProps = {}
  const fonts = child(rPr, 'w:rFonts')
  const themeRef = attr(fonts, 'w:asciiTheme') ?? attr(fonts, 'w:hAnsiTheme')
  const font = attr(fonts, 'w:ascii') ?? attr(fonts, 'w:hAnsi') ?? (themeRef?.startsWith('major') ? theme.major : themeRef ? theme.minor : undefined)
  if (font) props.font = font
  const size = Number(attr(child(rPr, 'w:sz'), 'w:val'))
  if (Number.isFinite(size) && size > 0) props.size = size / 2
  const bold = onOff(child(rPr, 'w:b'))
  if (bold !== undefined) props.bold = bold
  const italic = onOff(child(rPr, 'w:i'))
  if (italic !== undefined) props.italic = italic
  return props
}

function merge(base: RunProps, over: RunProps): RunProps {
  return {
    font: over.font ?? base.font,
    size: over.size ?? base.size,
    bold: over.bold ?? base.bold,
    italic: over.italic ?? base.italic,
  }
}

function readNumPr(pPr: XmlElement | undefined): { numId?: string; ilvl?: number } {
  const numPr = pPr ? child(pPr, 'w:numPr') : undefined
  if (!numPr) return {}
  const numId = attr(child(numPr, 'w:numId'), 'w:val')
  const ilvl = Number(attr(child(numPr, 'w:ilvl'), 'w:val') ?? 0)
  return { numId, ilvl: Number.isFinite(ilvl) ? ilvl : 0 }
}

function readTheme(root: XmlElement | undefined): ThemeFonts {
  if (!root) return {}
  const fonts: ThemeFonts = {}
  const stack: XmlElement[] = [root]
  while (stack.length > 0) {
    const element = stack.pop()
    if (!element) continue
    const name = localName(element.name)
    if (name === 'majorFont' || name === 'minorFont') {
      const latin = childElements(element).find((c) => localName(c.name) === 'latin')
      const face = attr(latin, 'typeface')
      if (face) fonts[name === 'majorFont' ? 'major' : 'minor'] = face
      continue
    }
    stack.push(...childElements(element))
  }
  return fonts
}

function readStyles(root: XmlElement | undefined, theme: ThemeFonts): StyleSheet {
  const sheet: StyleSheet = { defaults: {}, paragraph: new Map(), character: new Map() }
  if (!root) return sheet
  const docDefaults = child(root, 'w:docDefaults')
  const rPrDefault = docDefaults ? child(docDefaults, 'w:rPrDefault') : undefined
  sheet.defaults = readRunProps(rPrDefault ? child(rPrDefault, 'w:rPr') : undefined, theme)
  for (const style of childElements(root, 'w:style')) {
    const id = attr(style, 'w:styleId')
    if (!id) continue
    const pPr = child(style, 'w:pPr')
    const def: StyleDef = {
      basedOn: attr(child(style, 'w:basedOn'), 'w:val'),
      run: readRunProps(child(style, 'w:rPr'), theme),
      ...readNumPr(pPr),
    }
    const type = attr(style, 'w:type')
    if (type === 'paragraph') {
      sheet.paragraph.set(id, def)
      if (attr(style, 'w:default') === '1') sheet.defaultParagraphStyle = id
    } else if (type === 'character') {
      sheet.character.set(id, def)
    }
  }
  return sheet
}

/** Walk a basedOn chain (root first). Depth-capped to survive cycles. */
function styleChain(map: Map<string, StyleDef>, id: string | undefined): StyleDef[] {
  const chain: StyleDef[] = []
  const seen = new Set<string>()
  let current = id
  while (current && !seen.has(current) && chain.length < 16) {
    seen.add(current)
    const def = map.get(current)
    if (!def) break
    chain.unshift(def)
    current = def.basedOn
  }
  return chain
}

interface ListLevel {
  format: string
  text: string
}

class Numbering {
  private readonly levels = new Map<string, Map<number, ListLevel>>()
  private readonly counters = new Map<string, number[]>()

  constructor(root: XmlElement | undefined) {
    if (!root) return
    const abstract = new Map<string, Map<number, ListLevel>>()
    for (const definition of childElements(root, 'w:abstractNum')) {
      const levels = new Map<number, ListLevel>()
      for (const lvl of childElements(definition, 'w:lvl')) {
        levels.set(Number(attr(lvl, 'w:ilvl') ?? 0), {
          format: attr(child(lvl, 'w:numFmt'), 'w:val') ?? 'decimal',
          text: attr(child(lvl, 'w:lvlText'), 'w:val') ?? '',
        })
      }
      const id = attr(definition, 'w:abstractNumId')
      if (id !== undefined) abstract.set(id, levels)
    }
    for (const num of childElements(root, 'w:num')) {
      const numId = attr(num, 'w:numId')
      const abstractId = attr(child(num, 'w:abstractNumId'), 'w:val')
      const levels = abstractId === undefined ? undefined : abstract.get(abstractId)
      if (numId !== undefined && levels) this.levels.set(numId, levels)
    }
  }

  /** List marker for the next item of (numId, ilvl), or undefined when the paragraph is not a list item. */
  next(numId: string, ilvl: number): string | undefined {
    if (numId === '0') return undefined // numId 0 explicitly removes numbering
    const level = this.levels.get(numId)?.get(ilvl)
    if (!level || level.format === 'bullet') return '•'
    if (level.format === 'none') return undefined
    const counters = this.counters.get(numId) ?? []
    counters[ilvl] = (counters[ilvl] ?? 0) + 1
    counters.length = ilvl + 1
    this.counters.set(numId, counters)
    const label = level.text.replace(/%(\d)/g, (_, n: string) => formatCounter(counters[Number(n) - 1] ?? 1, level.format))
    return label.trim() || `${counters[ilvl]}.`
  }
}

function formatCounter(value: number, format: string): string {
  switch (format) {
    case 'lowerLetter':
      return String.fromCharCode(96 + (((value - 1) % 26) + 1))
    case 'upperLetter':
      return String.fromCharCode(64 + (((value - 1) % 26) + 1))
    case 'lowerRoman':
      return toRoman(value).toLowerCase()
    case 'upperRoman':
      return toRoman(value)
    default:
      return String(value)
  }
}

function toRoman(value: number): string {
  const numerals: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  let rest = Math.max(1, Math.min(3999, value))
  let out = ''
  for (const [n, s] of numerals) {
    while (rest >= n) {
      out += s
      rest -= n
    }
  }
  return out
}

/* ------------------------------------------------------------------------ */
/* Document walking                                                          */
/* ------------------------------------------------------------------------ */

interface Segment {
  text: string
  props: RunProps
}

/** One visual line of a paragraph (paragraphs split at line breaks). */
interface RawLine {
  segments: Segment[]
  marker?: string
  /** Start a new page before this line (explicit or last-rendered page break). */
  pageBreakBefore: boolean
  story: 'body' | 'textbox' | 'header' | 'footer'
}

/** Counters shared by every story (body, text boxes, headers, footers). */
interface WalkStats {
  tables: number
  textBoxes: number
  images: number
  columns: number
  renderedBreaks: number
  links: { url: string; text: string; line: RawLine }[]
}

interface WalkContext {
  styles: StyleSheet
  theme: ThemeFonts
  numbering: Numbering
  relationships: Map<string, string>
  story: RawLine['story']
  lines: RawLine[]
  /** Text-box paragraphs, emitted right after the paragraph that anchors them. */
  pendingTextBoxes: RawLine[]
  stats: WalkStats
}

interface ParagraphState {
  props: RunProps
  current: RawLine
  pageBreakPending: boolean
  url?: string
  linkText: string
  /** Complex field stack (HYPERLINK fields carry URLs). */
  fields: { instr: string; result: boolean; url?: string }[]
}

const HYPERLINK_INSTR_RE = /HYPERLINK\s+"([^"]+)"/i

/** The branch of mc:AlternateContent we read; the Fallback duplicates it for old readers. */
function alternateChoice(element: XmlElement): XmlElement | undefined {
  return child(element, 'mc:Choice') ?? child(element, 'mc:Fallback')
}

function walkBlocks(container: XmlElement, ctx: WalkContext): void {
  for (const node of childElements(container)) {
    switch (node.name) {
      case 'w:p':
        walkParagraph(node, ctx)
        break
      case 'w:tbl':
        ctx.stats.tables++
        for (const row of childElements(node, 'w:tr')) {
          for (const cell of childElements(row, 'w:tc')) walkBlocks(cell, ctx)
        }
        break
      case 'w:sdt': {
        const content = child(node, 'w:sdtContent')
        if (content) walkBlocks(content, ctx)
        break
      }
      case 'w:customXml':
      case 'w:ins':
        walkBlocks(node, ctx)
        break
      case 'mc:AlternateContent': {
        const choice = alternateChoice(node)
        if (choice) walkBlocks(choice, ctx)
        break
      }
      case 'w:sectPr':
        readSection(node, ctx)
        break
      default:
        break
    }
  }
}

function readSection(sectPr: XmlElement, ctx: WalkContext): void {
  const count = Number(attr(child(sectPr, 'w:cols'), 'w:num') ?? 1)
  if (Number.isFinite(count) && count > ctx.stats.columns) ctx.stats.columns = Math.min(count, 6)
}

function walkParagraph(p: XmlElement, ctx: WalkContext): void {
  const pPr = child(p, 'w:pPr')
  const styleId = attr(child(pPr ?? p, 'w:pStyle'), 'w:val') ?? ctx.styles.defaultParagraphStyle
  const chain = styleChain(ctx.styles.paragraph, styleId)
  let props = ctx.styles.defaults
  for (const def of chain) props = merge(props, def.run)

  const own = readNumPr(pPr)
  const inherited = [...chain].reverse().find((def) => def.numId !== undefined)
  const numId = own.numId ?? inherited?.numId
  const ilvl = own.ilvl ?? inherited?.ilvl ?? 0
  const marker = numId !== undefined ? ctx.numbering.next(numId, ilvl) : undefined
  const pageBreakBefore = onOff(pPr ? child(pPr, 'w:pageBreakBefore') : undefined) === true

  const state: ParagraphState = {
    props,
    current: { segments: [], marker, pageBreakBefore, story: ctx.story },
    pageBreakPending: false,
    linkText: '',
    fields: [],
  }
  ctx.lines.push(state.current)
  walkInline(p, ctx, state)

  // Text boxes anchored in this paragraph follow it visually.
  if (ctx.pendingTextBoxes.length > 0) ctx.lines.push(...ctx.pendingTextBoxes.splice(0))
}

function addText(text: string, props: RunProps, state: ParagraphState): void {
  if (text === '') return
  state.current.segments.push({ text, props })
  if (state.url !== undefined || state.fields.some((f) => f.result && f.url)) state.linkText += text
}

function newLine(ctx: WalkContext, state: ParagraphState, pageBreak: boolean): void {
  state.current = { segments: [], pageBreakBefore: pageBreak, story: ctx.story }
  ctx.lines.push(state.current)
}

function finishLink(url: string, ctx: WalkContext, state: ParagraphState): void {
  ctx.stats.links.push({ url, text: collapseWhitespace(state.linkText), line: state.current })
  state.linkText = ''
}

function walkTextBoxes(container: XmlElement, ctx: WalkContext): void {
  // Text boxes live deep inside drawing markup; find every w:txbxContent below this node.
  const stack: XmlElement[] = [container]
  while (stack.length > 0) {
    const element = stack.pop()
    if (!element) continue
    if (element.name === 'mc:AlternateContent') {
      const choice = alternateChoice(element)
      if (choice) stack.push(choice)
      continue
    }
    if (element.name === 'a:blip' || element.name === 'v:imagedata') ctx.stats.images++
    if (element.name === 'w:txbxContent') {
      ctx.stats.textBoxes++
      const nested: WalkContext = { ...ctx, story: 'textbox', lines: [], pendingTextBoxes: [] }
      walkBlocks(element, nested)
      ctx.pendingTextBoxes.push(...nested.lines)
      continue
    }
    for (let i = element.children.length - 1; i >= 0; i--) {
      const next = element.children[i]
      if (next !== undefined && typeof next !== 'string') stack.push(next)
    }
  }
}

function walkInline(container: XmlElement, ctx: WalkContext, state: ParagraphState): void {
  for (const node of childElements(container)) {
    switch (node.name) {
      case 'w:r':
        walkRun(node, ctx, state)
        break
      case 'w:hyperlink': {
        const id = attr(node, 'r:id')
        const url = id ? ctx.relationships.get(id) : undefined
        const outer = state.url
        if (url) {
          state.url = url
          state.linkText = ''
        }
        walkInline(node, ctx, state)
        if (url) finishLink(url, ctx, state)
        state.url = outer
        break
      }
      case 'w:fldSimple': {
        const url = HYPERLINK_INSTR_RE.exec(attr(node, 'w:instr') ?? '')?.[1]
        const outer = state.url
        if (url) {
          state.url = url
          state.linkText = ''
        }
        walkInline(node, ctx, state)
        if (url) finishLink(url, ctx, state)
        state.url = outer
        break
      }
      case 'w:ins':
      case 'w:smartTag':
      case 'w:customXml':
        walkInline(node, ctx, state)
        break
      case 'w:sdt': {
        const content = child(node, 'w:sdtContent')
        if (content) walkInline(content, ctx, state)
        break
      }
      case 'mc:AlternateContent': {
        const choice = alternateChoice(node)
        if (choice) walkInline(choice, ctx, state)
        break
      }
      default:
        break
    }
  }
}

function walkRun(r: XmlElement, ctx: WalkContext, state: ParagraphState): void {
  const rPr = child(r, 'w:rPr')
  const charStyle = attr(child(rPr ?? r, 'w:rStyle'), 'w:val')
  let props = state.props
  for (const def of styleChain(ctx.styles.character, charStyle)) props = merge(props, def.run)
  props = merge(props, readRunProps(rPr, ctx.theme))

  for (const node of childElements(r)) {
    switch (node.name) {
      case 'w:t': {
        const field = state.fields[state.fields.length - 1]
        if (!field || field.result) addText(textContent(node), props, state)
        break
      }
      case 'w:tab':
      case 'w:ptab':
        addText('\t', props, state)
        break
      case 'w:br':
      case 'w:cr':
        newLine(ctx, state, attr(node, 'w:type') === 'page')
        break
      case 'w:noBreakHyphen':
        addText('-', props, state)
        break
      case 'w:sym': {
        const code = parseInt(attr(node, 'w:char') ?? '', 16)
        if (Number.isFinite(code) && code > 0) addText(String.fromCodePoint(code), props, state)
        break
      }
      case 'w:lastRenderedPageBreak':
        ctx.stats.renderedBreaks++
        if (state.current.segments.length === 0) state.current.pageBreakBefore = true
        else newLine(ctx, state, true)
        break
      case 'w:fldChar': {
        const type = attr(node, 'w:fldCharType')
        if (type === 'begin') state.fields.push({ instr: '', result: false })
        else if (type === 'separate') {
          const field = state.fields[state.fields.length - 1]
          if (field) {
            field.result = true
            field.url = HYPERLINK_INSTR_RE.exec(field.instr)?.[1]
            if (field.url) state.linkText = ''
          }
        } else if (type === 'end') {
          const field = state.fields.pop()
          if (field?.url) finishLink(field.url, ctx, state)
        }
        break
      }
      case 'w:instrText': {
        const field = state.fields[state.fields.length - 1]
        if (field && !field.result) field.instr += textContent(node)
        break
      }
      case 'w:drawing':
      case 'w:pict':
      case 'w:object':
      case 'mc:AlternateContent':
        walkTextBoxes(node, ctx)
        break
      default:
        break
    }
  }
}

/* ------------------------------------------------------------------------ */
/* Synthetic geometry                                                        */
/* ------------------------------------------------------------------------ */

interface PageSetup {
  width: number
  height: number
  top: number
  bottom: number
  left: number
  right: number
}

const TWIPS_PER_POINT = 20
const A4: PageSetup = { width: 595, height: 842, top: 72, bottom: 72, left: 72, right: 72 }
const DEFAULT_FONT = 'Calibri'
const DEFAULT_SIZE = 11
const AVERAGE_CHAR_WIDTH = 0.5 // x font size
const LINE_HEIGHT = 1.2
const PARAGRAPH_GAP = 0.35
const LIST_INDENT = 18

function readPageSetup(body: XmlElement): PageSetup {
  const sectPr = child(body, 'w:sectPr')
  if (!sectPr) return A4
  const size = child(sectPr, 'w:pgSz')
  const margins = child(sectPr, 'w:pgMar')
  const read = (element: XmlElement | undefined, key: string, fallback: number): number => {
    const value = Number(attr(element, key))
    return Number.isFinite(value) && value > 0 ? value / TWIPS_PER_POINT : fallback
  }
  return {
    width: read(size, 'w:w', A4.width),
    height: read(size, 'w:h', A4.height),
    top: read(margins, 'w:top', A4.top),
    bottom: read(margins, 'w:bottom', A4.bottom),
    left: read(margins, 'w:left', A4.left),
    right: read(margins, 'w:right', A4.right),
  }
}

interface Placed {
  line: Line
  runs: TextRun[]
  atsText: string
  story: RawLine['story']
  sourceIndex: number
}

/**
 * Lay raw lines out on synthetic pages. When Word recorded where pages broke
 * last time it rendered (w:lastRenderedPageBreak), trust those breaks; otherwise
 * estimate from text length.
 */
function placeLines(raw: RawLine[], setup: PageSetup, trustRenderedBreaks: boolean): Placed[] {
  const contentWidth = Math.max(100, setup.width - setup.left - setup.right)
  const placed: Placed[] = []
  let page = 0
  let y = setup.top
  const bodyBottom = setup.height - setup.bottom

  raw.forEach((rawLine, sourceIndex) => {
    const isBand = rawLine.story === 'header' || rawLine.story === 'footer'
    const prefix = rawLine.marker ? `${rawLine.marker} ` : ''
    const segments = prefix ? [{ text: prefix, props: rawLine.segments[0]?.props ?? {} }, ...rawLine.segments] : rawLine.segments
    const atsText = segments.map((s) => s.text).join('')
    const text = collapseWhitespace(atsText)

    if (!isBand && rawLine.pageBreakBefore && y > setup.top) {
      page++
      y = setup.top
    }
    if (text === '') {
      if (!isBand) y += DEFAULT_SIZE * LINE_HEIGHT * 0.6
      return
    }

    const fontSize = dominantSize(segments)
    const indent = rawLine.marker ? LIST_INDENT : 0
    const available = contentWidth - indent
    const estimatedWidth = text.length * fontSize * AVERAGE_CHAR_WIDTH
    const wraps = Math.max(1, Math.ceil(estimatedWidth / available))
    const height = wraps * fontSize * LINE_HEIGHT

    if (!isBand && !trustRenderedBreaks && y + height > bodyBottom && y > setup.top) {
      page++
      y = setup.top
    }

    const top = isBand ? (rawLine.story === 'header' ? setup.top / 2 : bodyBottom + setup.bottom / 3) : Math.min(y, bodyBottom - height)
    const x = setup.left + indent
    const runs: TextRun[] = []
    let cursor = x
    for (const segment of segments) {
      if (segment.text.trim() === '') {
        cursor += segment.text.length * fontSize * AVERAGE_CHAR_WIDTH
        continue
      }
      const size = segment.props.size ?? DEFAULT_SIZE
      const width = Math.min(available, segment.text.length * size * AVERAGE_CHAR_WIDTH)
      runs.push({
        text: segment.text,
        page: isBand ? 0 : page,
        x: Math.min(cursor, setup.left + contentWidth),
        y: top,
        width,
        height: size,
        fontName: segment.props.font ?? DEFAULT_FONT,
        fontSize: size,
        bold: segment.props.bold === true,
        italic: segment.props.italic === true,
      })
      cursor += width
    }
    const boldChars = segments.reduce((n, s) => n + (s.props.bold ? s.text.trim().length : 0), 0)
    const chars = segments.reduce((n, s) => n + s.text.trim().length, 0)
    placed.push({
      line: {
        index: 0,
        text,
        page: isBand ? 0 : page,
        x,
        y: top,
        width: Math.min(available, estimatedWidth),
        height,
        fontSize,
        bold: chars > 0 && boldChars / chars > 0.5,
        column: 0,
        bullet: rawLine.marker !== undefined || startsWithBullet(text),
        atsOrder: 0,
      },
      runs,
      atsText,
      story: rawLine.story,
      sourceIndex,
    })
    if (!isBand) y += height + fontSize * PARAGRAPH_GAP
  })
  return placed
}

function dominantSize(segments: Segment[]): number {
  const weights = new Map<number, number>()
  for (const s of segments) {
    const size = s.props.size ?? DEFAULT_SIZE
    weights.set(size, (weights.get(size) ?? 0) + s.text.trim().length)
  }
  return [...weights.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? DEFAULT_SIZE
}

/* ------------------------------------------------------------------------ */
/* Metadata and relationships                                                */
/* ------------------------------------------------------------------------ */

function readRelationships(root: XmlElement | undefined): Map<string, string> {
  const map = new Map<string, string>()
  if (!root) return map
  for (const rel of childElements(root, 'Relationship')) {
    const id = rel.attrs.Id
    const target = rel.attrs.Target
    if (id && target && rel.attrs.Type?.endsWith('/hyperlink')) map.set(id, target)
  }
  return map
}

function readMetadata(core: XmlElement | undefined, app: XmlElement | undefined, pageCount: number): DocMetadata {
  const text = (root: XmlElement | undefined, name: string): string | undefined => {
    const element = root ? childElements(root).find((c) => c.name === name || localName(c.name) === name) : undefined
    const value = element ? collapseWhitespace(textContent(element)) : ''
    return value === '' ? undefined : value
  }
  return {
    title: text(core, 'dc:title'),
    author: text(core, 'dc:creator'),
    creator: text(app, 'Application'),
    pageCount,
  }
}

/* ------------------------------------------------------------------------ */
/* Entry point                                                               */
/* ------------------------------------------------------------------------ */

/** Extract a DOCX file into the shared ExtractedDocument shape. Throws ExtractError with a user-facing message. */
export async function extractDocx(bytes: Uint8Array, fileName: string): Promise<ExtractedDocument> {
  const zip = await BoundedZipReader.open(bytes)
  const names = zip.names()
  if (!zip.has('word/document.xml')) throw notWordError(names)

  const document = await readXml(zip, 'word/document.xml')
  const body = document ? child(document, 'w:body') : undefined
  if (!body) throw new ExtractError(DAMAGED)

  const theme = readTheme(await readXml(zip, 'word/theme/theme1.xml'))
  const styles = readStyles(await readXml(zip, 'word/styles.xml'), theme)
  const numbering = new Numbering(await readXml(zip, 'word/numbering.xml'))
  const relationships = readRelationships(await readXml(zip, 'word/_rels/document.xml.rels'))

  const stats: WalkStats = { tables: 0, textBoxes: 0, images: 0, columns: 1, renderedBreaks: 0, links: [] }
  const ctx: WalkContext = { styles, theme, numbering, relationships, story: 'body', lines: [], pendingTextBoxes: [], stats }
  walkBlocks(body, ctx)
  const bodyLines = ctx.lines

  // Headers and footers: each part has its own relationships file for links.
  const bandLines: RawLine[] = []
  const bandParts = names.filter((n) => /^word\/(header|footer)\d*\.xml$/.test(n)).sort()
  for (const part of bandParts) {
    const root = await readXml(zip, part)
    if (!root) continue
    const story = part.includes('header') ? 'header' : 'footer'
    const rels = readRelationships(await readXml(zip, part.replace('word/', 'word/_rels/') + '.rels'))
    const partCtx: WalkContext = { ...ctx, relationships: rels, story, lines: [], pendingTextBoxes: [] }
    walkBlocks(root, partCtx)
    bandLines.push(...partCtx.lines)
  }

  const setup = readPageSetup(body)
  const headerLines = bandLines.filter((l) => l.story === 'header')
  const footerLines = bandLines.filter((l) => l.story === 'footer')
  const visualRaw = [...headerLines, ...bodyLines, ...footerLines]
  const placed = placeLines(visualRaw, setup, stats.renderedBreaks > 0)

  // ATS stream order: body (with text boxes moved to the end), then headers/footers.
  const storyRank = { body: 0, textbox: 1, header: 2, footer: 2 } as const
  const atsSequence = [...placed].sort((a, b) => storyRank[a.story] - storyRank[b.story] || a.sourceIndex - b.sourceIndex)
  let atsText = ''
  const atsOffsets = new Map<Placed, number>()
  for (const item of atsSequence) {
    if (atsText !== '') atsText += '\n'
    atsOffsets.set(item, atsText.length + (item.atsText.length - item.atsText.trimStart().length))
    atsText += item.atsText
  }

  const lines: Line[] = placed.map((item, index) => ({ ...item.line, index, atsOrder: atsOffsets.get(item) ?? 0 }))
  markIconBullets(lines)
  const runs = placed.flatMap((p) => p.runs)

  const app = await readXml(zip, 'docProps/app.xml')
  const pagesElement = app ? child(app, 'Pages') : undefined
  const declaredPages = pagesElement ? Number(textContent(pagesElement)) : NaN
  const layoutPages = Math.max(1, ...lines.map((l) => l.page + 1))
  const pageCount = Number.isInteger(declaredPages) && declaredPages > 0 && declaredPages < 100 ? Math.max(declaredPages, layoutPages) : layoutPages
  const pages: PageInfo[] = Array.from({ length: pageCount }, (_, index) => ({ index, width: setup.width, height: setup.height }))

  // Each link sits on the page of the line holding its anchor text.
  const pageOfRawLine = new Map<RawLine, number>()
  for (const item of placed) {
    const source = visualRaw[item.sourceIndex]
    if (source) pageOfRawLine.set(source, item.line.page)
  }
  const links: LinkInfo[] = stats.links.map(({ url, text, line }) => {
    const page = pageOfRawLine.get(line) ?? 0
    return text ? { url, text, page } : { url, page }
  })

  const warnings: string[] = []
  if (stats.textBoxes > 0) {
    warnings.push(
      `${TEXT_BOX_WARNING_PREFIX} ${stats.textBoxes}. Many ATSs skip text inside text boxes, so it is listed after the main text here.`,
    )
  }

  const headerFooterText = placed.filter((p) => p.story === 'header' || p.story === 'footer').map((p) => p.line.text)
  const bodyChars = lines.reduce((n, l) => n + l.text.replace(/\s/g, '').length, 0)

  return {
    fileName,
    fileKind: 'docx',
    fileSize: bytes.byteLength,
    pages,
    atsText,
    visualText: lines.map((l) => l.text).join('\n'),
    lines,
    runs,
    links,
    fonts: summarizeFonts(runs.map((r) => r.fontName)),
    layout: {
      columns: stats.columns,
      columnsPerPage: pages.map(() => stats.columns),
      hasTables: stats.tables > 0,
      headerFooterText,
      imageCount: stats.images,
      textInImagesSuspected: bodyChars < 40,
      unusualCharacters: findUnusualCharacters(runs.map((r) => r.text)),
    },
    metadata: readMetadata(await readXml(zip, 'docProps/core.xml'), app, pageCount),
    warnings,
  }
}
