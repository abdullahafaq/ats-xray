import type { BulletFlag, IssueCategory, KeywordKind, SectionKind, Severity } from '../../engine/types'

/**
 * Section colours for the X-Ray overlay. Mid-tone hues that read on both the
 * white paper render and the dark film render.
 */
/** Section hues come from the theme's categorical set (index.css), so they follow light and dark. */
export const SECTION_COLOR: Record<SectionKind, string> = {
  contact: 'var(--color-cat-1)',
  summary: 'var(--color-cat-2)',
  experience: 'var(--color-cat-3)',
  education: 'var(--color-cat-4)',
  skills: 'var(--color-cat-5)',
  projects: 'var(--color-cat-6)',
  certifications: 'var(--color-cat-4)',
  awards: 'var(--color-cat-3)',
  publications: 'var(--color-cat-2)',
  volunteering: 'var(--color-cat-6)',
  languages: 'var(--color-cat-5)',
  interests: 'var(--color-cat-7)',
  references: 'var(--color-cat-7)',
  other: 'var(--color-cat-7)',
}

export const SECTION_LABEL: Record<SectionKind, string> = {
  contact: 'Contact',
  summary: 'Summary',
  experience: 'Experience',
  education: 'Education',
  skills: 'Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  awards: 'Awards',
  publications: 'Publications',
  volunteering: 'Volunteering',
  languages: 'Languages',
  interests: 'Interests',
  references: 'References',
  other: 'Other',
}

export const SEVERITY_ORDER: Severity[] = ['critical', 'warning', 'info', 'pass']

export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Critical',
  warning: 'Warning',
  info: 'Tip',
  pass: 'Passed',
}

/** Tailwind text colour class per severity. */
export const SEVERITY_TEXT: Record<Severity, string> = {
  critical: 'text-critical',
  warning: 'text-warning',
  info: 'text-info',
  pass: 'text-pass',
}

export const SEVERITY_VAR: Record<Severity, string> = {
  critical: 'var(--color-critical)',
  warning: 'var(--color-warning)',
  info: 'var(--color-info)',
  pass: 'var(--color-pass)',
}

export const CATEGORY_ORDER: IssueCategory[] = [
  'parsing',
  'formatting',
  'sections',
  'contact',
  'experience',
  'content',
  'keywords',
]

export const CATEGORY_LABEL: Record<IssueCategory, string> = {
  parsing: 'Parsing',
  formatting: 'Formatting',
  sections: 'Sections',
  contact: 'Contact details',
  content: 'Content',
  experience: 'Experience & dates',
  keywords: 'Keywords',
}

export const CATEGORY_BLURB: Record<IssueCategory, string> = {
  parsing: 'Can the software read your file at all, in the right order?',
  formatting: 'Layout choices that confuse parsers or hide text.',
  sections: 'Headings an ATS knows how to file.',
  contact: 'Whether recruiters can actually reach you.',
  content: 'How strong your writing is once a human reads it.',
  experience: 'Dates, gaps and how your history adds up.',
  keywords: 'How well you mirror the job ad.',
}

export const FLAG_LABEL: Record<BulletFlag, string> = {
  'weak-opener': 'Weak opener',
  'no-metric': 'No metric',
  'too-long': 'Too long',
  'too-short': 'Too short',
  'first-person': 'First person',
  'passive-voice': 'Passive voice',
  buzzword: 'Buzzword',
  filler: 'Filler words',
  'repeated-verb': 'Repeated verb',
  'tense-mismatch': 'Tense mismatch',
}

export const KEYWORD_KIND_LABEL: Record<KeywordKind, string> = {
  hard: 'Hard skill',
  tool: 'Tool',
  soft: 'Soft skill',
  certification: 'Certification',
  degree: 'Degree',
  title: 'Job title',
  domain: 'Domain',
}

export type Tone = 'critical' | 'warning' | 'info' | 'pass'

/** Map a 0..100 score to a status tone. */
export function scoreTone(score: number): Tone {
  if (score >= 80) return 'pass'
  if (score >= 60) return 'info'
  if (score >= 40) return 'warning'
  return 'critical'
}

export function scoreVerdict(score: number): string {
  if (score >= 85) return 'Robot-ready'
  if (score >= 70) return 'Solid, a few fixes'
  if (score >= 50) return 'Needs work'
  return 'At risk of being misread'
}
