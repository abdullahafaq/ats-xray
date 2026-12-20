/**
 * Bullet coaching: group wrapped bullet lines, then check each bullet for the
 * things recruiters care about (a strong opening verb, a number, length, tone)
 * and give short, concrete tips.
 */
import type {
  BulletAnalysis, BulletFlag, ExperienceSummary, ExtractedDocument, Line, Position, Section, SectionKind,
} from '../types'
import { findDateRanges } from './dates'
import { analyzeExperience } from './experience'
import { sectionBody } from './sections'
import { capitalise, countWords, normalizeToken, phraseRegExp, stripBullet, tokens } from './text'
import {
  alternativeVerbs, BUZZWORDS, FILLER, pastTense, presentTense, verbInfo, WEAK_OPENERS,
  type VerbInfo, type VerbTheme, type WeakOpener,
} from './verbs'

const BULLET_SECTIONS: ReadonlySet<SectionKind> = new Set(['experience', 'projects', 'volunteering'])
const MAX_WORDS = 32
const MIN_WORDS = 6

const BUZZWORD_RE = phraseRegExp(BUZZWORDS)
const FILLER_RE = phraseRegExp(FILLER)
const FIRST_PERSON_RE = /(?<![\p{L}'’])(?:I(?:['’](?:m|ve|d|ll))?|[Mm]e|[Mm]y|[Mm]yself|[Ww]e|[Oo]ur|[Oo]urs|[Uu]s)(?![\p{L}'’])/u
const PASSIVE_RE =
  /\b(?:was|were|been|being|is|are|got)\s+(?:\w+ly\s+)?(\w+ed|built|made|given|taken|done|led|run|written|taught|held|sold|won|chosen|shown|known|seen|brought|kept|sent|spent|undertaken|overseen)\b/i
/** Adjectives that look like passive participles: "was based", "is experienced". */
const NOT_PASSIVE = new Set([
  'based', 'located', 'experienced', 'skilled', 'qualified', 'dedicated', 'motivated', 'organised', 'organized',
  'detailed', 'interested', 'excited', 'tasked', 'involved', 'responsible', 'required', 'needed', 'focused', 'used',
])
const NUMBER_WORDS_RE =
  /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred|hundreds|thousands?|millions?|billions?|dozens?|doubled|tripled|quadrupled|halved|twofold|threefold|tenfold)\b/i

/** A metric: a number (not a year or a version like "Web3"), %, currency, multiplier or number word. */
export function hasMetric(text: string): boolean {
  if (/[£$€¥₹]\s?\d|\d\s?%|\bper ?cent\b/i.test(text) || NUMBER_WORDS_RE.test(text)) return true
  const stripped = text
    .replace(/\b(?:19|20)\d{2}(?:\/\d{2})?\b/g, ' ') // years and academic years
    .replace(/\b\p{L}+-?\d+\p{L}*\b/gu, ' ') // Web3, S3, COVID-19, ES6
    .replace(/\b\d[Dd]\b/g, ' ') // 2D, 3D
  return /\d/.test(stripped)
}

const METRIC_TIPS: Record<VerbTheme | 'default', string> = {
  leadership: 'Add the scale: how many people did you lead, or how big was the budget?',
  building: 'Add a number: how many users, how much faster, how many hours saved?',
  analysis: 'Add the outcome: what did your analysis change, and by how much?',
  communication: 'Add reach: how many people, attendees or readers?',
  improvement: 'Put a number on it: by what %, or from what to what?',
  operations: 'Add volume: how many orders, events or tasks, and how quickly?',
  people: 'Add scale: how many students, customers or volunteers?',
  growth: 'Add the result: revenue, sign-ups or conversion rate?',
  finance: 'Add the amount: the £ value handled or the % saved.',
  creative: 'Add reach: views, downloads, audience size or sales?',
  default: 'Add a number: how many users, how much time saved, what % improvement?',
}

const PENALTY: Record<BulletFlag | 'no-verb', number> = {
  'weak-opener': 25,
  'no-metric': 20,
  'too-short': 15,
  'no-verb': 12,
  'too-long': 10,
  'first-person': 10,
  'passive-voice': 10,
  'tense-mismatch': 8,
  buzzword: 8,
  filler: 5,
  'repeated-verb': 5,
}

interface RawBullet {
  text: string
  line: number
  section: SectionKind
}

function isDateLine(line: Line): boolean {
  return findDateRanges(line.text).some((r) => r.isRange || !r.yearOnly)
}

/** Join a wrapped continuation onto a bullet, mending words hyphenated across the line break. */
function joinWrapped(text: string, next: string): string {
  return /\p{L}-$/u.test(text) && /^\p{Ll}/u.test(next) ? text.slice(0, -1) + next : `${text} ${next}`
}

/** Is `next` a wrapped continuation of the bullet that started on `head` and currently ends with `prev`? */
function continues(head: Line, prev: Line, next: Line): boolean {
  if (next.bullet || next.column !== head.column || isDateLine(next)) return false
  if (next.page === prev.page && next.y - prev.y > Math.max(prev.height, next.height) * 2.2) return false
  const t = next.text.trim()
  if (/^\p{Ll}/u.test(t) || /^[&(,;–-]/.test(t)) return true
  if (next.page !== prev.page) return false
  const prevText = prev.text.trim()
  const sentenceEnded = /[.!?]$/.test(prevText)
  if (next.x > head.x + 4 && !sentenceEnded) return true
  return /(?:,|;|\b(?:and|or|to|of|the|for|with|in|on|by|a|an))$/i.test(prevText)
}

/** A line written as an achievement sentence rather than a title, date or label. */
function isSentenceLike(line: Line): boolean {
  const text = line.text.trim()
  if (countWords(text) < MIN_WORDS || isDateLine(line)) return false
  const first = normalizeToken(tokens(text)[0] ?? '')
  return /[.;]$/.test(text) || verbInfo(first) !== undefined || matchWeakOpener(text) !== undefined
}

/**
 * Collect bullets from experience, projects and volunteering. Bullet glyph lines
 * start an item and absorb their wrapped lines. CVs written without glyphs have
 * their sentence-like lines treated as bullets instead.
 */
export function collectBullets(doc: ExtractedDocument, sections: Section[]): RawBullet[] {
  const targets = sections.filter((s) => BULLET_SECTIONS.has(s.kind))
  const glyphCount = targets.reduce((n, s) => {
    const { from, to } = sectionBody(s)
    return n + doc.lines.slice(from, to + 1).filter((l) => l.bullet).length
  }, 0)
  const useGlyphs = glyphCount >= 2
  const out: RawBullet[] = []

  for (const section of targets) {
    const { from, to } = sectionBody(section)
    let current: { raw: RawBullet; head: Line; last: Line } | undefined
    const flush = (): void => {
      if (current) out.push(current.raw)
      current = undefined
    }
    for (let i = from; i <= to; i++) {
      const line = doc.lines[i]
      if (!line) continue
      const starts = useGlyphs ? line.bullet : isSentenceLike(line)
      if (starts) {
        flush()
        const text = useGlyphs ? stripBullet(line.text) : line.text.trim()
        if (text.length > 0) current = { raw: { text, line: i, section: section.kind }, head: line, last: line }
        continue
      }
      if (current && continues(current.head, current.last, line)) {
        current.raw.text = joinWrapped(current.raw.text, line.text.trim())
        current.last = line
        continue
      }
      flush()
    }
    flush()
  }
  return out
}

function matchWeakOpener(text: string): WeakOpener | undefined {
  const lower = text.toLowerCase().replace(/’/g, "'")
  return WEAK_OPENERS.find((w) => lower === w.phrase || new RegExp(`^${w.phrase}(?![\\p{L}])`, 'u').test(lower))
}

/** The position a bullet sits under: the last dated line above it in the same section. */
function ownerOf(bullet: RawBullet, positions: Position[], sections: Section[]): Position | undefined {
  const section = sections.find((s) => bullet.line >= s.startLine && bullet.line <= s.endLine)
  if (!section) return undefined
  let owner: Position | undefined
  for (const p of positions) {
    if (p.line >= section.startLine && p.line <= bullet.line) owner = p
  }
  return owner
}

/**
 * Analyse every bullet. `experience` decides which bullets sit under a current
 * role (present tense expected) and which under past roles (past tense).
 */
export function analyzeBullets(
  doc: ExtractedDocument,
  sections: Section[],
  experience: ExperienceSummary = analyzeExperience(doc, sections),
): BulletAnalysis[] {
  const raw = collectBullets(doc, sections)
  const verbs = raw.map((b) => verbInfo(normalizeToken(tokens(b.text)[0] ?? '')))
  const owners = raw.map((b) => ownerOf(b, experience.positions, sections))

  const verbCounts = new Map<string, number>()
  for (const v of verbs) if (v) verbCounts.set(v.base, (verbCounts.get(v.base) ?? 0) + 1)
  const usedBases = new Set(verbCounts.keys())

  // In a current role, mixing tenses is the problem; flag the past-tense bullets only when present tense is also used.
  const presentInCurrent = new Set<Position>()
  raw.forEach((_, i) => {
    const owner = owners[i]
    if (owner?.current && verbs[i]?.tense === 'present') presentInCurrent.add(owner)
  })

  return raw.map((bullet, i) => {
    const verb = verbs[i]
    const owner = owners[i]
    const words = countWords(bullet.text)
    const metric = hasMetric(bullet.text)
    const weak = matchWeakOpener(bullet.text)
    const firstWord = tokens(bullet.text)[0] ?? ''
    const flags: BulletFlag[] = []
    const tips: string[] = []

    if (weak) {
      flags.push('weak-opener')
      tips.push(`Swap '${capitalise(weak.phrase)}' for an action verb: ${weak.suggest.join(', ')}.`)
    } else if (!verb) {
      tips.push('Open with an action verb (Built, Led, Analysed) so the result lands first.')
    }
    if (!metric) {
      flags.push('no-metric')
      tips.push(METRIC_TIPS[verb?.theme ?? 'default'])
    }
    if (words > MAX_WORDS) {
      flags.push('too-long')
      tips.push(`Trim to one or two lines (${words} words now): cut the set-up, keep the action and the result.`)
    }
    if (words < MIN_WORDS) {
      flags.push('too-short')
      tips.push('Add the result: what changed because of this?')
    }
    if (FIRST_PERSON_RE.test(bullet.text)) {
      flags.push('first-person')
      tips.push("Drop 'I', 'my' and 'we'. CV bullets skip the pronoun: 'Built X', not 'I built X'.")
    }
    const passive = PASSIVE_RE.exec(bullet.text)
    if (passive && !NOT_PASSIVE.has((passive[1] ?? '').toLowerCase())) {
      flags.push('passive-voice')
      tips.push(`Make it active: lead with what you did instead of '${passive[0]}'.`)
    }
    const buzz = bullet.text.match(BUZZWORD_RE)
    if (buzz) {
      flags.push('buzzword')
      tips.push(`Cut '${buzz[0]}'. Show it with a fact or a number instead.`)
    }
    const filler = bullet.text.match(FILLER_RE)
    if (filler) {
      flags.push('filler')
      tips.push(`Remove '${filler[0]}': it adds length without adding meaning.`)
    }
    const repeats = verb ? (verbCounts.get(verb.base) ?? 0) : 0
    if (verb && repeats >= 3) {
      flags.push('repeated-verb')
      const alternatives = alternativeVerbs(verb.base, 3, usedBases)
      tips.push(
        `'${capitalise(firstWord)}' opens ${repeats} bullets.${alternatives.length ? ` Mix it up: ${alternatives.join(', ')}.` : ''}`,
      )
    }
    const tenseTip = tenseCheck(verb, owner, firstWord, presentInCurrent)
    if (tenseTip) {
      flags.push('tense-mismatch')
      tips.push(tenseTip)
    }

    const penalty = flags.reduce((sum, f) => sum + PENALTY[f], !weak && !verb ? PENALTY['no-verb'] : 0)
    return {
      text: bullet.text,
      line: bullet.line,
      section: bullet.section,
      verb: verb ? capitalise(normalizeToken(firstWord)) : undefined,
      hasMetric: metric,
      wordCount: words,
      flags,
      score: Math.max(0, Math.min(100, 100 - penalty)),
      tips,
    }
  })
}

function tenseCheck(
  verb: VerbInfo | undefined,
  owner: Position | undefined,
  word: string,
  presentInCurrent: ReadonlySet<Position>,
): string | undefined {
  if (!verb || !owner || verb.tense === 'ambiguous') return undefined
  if (!owner.current && verb.tense === 'present') {
    return `This role has ended, so use past tense: '${pastTense(verb.base)}' rather than '${capitalise(word)}'.`
  }
  if (owner.current && verb.tense === 'past' && presentInCurrent.has(owner)) {
    return `Keep one tense within your current role: '${presentTense(verb.base)}' matches your other bullets there.`
  }
  return undefined
}
