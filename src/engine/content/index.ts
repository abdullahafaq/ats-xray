// OWNER: content agent. Public API of the structure/content layer. Keep these signatures.
import type {
  AutofillField, BulletAnalysis, ContactInfo, ContentStats, ExperienceSummary,
  ExtractedDocument, Issue, Section, SkimZone,
} from '../types'

export function detectSections(_doc: ExtractedDocument): Section[] { throw new Error('not implemented') }
export function extractContact(_doc: ExtractedDocument, _sections: Section[]): ContactInfo { throw new Error('not implemented') }
export function buildAutofill(_doc: ExtractedDocument, _sections: Section[], _contact: ContactInfo, _experience: ExperienceSummary): AutofillField[] { throw new Error('not implemented') }
export function analyzeExperience(_doc: ExtractedDocument, _sections: Section[]): ExperienceSummary { throw new Error('not implemented') }
export function analyzeBullets(_doc: ExtractedDocument, _sections: Section[]): BulletAnalysis[] { throw new Error('not implemented') }
export function computeStats(_doc: ExtractedDocument, _bullets: BulletAnalysis[]): ContentStats { throw new Error('not implemented') }
export function computeSkim(_doc: ExtractedDocument, _sections: Section[]): SkimZone[] { throw new Error('not implemented') }
/** Issues about sections, contact details, experience dates/gaps and bullet quality. */
export function contentIssues(_input: { doc: ExtractedDocument; sections: Section[]; contact: ContactInfo; experience: ExperienceSummary; bullets: BulletAnalysis[]; stats: ContentStats }): Issue[] { throw new Error('not implemented') }
