/** Compiled alias index over the taxonomy, plus phrase finding with ambiguity guards. */
import type { KeywordKind } from '../types'
import { TAXONOMY } from './taxonomy'
import { findPhrase, phraseKeys, phraseRaw, type Token } from './text'

export interface CompiledAlias {
  entry: number
  text: string
  keys: string[]
  raw: string[]
  exact: boolean
}

export interface Hit {
  entry: number
  /** Index of the first token. */
  start: number
  length: number
  /** Text as written at this position. */
  surface: string
  line: number
}

/** Words that, right after a case-sensitive one-word skill, show it's ordinary English ("Excel at", "Go to"). */
const AFTER_PLAIN_WORD = new Set(['at', 'in', 'to', 'with', 'under', 'through', 'beyond', 'above', 'ahead', 'back', 'for', 'suite', 'level', 'grade'])
const BEFORE_PLAIN_WORD = new Set(['grade', 'part', 'level', 'class', 'vitamin', 'plan', 'to', 'will', 'can', 'and', 'or'])

export const ALIASES: CompiledAlias[] = TAXONOMY.flatMap((e, entry) =>
  e.aliases.map((a) => ({ entry, text: a.text, keys: phraseKeys(a.text), raw: phraseRaw(a.text), exact: a.exact })),
).filter((a) => a.keys.length > 0)

/** Aliases grouped by their first key for fast scanning. */
const BY_FIRST = new Map<string, CompiledAlias[]>()
for (const a of ALIASES) {
  const k = a.keys[0]!
  const list = BY_FIRST.get(k) ?? []
  list.push(a)
  BY_FIRST.set(k, list)
}

function guarded(alias: CompiledAlias, tokens: readonly Token[], i: number): boolean {
  if (!alias.exact) return true
  for (let k = 0; k < alias.raw.length; k++) if (tokens[i + k]?.raw !== alias.raw[k]) return false
  if (alias.raw.length === 1) {
    const next = tokens[i + 1]
    const prev = tokens[i - 1]
    if (next && !next.brk && AFTER_PLAIN_WORD.has(next.key)) return false
    if (prev && !tokens[i]!.brk && BEFORE_PLAIN_WORD.has(prev.key) && alias.raw[0] !== 'Python') return false
  }
  return true
}

/**
 * Every taxonomy mention in a token stream. Longer phrases win over shorter ones
 * that overlap them ("React Native" beats "React").
 */
export function findTaxonomyHits(tokens: readonly Token[], lineText: (line: number) => string): Hit[] {
  const candidates: Hit[] = []
  tokens.forEach((t, i) => {
    for (const alias of BY_FIRST.get(t.key) ?? []) {
      if (findPhraseAt(tokens, alias.keys, i) && guarded(alias, tokens, i)) {
        const last = tokens[i + alias.keys.length - 1]!
        const surface = t.line === last.line ? lineText(t.line).slice(t.start, last.end) : alias.text
        candidates.push({ entry: alias.entry, start: i, length: alias.keys.length, surface, line: t.line })
      }
    }
  })
  candidates.sort((a, b) => b.length - a.length || a.start - b.start)
  const used = new Set<number>()
  const hits: Hit[] = []
  for (const h of candidates) {
    let free = true
    for (let k = h.start; k < h.start + h.length; k++) if (used.has(k)) free = false
    if (!free) continue
    for (let k = h.start; k < h.start + h.length; k++) used.add(k)
    hits.push(h)
  }
  return hits.sort((a, b) => a.start - b.start)
}

function findPhraseAt(tokens: readonly Token[], keys: readonly string[], i: number): boolean {
  if (tokens[i]?.key !== keys[0]) return false
  for (let k = 1; k < keys.length; k++) {
    const t = tokens[i + k]
    if (!t || t.brk || t.key !== keys[k]) return false
  }
  return true
}

/** Occurrences of an arbitrary phrase (used for domain terms that aren't in the taxonomy). */
export function findPlainPhrase(tokens: readonly Token[], phrase: string): number[] {
  return findPhrase(tokens, phraseKeys(phrase))
}

export function entryKind(entry: number): KeywordKind {
  return TAXONOMY[entry]?.kind ?? 'domain'
}
