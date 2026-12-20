import type { Issue, Report } from '../../engine/types'
import { SEVERITY_ORDER } from './palette'

/** Report issues plus job-match issues, de-duplicated by id, most severe first. */
export function allIssues(report: Report): Issue[] {
  const seen = new Set<string>()
  const out: Issue[] = []
  for (const i of [...report.issues, ...(report.match?.issues ?? [])]) {
    if (seen.has(i.id)) continue
    seen.add(i.id)
    out.push(i)
  }
  return out.sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity))
}
