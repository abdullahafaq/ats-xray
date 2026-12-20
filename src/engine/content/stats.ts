/** Whole-CV numbers: word count, quantification, verbs, buzzwords, readability. */
import type { BulletAnalysis, ContentStats, ExtractedDocument } from '../types'
import { countWords, phraseRegExp } from './text'
import { BUZZWORDS } from './verbs'

const BUZZWORD_RE = phraseRegExp(BUZZWORDS)

/** Rough English syllable count: vowel groups, minus a silent final "e". */
export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '')
  if (w.length <= 3) return 1
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g)
  return Math.max(1, groups?.length ?? 1)
}

/** Flesch reading ease of a block of prose, clamped to 0..100. */
export function readingEase(text: string): number {
  const sentences = Math.max(1, text.split(/[.!?\n]+/).filter((s) => s.trim().split(/\s+/).length >= 3).length)
  const words = text.match(/[A-Za-z][A-Za-z'-]*/g) ?? []
  if (words.length === 0) return 0
  const syl = words.reduce((n, w) => n + syllables(w), 0)
  const score = 206.835 - 1.015 * (words.length / sentences) - 84.6 * (syl / words.length)
  return Math.round(Math.min(100, Math.max(0, score)))
}

export function computeStats(doc: ExtractedDocument, bullets: BulletAnalysis[]): ContentStats {
  const verbCounts = new Map<string, number>()
  for (const b of bullets) if (b.verb) verbCounts.set(b.verb, (verbCounts.get(b.verb) ?? 0) + 1)

  const buzz = new Map<string, number>()
  for (const m of doc.visualText.matchAll(BUZZWORD_RE)) {
    const term = m[0].toLowerCase()
    buzz.set(term, (buzz.get(term) ?? 0) + 1)
  }

  const prose = bullets.length > 0 ? bullets.map((b) => b.text).join('. ') : doc.visualText
  return {
    wordCount: countWords(doc.visualText),
    pageCount: doc.metadata.pageCount,
    bulletCount: bullets.length,
    quantifiedRatio: bullets.length ? bullets.filter((b) => b.hasMetric).length / bullets.length : 0,
    verbs: [...verbCounts].map(([verb, count]) => ({ verb, count })).sort((a, b) => b.count - a.count),
    buzzwords: [...buzz].map(([term, count]) => ({ term, count })).sort((a, b) => b.count - a.count),
    readingEase: readingEase(prose),
  }
}
