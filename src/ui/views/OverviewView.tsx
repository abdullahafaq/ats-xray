import { ArrowRight, Briefcase, ChevronRight } from 'lucide-react'
import type { Issue, Report } from '../../engine/types'
import { SeverityIcon } from '../components/Badge'
import { ScoreBar, ScoreRing } from '../components/ScoreRing'
import type { ViewId } from '../hooks/useHashRoute'
import { allIssues } from '../lib/report'
import { NAV_ITEMS } from '../lib/nav'

function headline(score: number): { title: string; body: string } {
  if (score >= 85) return { title: 'An ATS should read this CV well.', body: 'The basics are in place. Use the tools below to sharpen it for each job.' }
  if (score >= 70) return { title: 'Readable, but a few things could cost you.', body: 'An ATS can read most of it. Fix the items below before you apply.' }
  if (score >= 50) return { title: 'An ATS will miss parts of this CV.', body: 'Some of your details may be lost or scrambled. Start with the fixes below.' }
  return { title: 'An ATS will likely misread this CV.', body: 'Important details are lost or out of order. Fix the items below first.' }
}

const SCORE_PARTS = [
  ['parsing', 'Can it read the text?'],
  ['formatting', 'Layout, fonts and file'],
  ['sections', 'Headings it recognises'],
  ['content', 'How strong your writing is'],
  ['match', 'Fit with the job ad'],
] as const

export function OverviewView({
  report,
  onNavigate,
  onShowLine,
}: {
  report: Report
  onNavigate: (view: ViewId) => void
  onShowLine: (line: number) => void
}) {
  const s = report.score
  const { title, body } = headline(s.overall)
  const issues = allIssues(report)
  const critical = issues.filter((i) => i.severity === 'critical').length
  const warnings = issues.filter((i) => i.severity === 'warning').length
  const top = issues.filter((i) => i.severity === 'critical' || i.severity === 'warning').slice(0, 4)

  return (
    <div className="space-y-5">
      {/* The answer first: score, one sentence, the counts. */}
      <section className="panel grid gap-8 p-6 sm:p-8 md:grid-cols-[auto_1fr] md:items-center">
        <ScoreRing score={s.overall} size={148} stroke={12} label="ATS score" sublabel="out of 100" className="mx-auto md:mx-0" />
        <div className="min-w-0">
          <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] text-ink">{title}</h1>
          <p className="mt-2 max-w-[52ch] text-[16px] text-ink-2">{body}</p>
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
            {critical > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-ink">
                <SeverityIcon severity="critical" /> {critical} must fix
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-ink">
                <SeverityIcon severity="pass" /> Nothing critical
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-ink">
              <SeverityIcon severity="warning" /> {warnings} should fix
            </span>
          </p>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        {/* What to do next. */}
        <section className="panel p-6 sm:p-7">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[20px] text-ink">Fix these first</h2>
            <button type="button" onClick={() => onNavigate('fixes')} className="press inline-flex items-center gap-1 text-[15px] font-medium text-accent hover:underline">
              All {critical + warnings} fixes <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
          {top.length === 0 ? (
            <p className="mt-4 text-[15px] text-ink-2">Nothing urgent. Check the tips in the to-do list, or add a job ad to tailor your CV.</p>
          ) : (
            <ol className="mt-4 divide-y divide-line">
              {top.map((issue) => (
                <TopIssue key={issue.id} issue={issue} onShowLine={onShowLine} />
              ))}
            </ol>
          )}
        </section>

        {/* How the score breaks down, in plain words. */}
        <section className="panel p-6 sm:p-7">
          <h2 className="text-[20px] text-ink">How the score is made</h2>
          <div className="mt-5 space-y-4">
            {SCORE_PARTS.map(([key, hint]) => (
              <div key={key}>
                <ScoreBar label={hint} score={s[key]} muted="Add a job ad" />
              </div>
            ))}
          </div>
          {!report.match && (
            <button type="button" onClick={() => onNavigate('match')} className="press mt-6 flex w-full items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-left text-[15px] font-medium text-accent">
              <Briefcase className="size-5 shrink-0" aria-hidden />
              <span className="flex-1">Add a job ad to see your match</span>
              <ArrowRight className="size-4" aria-hidden />
            </button>
          )}
        </section>
      </div>

      {/* Every tool, named by the question it answers. */}
      <section>
        <h2 className="mt-4 mb-3 px-1 text-[20px] text-ink">Look closer</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {NAV_ITEMS.filter((n) => n.id !== 'overview' && n.id !== 'fixes' && n.id !== 'history').map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onNavigate(n.id)}
              className="panel press group flex items-start gap-4 p-5 text-left hover:bg-raised"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <n.icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-ink">{n.label}</span>
                <span className="mt-0.5 block text-[14px] text-ink-2">{n.question}</span>
              </span>
              <ChevronRight className="mt-2.5 size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

function TopIssue({ issue, onShowLine }: { issue: Issue; onShowLine: (line: number) => void }) {
  const line = issue.evidence?.find((e) => e.line !== undefined)?.line
  return (
    <li className="flex gap-3 py-4 first:pt-1 last:pb-0">
      <SeverityIcon severity={issue.severity} className="mt-1" />
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-semibold text-ink">{issue.title}</p>
        <p className="mt-1 text-[15px] text-ink-2">{issue.fix ?? issue.detail}</p>
        {line !== undefined && (
          <button type="button" onClick={() => onShowLine(line)} className="mt-2 text-[14px] font-medium text-accent hover:underline">
            Show me on the page
          </button>
        )}
      </div>
    </li>
  )
}
