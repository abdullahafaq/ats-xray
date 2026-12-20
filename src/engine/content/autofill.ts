/**
 * Simulates how an ATS application form pre-fills itself from a CV.
 * Fields it can't find come back null: those are what the applicant retypes by hand.
 */
import type { AutofillField, ContactInfo, ExperienceSummary, ExtractedDocument, Section } from '../types'
import { findDateRanges, formatYearMonth } from './dates'
import { isAllCaps, titleCase } from './text'

const DEGREE_RE =
  /\b(?:B\.?Sc|B\.?A|B\.?Eng|M\.?Eng|M\.?Sc|M\.?A|MBA|Ph\.?D|LL\.?B|LL\.?M|BBA|B\.?Com|Bachelor(?:'s)?|Master(?:'s)?|Doctor(?:ate)?|Associate(?:'s)?|Foundation Degree|HND|A[- ]Levels?|IB Diploma)\b[^|•\n]{0,70}/i
const SCHOOL_RE = /\b(?:University|College|Institute|School|Academy|Polytechnic|Universit[éy])\b/i

function field(key: AutofillField['key'], label: string, value: string | undefined | null, confidence: number, line?: number): AutofillField {
  const v = value?.trim()
  return v ? { key, label, value: v, confidence, line } : { key, label, value: null, confidence: 0 }
}

export function buildAutofill(
  doc: ExtractedDocument,
  sections: Section[],
  contact: ContactInfo,
  experience: ExperienceSummary,
  lines: Partial<Record<keyof ContactInfo, number>> = {},
): AutofillField[] {
  const name = contact.name && isAllCaps(contact.name) ? titleCase(contact.name.toLowerCase()) : contact.name
  const nameParts = name?.split(/\s+/) ?? []
  const first = nameParts[0]
  const last = nameParts.length > 1 ? nameParts.slice(1).join(' ') : undefined
  const latest = [...experience.positions].sort((a, b) => Number(b.current) - Number(a.current) || (b.start?.year ?? 0) - (a.start?.year ?? 0))[0]

  let school: { text: string; line: number } | undefined
  let degree: { text: string; line: number } | undefined
  let grad: { text: string; line: number } | undefined
  for (const s of sections.filter((x) => x.kind === 'education')) {
    for (let i = s.startLine; i <= s.endLine; i++) {
      const text = doc.lines[i]?.text ?? ''
      if (!degree) {
        const d = text.match(DEGREE_RE)
        if (d) {
          const range = findDateRanges(d[0])[0]
          const clean = (range ? d[0].slice(0, range.index) : d[0]).replace(/\s{2,}.*$/, '').replace(/[\s,–-]+$/, '')
          degree = { text: clean, line: i }
        }
      }
      if (!school && SCHOOL_RE.test(text)) school = { text: text.split(/[|,•]|\s{2,}/).find((p) => SCHOOL_RE.test(p)) ?? text, line: i }
      if (!grad) {
        const r = findDateRanges(text)[0]
        if (r) grad = { text: r.end ? formatYearMonth(r.end) : r.current ? 'Present' : formatYearMonth(r.start), line: i }
      }
    }
  }

  return [
    field('firstName', 'First name', first, contact.name ? 0.9 : 0, lines.name),
    field('lastName', 'Last name', last, last ? 0.85 : 0, lines.name),
    field('email', 'Email', contact.email, 0.98, lines.email),
    field('phone', 'Phone', contact.phone, 0.9, lines.phone),
    field('location', 'City / location', contact.location, 0.7, lines.location),
    field('linkedin', 'LinkedIn profile', contact.linkedin, 0.95, lines.linkedin),
    field('website', 'Website / portfolio', contact.website ?? contact.github, 0.8, lines.website ?? lines.github),
    field('currentTitle', 'Most recent job title', latest?.title, latest?.title ? 0.7 : 0, latest?.line),
    field('currentCompany', 'Most recent employer', latest?.company, latest?.company ? 0.65 : 0, latest?.line),
    field('school', 'School / university', school?.text, 0.75, school?.line),
    field('degree', 'Degree', degree?.text, 0.7, degree?.line),
    field('graduationDate', 'Graduation date', grad?.text, 0.6, grad?.line),
  ]
}
