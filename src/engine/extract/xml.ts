/**
 * A small, safe XML reader for Office Open XML parts.
 *
 * DOMParser is not available in every runtime we target (Vitest runs in Node),
 * and we only need a fraction of XML. Safety properties:
 *   - no DTD processing: <!DOCTYPE ...> is skipped, never interpreted;
 *   - only the five predefined entities and numeric references are expanded,
 *     so there is no entity-expansion ("billion laughs") attack surface;
 *   - no recursion: the tree builder is iterative with a depth cap.
 */

export interface XmlElement {
  /** Qualified name as written, e.g. "w:p". */
  name: string
  attrs: Record<string, string>
  children: XmlNode[]
}

export type XmlNode = XmlElement | string

export type XmlToken =
  | { type: 'open'; name: string; attrs: Record<string, string>; selfClosing: boolean }
  | { type: 'close'; name: string }
  | { type: 'text'; text: string }

export class XmlError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'XmlError'
  }
}

/** Nesting deeper than this is treated as malformed (Word documents are rarely deeper than ~30). */
const MAX_DEPTH = 256

const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

/** Expand the five predefined entities and numeric character references. Anything else is left verbatim. */
export function decodeEntities(text: string): string {
  if (!text.includes('&')) return text
  return text.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-zA-Z]+);/g, (match, body: string) => {
    if (body.startsWith('#')) {
      const codePoint = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10)
      const valid =
        Number.isFinite(codePoint) &&
        codePoint > 0 &&
        codePoint <= 0x10ffff &&
        !(codePoint >= 0xd800 && codePoint <= 0xdfff)
      return valid ? String.fromCodePoint(codePoint) : match
    }
    return NAMED_ENTITIES[body] ?? match
  })
}

const ATTR_RE = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

function parseAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  for (const match of source.matchAll(ATTR_RE)) {
    const name = match[1]
    if (name === undefined) continue
    attrs[name] = decodeEntities(match[2] ?? match[3] ?? '')
  }
  return attrs
}

/** Index of the ">" that closes a tag starting at `start`, skipping ">" inside quoted attribute values. */
function findTagEnd(xml: string, start: number): number {
  let quote: string | null = null
  for (let i = start; i < xml.length; i++) {
    const ch = xml[i]
    if (quote !== null) {
      if (ch === quote) quote = null
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === '>') {
      return i
    }
  }
  return -1
}

function skipPast(xml: string, from: number, terminator: string, what: string): number {
  const end = xml.indexOf(terminator, from)
  if (end === -1) throw new XmlError(`Unterminated ${what}`)
  return end + terminator.length
}

/** Lazily tokenize an XML string into open/close/text tokens. Throws XmlError on malformed markup. */
export function* tokenizeXml(xml: string): Generator<XmlToken> {
  let i = 0
  const length = xml.length
  while (i < length) {
    const lt = xml.indexOf('<', i)
    if (lt === -1) {
      const tail = xml.slice(i)
      if (tail.trim() !== '') yield { type: 'text', text: decodeEntities(tail) }
      return
    }
    if (lt > i) yield { type: 'text', text: decodeEntities(xml.slice(i, lt)) }

    if (xml.startsWith('<!--', lt)) {
      i = skipPast(xml, lt + 4, '-->', 'comment')
    } else if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt + 9)
      if (end === -1) throw new XmlError('Unterminated CDATA section')
      yield { type: 'text', text: xml.slice(lt + 9, end) }
      i = end + 3
    } else if (xml.startsWith('<?', lt)) {
      i = skipPast(xml, lt + 2, '?>', 'processing instruction')
    } else if (xml.startsWith('<!', lt)) {
      // DOCTYPE or other declaration: skip it (including an internal subset) without interpreting it.
      const bracket = xml.indexOf('[', lt)
      const close = xml.indexOf('>', lt)
      if (close === -1) throw new XmlError('Unterminated declaration')
      i = bracket !== -1 && bracket < close ? skipPast(xml, bracket, ']>', 'declaration') : close + 1
    } else if (xml[lt + 1] === '/') {
      const end = xml.indexOf('>', lt)
      if (end === -1) throw new XmlError('Unterminated closing tag')
      yield { type: 'close', name: xml.slice(lt + 2, end).trim() }
      i = end + 1
    } else {
      const end = findTagEnd(xml, lt + 1)
      if (end === -1) throw new XmlError('Unterminated tag')
      const selfClosing = xml[end - 1] === '/'
      const body = xml.slice(lt + 1, selfClosing ? end - 1 : end)
      const nameEnd = body.search(/[\s/]/)
      const name = nameEnd === -1 ? body : body.slice(0, nameEnd)
      if (name === '') throw new XmlError('Tag without a name')
      yield { type: 'open', name, attrs: nameEnd === -1 ? {} : parseAttributes(body.slice(nameEnd)), selfClosing }
      i = end + 1
    }
  }
}

