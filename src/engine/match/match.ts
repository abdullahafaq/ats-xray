/** Compare a CV against a parsed job ad. */
import { sectionAt } from '../content/sections'
import type { DegreeLevel, Issue, KeywordMatch, MatchResult, RequirementCheck, SectionKind } from '../types'
import type { MatchInput } from './index'
import { parseJobDetailed } from './job'
import { findPlainPhrase, findTaxonomyHits } from './lexicon'
import { TAXONOMY } from './taxonomy'
import { formatMonths, listToProse, phraseKeys, tokenizeLine, type Token } from './text'

const DEGREE_RANK: Record<DegreeLevel, number> = { none: 0, associate: 1, bachelor: 2, master: 3, phd: 4 }
const DEGREE_LABEL: Record<DegreeLevel, string> = { none: 'None', associate: 'Associate degree', bachelor: "Bachelor's degree", master: "Master's degree", phd: 'PhD' }

function cvDegree(text: string): DegreeLevel {
  if (/\b(ph\.?d|dphil|doctorate)\b/i.test(text)) return 'phd'
  if (/\b(m\.?sc|m\.?eng|mba|master'?s?|m\.?res|ma\b)/i.test(text)) return 'master'
  if (/\b(b\.?sc|b\.?eng|b\.?a\b|ba \(hons\)|bachelor|ll\.?b|undergraduate|bsc|degree)/i.test(text)) return 'bachelor'
  return 'none'
}

const sameKey = (a: string, b: string) => phraseKeys(a).join(' ') === phraseKeys(b).join(' ')

export function matchJobImpl(input: MatchInput, jd: string): MatchResult {
  const { doc, sections, experience } = input
  const { profile, surfaces } = parseJobDetailed(jd)

  const tokens: Token[] = doc.lines.flatMap((l) => tokenizeLine(l.text, l.index, l.index))
  const lineText = (n: number) => doc.lines[n]?.text ?? ''
  const hits = findTaxonomyHits(tokens, lineText)
  const byCanonical = new Map<string, { lines: number[]; surfaces: string[] }>()
  for (const h of hits) {
    const name = TAXONOMY[h.entry]!.canonical
    const cur = byCanonical.get(name) ?? { lines: [], surfaces: [] }
    cur.lines.push(h.line)
    cur.surfaces.push(h.surface)
    byCanonical.set(name, cur)
  }

  const keywords: KeywordMatch[] = profile.keywords.map((k) => {
    let found = byCanonical.get(k.term)
    if (k.kind === 'domain') {
      const starts = findPlainPhrase(tokens, k.term)
      found = starts.length ? { lines: starts.map((i) => tokens[i]!.line), surfaces: [k.term] } : undefined
    }
    const lines = [...new Set(found?.lines ?? [])]
    const jdSurface = surfaces.get(k.term) ?? k.term
    const cvSurface = found?.surfaces[0]
    const foundIn = [...new Set(lines.map((l) => sectionAt(sections, l)?.kind).filter((x): x is SectionKind => !!x))]
    return {
      term: k.term,
      kind: k.kind,
      weight: k.weight,
      required: k.required,
      jdCount: k.count,
      cvCount: found?.lines.length ?? 0,
      matched: lines.length > 0,
      matchedVia: cvSurface && !sameKey(cvSurface, jdSurface) ? cvSurface : undefined,
      foundIn,
      lines,
    }
  })

  // Requirements
  const requirements: RequirementCheck[] = []
  if (profile.minYears !== undefined) {
    const years = experience.totalMonths / 12
    requirements.push({
      id: 'years',
      label: 'Experience',
      required: `${profile.minYears}+ years`,
      found: experience.totalMonths ? formatMonths(experience.totalMonths) : 'None dated',
      status: years >= profile.minYears ? 'met' : years >= profile.minYears / 2 ? 'partial' : 'missing',
    })
  }
  const eduText = sections.filter((s) => s.kind === 'education').map((s) => s.text).join('\n') || doc.visualText
  const have = cvDegree(eduText)
  if (profile.degree && profile.degree !== 'none') {
    requirements.push({
      id: 'degree',
      label: 'Education',
      required: DEGREE_LABEL[profile.degree],
      found: have === 'none' ? 'Not found' : DEGREE_LABEL[have],
      status: DEGREE_RANK[have] >= DEGREE_RANK[profile.degree] ? 'met' : have === 'none' ? 'missing' : 'partial',
    })
  }
  const titleMatch = !!profile.title && (findPlainPhrase(tokens, profile.title).length > 0 || doc.visualText.toLowerCase().includes(profile.title.toLowerCase()))
  if (profile.title) {
    requirements.push({ id: 'title', label: 'Job title', required: profile.title, found: titleMatch ? 'On your CV' : 'Not on your CV', status: titleMatch ? 'met' : 'missing' })
  }

  // Scores
  const weighted = (list: KeywordMatch[]) => {
    const total = list.reduce((n, k) => n + k.weight * (k.required ? 1.5 : 1), 0)
    return total ? (100 * list.filter((k) => k.matched).reduce((n, k) => n + k.weight * (k.required ? 1.5 : 1), 0)) / total : 100
  }
  const hard = keywords.filter((k) => k.kind !== 'soft')
  const soft = keywords.filter((k) => k.kind === 'soft')
  const hardSkillScore = Math.round(weighted(hard))
  const softSkillScore = Math.round(weighted(soft))
  const reqScore = requirements.length ? (100 * requirements.reduce((n, r) => n + (r.status === 'met' ? 1 : r.status === 'partial' ? 0.5 : 0), 0)) / requirements.length : 100
  const score = Math.round(hardSkillScore * 0.7 + softSkillScore * 0.1 + reqScore * 0.2)

  return {
    score,
    hardSkillScore,
    softSkillScore,
    job: profile,
    keywords,
    requirements,
    titleMatch,
    issues: matchIssues(keywords, requirements, profile.title, titleMatch, surfaces),
  }
}

function matchIssues(keywords: KeywordMatch[], requirements: RequirementCheck[], title: string | undefined, titleMatch: boolean, surfaces: Map<string, string>): Issue[] {
  const out: Issue[] = []
  const missingRequired = keywords.filter((k) => !k.matched && k.required && k.kind !== 'soft')
  const missingOther = keywords.filter((k) => !k.matched && !k.required && k.kind !== 'soft' && k.weight >= 0.35)
  const show = (list: KeywordMatch[]) => listToProse(list.slice(0, 8).map((k) => surfaces.get(k.term) ?? k.term))

  out.push(
    missingRequired.length
      ? { id: 'keywords-required', category: 'keywords', severity: 'critical', title: `Missing ${missingRequired.length} required keyword${missingRequired.length === 1 ? '' : 's'}`, detail: `The ad lists ${show(missingRequired)} as must-haves and your CV never mentions them. Recruiters often filter on exactly these words.`, fix: 'If you have these skills, add them to your Skills section and to a bullet that shows you using them. If you don’t, they’re worth learning before you apply.' }
      : { id: 'keywords-required', category: 'keywords', severity: 'pass', title: 'Every required keyword is on your CV', detail: 'Nice: the must-haves are all there.' },
  )
  if (missingOther.length) {
    out.push({ id: 'keywords-missing', category: 'keywords', severity: 'warning', title: `${missingOther.length} important keyword${missingOther.length === 1 ? '' : 's'} missing`, detail: `The ad mentions ${show(missingOther)}, which don’t appear on your CV.`, fix: 'Add the ones you genuinely have, using the same wording as the ad.' })
  }
  const aliased = keywords.filter((k) => k.matched && k.matchedVia)
  if (aliased.length) {
    const ex = aliased[0]!
    const jdWord = surfaces.get(ex.term) ?? ex.term
    out.push({
      id: 'keywords-wording',
      category: 'keywords',
      severity: 'info',
      title: `${aliased.length} skill${aliased.length === 1 ? '' : 's'} worded differently from the ad`,
      detail: `The ad says "${jdWord}" and you wrote "${ex.matchedVia}". Smart ATSs treat these as the same; older ones and recruiter searches often don’t.`,
      fix: `Use the ad’s wording at least once, e.g. "${ex.matchedVia} (${jdWord})". Also: ${aliased.slice(1, 4).map((k) => `"${k.matchedVia}" → "${surfaces.get(k.term) ?? k.term}"`).join(', ') || 'nothing else'}.`,
    })
  }
  const unproven = keywords.filter((k) => k.matched && (k.kind === 'hard' || k.kind === 'tool') && k.foundIn.length > 0 && k.foundIn.every((s) => s === 'skills' || s === 'other'))
  if (unproven.length) {
    out.push({ id: 'keywords-unproven', category: 'keywords', severity: 'info', title: `${unproven.length} skill${unproven.length === 1 ? '' : 's'} listed but never proven`, detail: `${show(unproven)} only appear in your skills list. Recruiters (and newer ATSs) trust skills more when a bullet shows you using them.`, fix: `Mention them in experience or project bullets, e.g. "Built … using ${unproven[0]!.term}".` })
  }
  const stuffed = keywords.filter((k) => k.cvCount > Math.max(6, k.jdCount * 4))
  if (stuffed.length) {
    out.push({ id: 'keywords-stuffing', category: 'keywords', severity: 'info', title: 'Possible keyword stuffing', detail: `${show(stuffed)} appear${stuffed.length === 1 ? 's' : ''} far more often than the ad asks for. Repetition doesn’t raise most ATS scores and looks forced to recruiters.`, fix: 'Keep the mentions that show real use; cut the rest.' })
  }
  if (title) {
    out.push(
      titleMatch
        ? { id: 'keywords-title', category: 'keywords', severity: 'pass', title: 'Job title appears on your CV', detail: `"${title}" is on your CV, which helps recruiter searches.` }
        : { id: 'keywords-title', category: 'keywords', severity: 'warning', title: `The job title "${title}" isn’t on your CV`, detail: 'Recruiters often search their ATS by job title. CVs with the exact title rank higher.', fix: `Add it to your headline or summary, e.g. "Aspiring ${title}" or "${title} with experience in …".` },
    )
  }
  for (const r of requirements.filter((x) => x.id !== 'title')) {
    if (r.status === 'met') out.push({ id: `requirement-${r.id}`, category: 'keywords', severity: 'pass', title: `${r.label}: requirement met`, detail: `Asks for ${r.required}; you have ${r.found}.` })
    else out.push({ id: `requirement-${r.id}`, category: 'keywords', severity: 'info', title: `${r.label}: asks for ${r.required}`, detail: `Your CV shows ${r.found}. Some ATSs auto-filter on this, but plenty of students get interviews anyway, so apply if the rest fits.`, fix: r.id === 'years' ? 'Count internships, placements, part-time work and substantial projects, with dates, so every month is counted.' : 'If you’re still studying, write your expected graduation date and predicted grade.' })
  }
  return out
}
