/** Public API of the job-match layer. */
import type { ExperienceSummary, ExtractedDocument, JobProfile, MatchResult, Section } from '../types'
import { parseJobDetailed } from './job'
import { matchJobImpl } from './match'

export interface MatchInput {
  doc: ExtractedDocument
  sections: Section[]
  experience: ExperienceSummary
}

/** Turn a pasted job description into a structured profile (keywords, years, degree, seniority, title). */
export function parseJob(jobDescription: string): JobProfile {
  return parseJobDetailed(jobDescription).profile
}

/** Compare a CV against a job description. Pure and synchronous. */
export function matchJob(input: MatchInput, jobDescription: string): MatchResult {
  return matchJobImpl(input, jobDescription)
}