/** Parse XML into a lightweight element tree. Returns the root element. */
export function parseXml(xml: string): XmlElement {
  const root: XmlElement = { name: '#document', attrs: {}, children: [] }
  const stack: XmlElement[] = [root]
  for (const token of tokenizeXml(xml)) {
    const parent = stack[stack.length - 1] ?? root
    if (token.type === 'text') {
      parent.children.push(token.text)
    } else if (token.type === 'open') {
      const element: XmlElement = { name: token.name, attrs: token.attrs, children: [] }
      parent.children.push(element)
      if (!token.selfClosing) {
        if (stack.length > MAX_DEPTH) throw new XmlError('XML nested too deeply')
        stack.push(element)
      }
    } else {
      if (stack.length <= 1 || parent.name !== token.name) {
        throw new XmlError(`Unexpected closing tag </${token.name}>`)
      }
      stack.pop()
    }
  }
  if (stack.length !== 1) throw new XmlError(`Unclosed tag <${stack[stack.length - 1]?.name ?? '?'}>`)
  const first = root.children.find((child): child is XmlElement => typeof child !== 'string')
  if (!first) throw new XmlError('Empty XML document')
  return first
}

/* ------------------------------------------------------------------------ */
/* Tree helpers                                                              */
/* ------------------------------------------------------------------------ */

/** Direct element children, optionally filtered by qualified name. */
export function childElements(element: XmlElement, name?: string): XmlElement[] {
  const out: XmlElement[] = []
  for (const child of element.children) {
    if (typeof child !== 'string' && (name === undefined || child.name === name)) out.push(child)
  }
  return out
}

/** First direct child with the given name. */
export function child(element: XmlElement, name: string): XmlElement | undefined {
  for (const node of element.children) {
    if (typeof node !== 'string' && node.name === name) return node
  }
  return undefined
}

/** All descendants (depth-first, document order) with the given name. Iterative, so deep trees are safe. */
export function descendants(element: XmlElement, name: string): XmlElement[] {
  const out: XmlElement[] = []
  const stack: XmlNode[] = [...element.children].reverse()
  while (stack.length > 0) {
    const node = stack.pop()
    if (node === undefined || typeof node === 'string') continue
    if (node.name === name) out.push(node)
    for (let i = node.children.length - 1; i >= 0; i--) {
      const next = node.children[i]
      if (next !== undefined) stack.push(next)
    }
  }
  return out
}

/** Concatenated text of all descendant text nodes. */
export function textContent(element: XmlElement): string {
  let text = ''
  const stack: XmlNode[] = [element]
  while (stack.length > 0) {
    const node = stack.pop()
    if (node === undefined) continue
    if (typeof node === 'string') {
      text += node
      continue
    }
    for (let i = node.children.length - 1; i >= 0; i--) {
      const next = node.children[i]
      if (next !== undefined) stack.push(next)
    }
  }
  return text
}

/** Local part of a qualified name: "w:p" -> "p". */
export function localName(name: string): string {
  const colon = name.indexOf(':')
  return colon === -1 ? name : name.slice(colon + 1)
}
