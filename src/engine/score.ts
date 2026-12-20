/** Turns issues into 0..100 category scores and an overall score. */
import type { Issue, IssueCategory, ScoreBreakdown, Severity } from './types'

const PENALTY: Record<Severity, number> = { critical: 28, warning: 11, info: 4, pass: 0 }

/** Which score bucket each issue category feeds. */
const BUCKET: Record<IssueCategory, keyof Omit<ScoreBreakdown, 'overall' | 'match'>> = {
  parsing: 'parsing',
  formatting: 'formatting',
  sections: 'sections',
  contact: 'sections',
  experience: 'content',
  content: 'content',
  keywords: 'content',
}

const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)))

export function scoreIssues(issues: Issue[], matchScore?: number): ScoreBreakdown {
  const parts = { parsing: 100, formatting: 100, sections: 100, content: 100 }
  for (const issue of issues) {
    if (issue.category === 'keywords') continue // keywords are scored by the match itself
    parts[BUCKET[issue.category]] -= PENALTY[issue.severity]
  }
  const s = { parsing: clamp(parts.parsing), formatting: clamp(parts.formatting), sections: clamp(parts.sections), content: clamp(parts.content) }
  const overall =
    matchScore === undefined
      ? s.parsing * 0.3 + s.formatting * 0.15 + s.sections * 0.15 + s.content * 0.4
      : s.parsing * 0.25 + s.formatting * 0.1 + s.sections * 0.1 + s.content * 0.25 + matchScore * 0.3
  return { overall: clamp(overall), ...s, ...(matchScore === undefined ? {} : { match: clamp(matchScore) }) }
}

const ORDER: Record<Severity, number> = { critical: 0, warning: 1, info: 2, pass: 3 }

/** Most severe first, stable otherwise. */
export function sortIssues(issues: Issue[]): Issue[] {
  return issues.map((issue, i) => ({ issue, i })).sort((a, b) => ORDER[a.issue.severity] - ORDER[b.issue.severity] || a.i - b.i).map((x) => x.issue)
}
