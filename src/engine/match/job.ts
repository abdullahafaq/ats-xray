/** Parse a pasted job ad into a structured JobProfile. */
import type { DegreeLevel, JobProfile, KeywordKind } from '../types'
import { entryKind, findTaxonomyHits, type Hit } from './lexicon'
import { TAXONOMY } from './taxonomy'
import { tokenizeLine, type Token } from './text'

type Context = 'neutral' | 'required' | 'preferred' | 'ignore'

const REQUIRED_HEAD = /^(requirements?|essential|must[- ]haves?|what you('|’)ll need|what we('|’)re looking for|you (will )?have|about you|skills( and| &) experience|qualifications|key skills|person specification|who you are)\b/i
const PREFERRED_HEAD = /^(desirable|nice[- ]to[- ]haves?|preferred|bonus( points)?|it would be (great|nice)|plus(es)?|good to have)\b/i
const IGNORE_HEAD = /^(benefits|perks|what we offer|about us|about the company|who we are|our values|equal opportunit|diversity|how to apply|salary|compensation|location|hours|why join)\b/i
const NEUTRAL_HEAD = /^(responsibilities|the role|what you('|’)ll do|your role|day[- ]to[- ]day|key responsibilities|job description|overview)\b/i
const REQUIRED_WORD = /\b(must|required|essential|mandatory|need to have|you have|proven)\b/i
const PREFERRED_WORD = /\b(desirable|preferred|nice to have|a plus|bonus|ideally|advantageous|beneficial)\b/i

const KIND_WEIGHT: Record<KeywordKind, number> = { hard: 1, tool: 1, certification: 0.9, degree: 0.6, domain: 0.7, soft: 0.35, title: 0.8 }

const STOP = new Set(
  ('a an and are as at be by for from has have in is it of on or our that the their this to we will with you your ' +
    'role team work working job candidate candidates ability experience skills strong excellent good great new ' +
    'within across including include such who what which where when how all any can able also well other more ' +
    'year years day days per company business opportunity opportunities apply applications please looking join ' +
    'help support using use based level ensure etc must should would may need required desirable preferred plus').split(' '),
)

export interface ParsedJob {
  profile: JobProfile
  /** Surface text the job ad used most for each keyword term. */
  surfaces: Map<string, string>
  /** Domain phrases (not in the taxonomy) by term. */
  domainTerms: string[]
}

function headingContext(line: string): Context | undefined {
  const t = line.replace(/^[#*\s]+|[:*\s]+$/g, '')
  if (t.split(/\s+/).length > 7) return undefined
  if (IGNORE_HEAD.test(t)) return 'ignore'
  if (PREFERRED_HEAD.test(t)) return 'preferred'
  if (REQUIRED_HEAD.test(t)) return 'required'
  if (NEUTRAL_HEAD.test(t)) return 'neutral'
  return undefined
}

function parseYears(text: string): number | undefined {
  const re = /(?:at least|minimum(?: of)?|min\.?|over)?\s*(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*\d{1,2}\s*)?\+?\s*years?(?:'|’)?\s*(?:of\s+)?(?:[\w\s/-]{0,40}?)experience/gi
  let best: number | undefined
  for (const m of text.matchAll(re)) {
    const n = Number(m[1])
    if (n > 0 && n < 30) best = best === undefined ? n : Math.min(best, n)
  }
  return best
}

function parseDegree(text: string): DegreeLevel | undefined {
  if (/\b(ph\.?d|doctorate|dphil)\b/i.test(text) && /\b(required|must|essential)\b/i.test(text)) return 'phd'
  if (/\b(master'?s|msc|m\.sc|meng|mba)\b/i.test(text) && !/\bbachelor/i.test(text)) return 'master'
  if (/\b(bachelor'?s?|bsc|b\.sc|ba\b|beng|undergraduate degree|degree in|(2:1|2\.1|first[- ]class)( degree)?|university degree|degree)\b/i.test(text)) return 'bachelor'
  return undefined
}

function parseSeniority(text: string): JobProfile['seniority'] {
  const head = text.slice(0, 600)
  if (/\b(intern(ship)?|placement|industrial year|year in industry|summer analyst|spring (week|insight))\b/i.test(head)) return 'intern'
  if (/\b(graduate|grad scheme|entry[- ]level|new grad)\b/i.test(head)) return 'graduate'
  if (/\b(junior|associate)\b/i.test(head)) return 'junior'
  if (/\b(lead|principal|head of|staff)\b/i.test(head)) return 'lead'
  if (/\bsenior\b/i.test(head)) return 'senior'
  return undefined
}

function parseTitle(lines: string[], hits: Hit[]): string | undefined {
  for (const line of lines.slice(0, 12)) {
    const m = line.match(/^(?:job title|role|position|title)\s*[:\-–]\s*(.+)$/i)
    if (m?.[1]) return m[1].trim()
  }
  const firstIndex = lines.findIndex((l) => l.trim())
  const first = lines[firstIndex]?.trim()
  const looksLikeTitle = !!first && first.split(/\s+/).length <= 8 && !headingContext(first) && !/[.!?]$/.test(first)
  const titleHit = hits.find((h) => entryKind(h.entry) === 'title')
  // A short first line that names a known role ("Graduate Data Engineer") is the title as written.
  if (looksLikeTitle && (titleHit?.line === firstIndex || !titleHit)) return first
  return titleHit?.surface
}

/** Repeated two- and three-word phrases that aren't taxonomy skills: the ad's own jargon. */
function domainTerms(tokens: Token[], covered: Set<number>): string[] {
  const counts = new Map<string, { n: number; surface: string }>()
  for (let i = 0; i < tokens.length - 1; i++) {
    for (const len of [2, 3]) {
      const span = tokens.slice(i, i + len)
      if (span.length < len || span.some((t, k) => (k > 0 && t.brk) || covered.has(i + k) || STOP.has(t.key) || !/^[a-z][a-z-]{2,}$/.test(t.key))) continue
      const key = span.map((t) => t.key).join(' ')
      const cur = counts.get(key)
      counts.set(key, { n: (cur?.n ?? 0) + 1, surface: cur?.surface ?? span.map((t) => t.raw).join(' ') })
    }
  }
  return [...counts.values()].filter((c) => c.n >= 2).sort((a, b) => b.n - a.n).slice(0, 8).map((c) => c.surface.toLowerCase())
}

export function parseJobDetailed(jd: string): ParsedJob {
  const lines = jd.replace(/\r\n/g, '\n').split('\n')
  const tokens: Token[] = []
  const contexts: Context[] = []
  let ctx: Context = 'neutral'
  lines.forEach((line, n) => {
    const head = headingContext(line)
    if (head) ctx = head
    const lineCtx: Context = ctx === 'ignore' ? 'ignore' : PREFERRED_WORD.test(line) ? 'preferred' : REQUIRED_WORD.test(line) ? 'required' : ctx
    for (const t of tokenizeLine(line, n, n)) {
      tokens.push(t)
      contexts.push(lineCtx)
    }
  })
  const lineText = (n: number) => lines[n] ?? ''
  const hits = findTaxonomyHits(tokens, lineText).filter((h) => contexts[h.start] !== 'ignore')

  const agg = new Map<number, { count: number; first: number; required: boolean; preferredOnly: boolean; surfaces: Map<string, number> }>()
  for (const h of hits) {
    const a = agg.get(h.entry) ?? { count: 0, first: h.start, required: false, preferredOnly: true, surfaces: new Map() }
    a.count++
    const c = contexts[h.start]
    if (c === 'required') a.required = true
    if (c !== 'preferred') a.preferredOnly = false
    a.surfaces.set(h.surface, (a.surfaces.get(h.surface) ?? 0) + 1)
    agg.set(h.entry, a)
  }

  const surfaces = new Map<string, string>()
  const total = Math.max(1, tokens.length)
  const keywords: JobProfile['keywords'] = [...agg].flatMap(([entry, a]) => {
    const e = TAXONOMY[entry]
    if (!e || e.kind === 'title') return []
    const top = [...a.surfaces].sort((x, y) => y[1] - x[1])[0]?.[0] ?? e.canonical
    surfaces.set(e.canonical, top)
    const position = 1 - 0.3 * (a.first / total)
    const context = a.required ? 1.3 : a.preferredOnly ? 0.6 : 1
    return [{ term: e.canonical, kind: e.kind, weight: KIND_WEIGHT[e.kind] * (1 + Math.log2(a.count)) * position * context, required: a.required, count: a.count }]
  })

  const covered = new Set(hits.flatMap((h) => Array.from({ length: h.length }, (_, k) => h.start + k)))
  const domain = domainTerms(tokens.filter((_, i) => contexts[i] !== 'ignore'), covered)
  for (const term of domain) {
    keywords.push({ term, kind: 'domain', weight: KIND_WEIGHT.domain, required: false, count: 2 })
    surfaces.set(term, term)
  }
  const max = Math.max(...keywords.map((k) => k.weight), 1e-9)
  for (const k of keywords) k.weight = Math.round((k.weight / max) * 100) / 100
  keywords.sort((a, b) => b.weight - a.weight)

  const body = jd
  return {
    profile: {
      title: parseTitle(lines, hits),
      company: jd.match(/\b(?:at|join)\s+([A-Z][\w&.-]+(?:\s[A-Z][\w&.-]+){0,2})/)?.[1],
      minYears: parseYears(body),
      degree: parseDegree(body),
      seniority: parseSeniority(body),
      keywords: keywords.slice(0, 40),
    },
    surfaces,
    domainTerms: domain,
  }
}
