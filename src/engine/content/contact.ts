/**
 * Contact details: name, email, phone, location and profile links, plus where
 * each one was found. Where matters: an ATS reads body text, often skips page
 * headers and footers, and never follows a hyperlink hidden behind "LinkedIn".
 */
import type { ContactInfo, ExtractedDocument, Line, Section } from '../types'
import { classifyHeading } from './headings'
import { findLocation, isLocationLike, titleScore } from './lexicon'
import { findNameLine } from './sections'
import { splitSegments, tokens } from './text'

/** Where a contact detail was found. */
export type ContactSource = 'body' | 'header' | 'link'

export interface LocatedContact {
  info: ContactInfo
  /** Line each detail came from (body text only). */
  lines: Partial<Record<keyof ContactInfo, number>>
  /** How each detail was found: in body text, only in a page header/footer, or only inside a hyperlink. */
  sources: Partial<Record<keyof ContactInfo, ContactSource>>
  /** The name came from the largest text at the top of the first page. */
  nameFromLargestFont: boolean
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/
const PHONE_RE = /(?:\+\s?\d{1,3}[\s.-]?)?(?:\(\s?\d{1,5}\s?\)[\s.-]?)?\d{2,5}(?:[\s.-]?\d{2,6}){1,4}/g
const US_PHONE_RE = /^\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}$/
const LINKEDIN_RE = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|pub)\/([A-Za-z0-9_%-]+)/i
const GITHUB_RE = /(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))(?![\w-])/i
const URL_RE =
  /(?<![@\w.])(?:https?:\/\/)?(?:www\.)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|io|dev|me|co\.uk|uk|net|org|app|xyz|site|tech|ai|page|design|codes|online|info|co|so|sh|portfolio|blog)(?:\/[^\s|,;)]*)?(?![\w@])/gi
const NOT_PERSONAL_SITE = /linkedin\.|github\.com|gmail\.|outlook\.|hotmail\.|yahoo\.|icloud\.|mailto:|tel:/i

const NAME_STOPWORDS = new Set([
  'curriculum', 'vitae', 'resume', 'résumé', 'cv', 'contact', 'phone', 'email', 'mobile', 'address', 'linkedin',
  'github', 'page', 'portfolio', 'website', 'profile', 'summary', 'references',
])
const NAME_PARTICLES = new Set(['van', 'von', 'de', 'da', 'del', 'der', 'di', 'du', 'la', 'le', 'al', 'el', 'bin', 'binti', 'ibn', 'bint'])

