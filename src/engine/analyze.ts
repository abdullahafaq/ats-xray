/** Orchestrates every engine layer into a single Report. Pure apart from `createdAt`. */
import {
  analyzeBullets, analyzeExperience, buildAutofill, computeSkim, computeStats,
  contentIssues, detectSections, locateContact,
} from './content'
import { extractionIssues } from './extract/issues'
import { matchJob } from './match'
import { scoreIssues, sortIssues } from './score'
import type { ExtractedDocument, Issue, Report } from './types'

/** Job descriptions shorter than this are treated as "no job ad". */
const MIN_JD_CHARS = 40

export function analyze(doc: ExtractedDocument, jobDescription?: string, now: Date = new Date()): Report {
  const sections = detectSections(doc)
  const located = locateContact(doc, sections)
  const contact = located.info
  const experience = analyzeExperience(doc, sections, now)
  const bullets = analyzeBullets(doc, sections, experience)
  const stats = computeStats(doc, bullets)
  const jd = jobDescription?.trim()
  const match = jd && jd.length >= MIN_JD_CHARS ? matchJob({ doc, sections, experience }, jd) : undefined

  const all: Issue[] = [
    ...extractionIssues(doc),
    ...contentIssues({ doc, sections, contact, experience, bullets, stats, located }),
    ...(match?.issues ?? []),
  ]
  // Guarantee unique ids: later duplicates get a numeric suffix.
  const seen = new Map<string, number>()
  const issues = all.map((issue) => {
    const n = seen.get(issue.id) ?? 0
    seen.set(issue.id, n + 1)
    return n === 0 ? issue : { ...issue, id: `${issue.id}-${n + 1}` }
  })

  return {
    doc,
    score: scoreIssues(issues, match?.score),
    issues: sortIssues(issues),
    sections,
    contact,
    autofill: buildAutofill(doc, sections, contact, experience, located.lines),
    experience,
    bullets,
    stats,
    skim: computeSkim(doc, sections),
    match,
    createdAt: now.toISOString(),
  }
}
