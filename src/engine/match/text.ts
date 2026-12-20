/**
 * Text primitives shared by both sides of matching (job ad and CV).
 *
 * Tokens keep the punctuation that is part of a skill name (C++, C#, .NET,
 * Node.js, R&D, P&L), and every token carries a comparison key that folds case,
 * UK/US spelling and plurals so "Data Visualisations" and "data visualization"
 * compare equal.
 */

export interface Token {
  /** Text exactly as written. */
  raw: string
  /** Lowercased, spelling-normalised, singularised comparison key. */
  key: string
  /** Source line: CV line index, or line number within the job ad. */
  line: number
  /** Offsets of `raw` within its source line. */
  start: number
  end: number
  /** Phrase-breaking punctuation or a hard line break sits between this token and the previous one. */
  brk: boolean
  /** Segment id. Increments at every hard line break; used for "same line" context checks. */
  seg: number
}

/**
 * One token: a leading-dot name (.NET), or a word that may contain internal
 * apostrophes, dots or ampersands (Node.js, R&D, Bachelor's) and may end in
 * + or # (C++, C#, A+). A lone "&" is its own token and reads as "and".
 */
const TOKEN_RE = /(?<![\p{L}\p{N}])\.\p{L}[\p{L}\p{N}]*|[\p{L}\p{N}]+(?:['’.&][\p{L}\p{N}]+)*[+#]*|&/gu

/** Punctuation between two tokens that stops them forming a phrase. Hyphens, slashes and spaces do not. */
const BREAK_RE = /[,;:!?()[\]{}|•·▪●◦►"“”–—…]|\.|\s-\s|^-\s|\s-$/

/** Words left alone by the plural folder: their trailing "s" is not a plural, or stripping it merges two meanings. */
const NO_SINGULAR = new Set([
  'news', 'series', 'species', 'sales', 'canvas', 'atlas', 'alias', 'bias', 'gas', 'chaos', 'ethos', 'kudos',
  'lens', 'always', 'perhaps', 'whereas', 'towards', 'afterwards', 'yes', 'aws', 'ios', 'macos', 'windows',
  'jenkins', 'pandas', 'kubernetes', 'keras', 'postgres', 'devops', 'mlops', 'finops', 'secops', 'redis', 'saas',
  'paas', 'iaas', 'hons', 'its', 'thus', 'plus', 'minus', 'bonus', 'campus', 'status', 'focus', 'virus',
  'corpus', 'census', 'consensus', 'nexus', 'apparatus', 'stimulus', 'syllabus', 'thesis', 'basis',
  'analysis', 'diagnosis', 'emphasis', 'hypothesis', 'synthesis', 'crisis', 'axis', 'tennis', 'chassis',
])

/** Exact UK -> US spellings that the suffix rules below do not cover. */
const SPELLING: Readonly<Record<string, string>> = {
  centre: 'center', centres: 'centers', metre: 'meter', metres: 'meters', litre: 'liter', litres: 'liters',
  theatre: 'theater', fibre: 'fiber', programme: 'program', programmes: 'programs', catalogue: 'catalog',
  dialogue: 'dialog', analogue: 'analog', licence: 'license', licences: 'licenses', defence: 'defense',
  offence: 'offense', practise: 'practice', judgement: 'judgment', ageing: 'aging', grey: 'gray',
  enrol: 'enroll', enrolment: 'enrollment', fulfil: 'fulfill', fulfilment: 'fulfillment', maths: 'math',
  aluminium: 'aluminum', mould: 'mold', moulding: 'molding', acknowledgement: 'acknowledgment',
  sceptical: 'skeptical', manoeuvre: 'maneuver', jewellery: 'jewelry', tyre: 'tire',
}

const MEDICAL_DIGRAPH = /paed|haem|anaes|gynaec|oesoph|oestr|foet|aetiol|leukaem|oedem|orthopaed|caesar/

/** Fold British spellings to American so either side of the Atlantic matches. Symmetric, so over-folding is harmless. */
function foldSpelling(w: string): string {
  const exact = SPELLING[w]
  if (exact) return exact
  if (MEDICAL_DIGRAPH.test(w)) w = w.replace(/ae/g, 'e').replace(/oe/g, 'e')
  if (w.length >= 6) {
    w = w
      .replace(/isation(s?)$/, 'ization$1')
      .replace(/is(e|es|ed|er|ers|ing)$/, 'iz$1')
      .replace(/ys(e|es|ed|er|ers|ing)$/, 'yz$1')
  }
  w = w.replace(/(?<=[a-z]{3})our(s|ed|ing|ite|ites|able|ably|al|ism)?$/, 'or$1')
  if (w.length >= 8) w = w.replace(/ell(ing|ed|er|ers)$/, 'el$1')
  return w
}

/** Conservative plural folding: "dashboards" -> "dashboard", "companies" -> "company", "processes" -> "process". */
function singular(w: string): string {
  if (w.length <= 3 || NO_SINGULAR.has(w)) return w
  if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`
  if (/(ss|us|is|ics)$/.test(w)) return w
  if (/(sses|xes|ches|shes|zzes)$/.test(w)) return w.slice(0, -2)
  if (w.endsWith('s')) return w.slice(0, -1)
  return w
}

const keyCache = new Map<string, string>()

/** Comparison key for one token. Tokens with digits or symbols (c++, node.js, ga4) are only lowercased. */
export function toKey(raw: string): string {
  const cached = keyCache.get(raw)
  if (cached !== undefined) return cached
  let w = raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]s$/, '')
    .replace(/['’]/g, '')
  if (w === '&') w = 'and'
  else if (/^[a-z]+$/.test(w)) w = singular(foldSpelling(w))
  if (keyCache.size > 50_000) keyCache.clear()
  keyCache.set(raw, w)
  return w
}

/**
 * Tokenise one line.
 * @param continues true when this line carries on from the previous one (a wrapped bullet),
 *   so a phrase may span the line break.
 */
export function tokenizeLine(text: string, line: number, seg: number, continues = false): Token[] {
  const out: Token[] = []
  let prevEnd = 0
  for (const m of text.matchAll(TOKEN_RE)) {
    const start = m.index
    const raw = m[0]
    const gap = text.slice(prevEnd, start)
    const brk = out.length === 0 ? !continues || BREAK_RE.test(gap) : BREAK_RE.test(gap)
    out.push({ raw, key: toKey(raw), line, start, end: start + raw.length, brk, seg })
    prevEnd = start + raw.length
  }
  return out
}

/** Keys of a short phrase (an alias or a title), in order. */
export function phraseKeys(text: string): string[] {
  return tokenizeLine(text, 0, 0).map((t) => t.key)
}

/** Raw tokens of a short phrase, in order. */
export function phraseRaw(text: string): string[] {
  return tokenizeLine(text, 0, 0).map((t) => t.raw)
}

/** Start indices where `keys` occurs as an unbroken run of tokens. */
export function findPhrase(tokens: readonly Token[], keys: readonly string[]): number[] {
  const hits: number[] = []
  const first = keys[0]
  if (first === undefined) return hits
  outer: for (let i = 0; i + keys.length <= tokens.length; i++) {
    if (tokens[i]?.key !== first) continue
    for (let k = 1; k < keys.length; k++) {
      const t = tokens[i + k]
      if (!t || t.brk || t.key !== keys[k]) continue outer
    }
    hits.push(i)
  }
  return hits
}

/** Text of tokens [start, end] as written: the source substring when on one line, else the raw tokens joined. */
export function surfaceOf(tokens: readonly Token[], start: number, end: number, lineText: (line: number) => string): string {
  const a = tokens[start]
  const b = tokens[end]
  if (!a || !b) return ''
  if (a.line === b.line) return lineText(a.line).slice(a.start, b.end)
  return tokens.slice(start, end + 1).map((t) => t.raw).join(' ')
}

/** Join a list for prose: "A", "A and B", "A, B and C". */
export function listToProse(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/** "1 yr 8 mo", "8 mo", "3 yrs". */
export function formatMonths(months: number): string {
  const m = Math.max(0, Math.round(months))
  const years = Math.floor(m / 12)
  const rest = m % 12
  if (years === 0) return `${rest} mo`
  const y = `${years} yr${years === 1 ? '' : 's'}`
  return rest === 0 ? y : `${y} ${rest} mo`
}