/** A plausible personal name: 2-4 capitalised words (particles allowed), no digits or contact clutter. */
export function looksLikeName(text: string): boolean {
  if (/[\d@/:]/.test(text) || text.length > 48) return false
  const words = text.trim().split(/\s+/)
  const core = words.filter((w) => !NAME_PARTICLES.has(w.toLowerCase()))
  if (core.length < 2 || core.length > 4 || words.length > 5) return false
  if (!core.every((w) => /^\p{Lu}[\p{L}'’.-]*$/u.test(w))) return false
  if (words.some((w) => NAME_STOPWORDS.has(w.toLowerCase()))) return false
  if (classifyHeading(text).known || titleScore(text) > 0 || isLocationLike(text)) return false
  return true
}

function digitsOf(text: string): string {
  return text.replace(/\D/g, '')
}

/** First phone-number-shaped match in a line: 10-15 digits, international or national prefix. */
export function findPhone(text: string): string | undefined {
  for (const m of text.matchAll(PHONE_RE)) {
    const raw = m[0].trim()
    const digits = digitsOf(raw)
    if (digits.length < 10 || digits.length > 15) continue
    if (/^(?:19|20)\d{2}\D+(?:19|20)\d{2}$/.test(raw)) continue // a date range
    if (/^[+(0]/.test(raw) || US_PHONE_RE.test(raw)) return raw
  }
  return undefined
}

function linkedinOf(text: string): string | undefined {
  const m = LINKEDIN_RE.exec(text)
  return m ? `linkedin.com/in/${m[1] ?? ''}` : undefined
}

function githubOf(text: string): string | undefined {
  const m = GITHUB_RE.exec(text)
  return m && !/^(?:features|about|orgs|topics|pricing|login)$/i.test(m[1] ?? '') ? `github.com/${m[1] ?? ''}` : undefined
}

function websiteOf(text: string): string | undefined {
  const withoutEmails = text.replace(new RegExp(EMAIL_RE.source, 'g'), ' ')
  for (const m of withoutEmails.matchAll(URL_RE)) {
    if (!NOT_PERSONAL_SITE.test(m[0])) return m[0].replace(/^https?:\/\//i, '').replace(/\/$/, '')
  }
  return undefined
}

/** Lines that are really page-header/footer text the extractor also reported in `layout.headerFooterText`. */
function headerLineSet(doc: ExtractedDocument): Set<number> {
  const header = doc.layout.headerFooterText.map((t) => t.replace(/\s+/g, ' ').trim()).filter((t) => t.length > 0)
  const set = new Set<number>()
  if (header.length === 0) return set
  for (const line of doc.lines) {
    const t = line.text.replace(/\s+/g, ' ').trim()
    if (t.length > 0 && header.some((h) => h.includes(t) || t.includes(h))) set.add(line.index)
  }
  return set
}

/** Lines to search first: the implicit top block and any explicit contact section, then everything else. */
function searchOrder(doc: ExtractedDocument, sections: Section[]): Line[] {
  const preferred = new Set<number>()
  for (const s of sections) {
    if (s.kind !== 'contact') continue
    for (let i = s.startLine; i <= s.endLine; i++) preferred.add(i)
  }
  const first = doc.lines.filter((l) => preferred.has(l.index))
  const rest = doc.lines.filter((l) => !preferred.has(l.index))
  return [...first, ...rest]
}

type Field = Exclude<keyof ContactInfo, 'name' | 'location'>

/**
 * Locate every contact detail and remember where it came from. Search order:
 * contact-area body lines, the rest of the body, header/footer text, then hyperlinks.
 */
export function locateContact(doc: ExtractedDocument, sections: Section[]): LocatedContact {
  const info: ContactInfo = {}
  const lines: LocatedContact['lines'] = {}
  const sources: LocatedContact['sources'] = {}
  const headerLines = headerLineSet(doc)
  const ordered = searchOrder(doc, sections)
  const contactArea = new Set(
    sections.filter((s) => s.kind === 'contact').flatMap((s) => range(s.startLine, s.endLine)),
  )

  const finders: Record<Field, (text: string) => string | undefined> = {
    email: (t) => EMAIL_RE.exec(t)?.[0],
    phone: findPhone,
    linkedin: linkedinOf,
    github: githubOf,
    website: websiteOf,
  }

  for (const field of Object.keys(finders) as Field[]) {
    const find = finders[field]
    // Personal websites only count in the contact area; a project demo link elsewhere is not a homepage.
    const pool = field === 'website' ? ordered.filter((l) => contactArea.has(l.index) || headerLines.has(l.index)) : ordered
    const bodyHit = pool.find((l) => !headerLines.has(l.index) && find(l.text) !== undefined)
    const headerHit = bodyHit ? undefined : pool.find((l) => find(l.text) !== undefined)
    const hit = bodyHit ?? headerHit
    if (hit) {
      info[field] = find(hit.text)
      lines[field] = hit.index
      sources[field] = bodyHit ? 'body' : 'header'
      continue
    }
    const headerText = doc.layout.headerFooterText.find((t) => find(t) !== undefined)
    if (headerText !== undefined) {
      info[field] = find(headerText)
      sources[field] = 'header'
    }
  }

  // Hyperlinks: a CV can show the word "LinkedIn" while the URL lives only in the link target.
  for (const link of doc.links) {
    const url = link.url.trim()
    if (!info.email && /^mailto:/i.test(url)) {
      info.email = url.replace(/^mailto:/i, '').split('?')[0]
      sources.email = 'link'
    } else if (!info.phone && /^tel:/i.test(url)) {
      info.phone = decodeURIComponent(url.replace(/^tel:/i, ''))
      sources.phone = 'link'
    } else if (!info.linkedin && linkedinOf(url)) {
      info.linkedin = linkedinOf(url)
      sources.linkedin = 'link'
    } else if (!info.github && githubOf(url)) {
      info.github = githubOf(url)
      sources.github = 'link'
    } else if (!info.website && !NOT_PERSONAL_SITE.test(url) && /^https?:/i.test(url) && isPersonalLink(link.text, doc, contactArea)) {
      info.website = url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
      sources.website = 'link'
    }
  }

  // Location: contact area first, then header text.
  for (const line of ordered.filter((l) => contactArea.has(l.index))) {
    const found = findLocation(line.text)
    if (found) {
      info.location = found
      lines.location = line.index
      sources.location = headerLines.has(line.index) ? 'header' : 'body'
      break
    }
  }
  if (!info.location) {
    const fromHeader = doc.layout.headerFooterText.map(findLocation).find((l) => l !== undefined)
    if (fromHeader) {
      info.location = fromHeader
      sources.location = 'header'
    }
  }

  const name = locateName(doc, contactArea)
  let nameFromLargestFont = false
  if (name) {
    info.name = name.value
    lines.name = name.line
    sources.name = headerLines.has(name.line) ? 'header' : 'body'
    nameFromLargestFont = name.line === findNameLine(doc)
  }
  return { info, lines, sources, nameFromLargestFont }
}

function range(from: number, to: number): number[] {
  const out: number[] = []
  for (let i = from; i <= to; i++) out.push(i)
  return out
}

/** A link whose anchor text sits in the contact area or says it's a portfolio/website. */
function isPersonalLink(anchor: string | undefined, doc: ExtractedDocument, contactArea: Set<number>): boolean {
  if (!anchor) return false
  const text = anchor.trim()
  if (/\b(?:portfolio|website|personal site|homepage|blog)\b/i.test(text)) return true
  return doc.lines.some((l) => contactArea.has(l.index) && text.length > 2 && l.text.includes(text))
}

/** The name line: largest font at the top of page one if it reads like a name, else the first name-like line. */
function locateName(doc: ExtractedDocument, contactArea: Set<number>): { value: string; line: number } | undefined {
  const largest = findNameLine(doc)
  const candidates = [
    largest,
    ...doc.lines.filter((l) => l.index < 8 || contactArea.has(l.index)).map((l) => l.index),
  ]
  for (const index of candidates) {
    const line = doc.lines[index]
    if (!line || line.bullet) continue
    for (const segment of splitSegments(line.text).slice(0, 2)) {
      const cleaned = segment.replace(/^(?:name:\s*)/i, '').trim()
      if (tokens(cleaned).length >= 2 && looksLikeName(cleaned)) return { value: cleaned, line: index }
    }
  }
  return undefined
}

/** Contact details as an ATS would extract them. */
export function extractContact(doc: ExtractedDocument, sections: Section[]): ContactInfo {
  return locateContact(doc, sections).info
}
