// OWNER: match agent. Public API of the job-match layer. Keep these signatures.
import type { ExperienceSummary, ExtractedDocument, JobProfile, MatchResult, Section } from '../types'

export interface MatchInput {
  doc: ExtractedDocument
  sections: Section[]
  experience: ExperienceSummary
}

/** Turn a pasted job description into a structured profile (keywords, years, degree, seniority, title). */
export function parseJob(_jobDescription: string): JobProfile {
  throw new Error('not implemented')
}

/** Compare a CV against a job description. Pure and synchronous. */
export function matchJob(_input: MatchInput, _jobDescription: string): MatchResult {
  throw new Error('not implemented')
}
