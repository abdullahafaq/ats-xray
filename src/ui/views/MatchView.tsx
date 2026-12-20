import { useMemo, useState } from 'react'
import { BriefcaseBusiness, CircleCheck, CircleDashed, CircleX, ClipboardList, Loader, ScanLine, Target, X } from 'lucide-react'
import type { KeywordMatch, MatchResult, Report, RequirementCheck } from '../../engine/types'
import { Badge } from '../components/Badge'
import { Button } from '../components/Button'
import { Card, ViewHeader } from '../components/Card'
import { CopyButton } from '../components/CopyButton'
import { ScoreBar, ScoreRing } from '../components/ScoreRing'
import { SAMPLE_JOB_AD } from '../lib/samples'
import { cn } from '../lib/cn'
import { KEYWORD_KIND_LABEL, SECTION_LABEL } from '../lib/palette'

const MAX_JD = 20_000

export function MatchView({
  report,
  draft,
  onDraftChange,
  pending,
  onShowLine,
}: {
  report: Report
  draft: string
  onDraftChange: (v: string) => void
  pending: boolean
  onShowLine: (line: number) => void
}) {
  const match = report.match
  return (
    <div>
      <ViewHeader
        title="Job Match"
        description="Paste the job ad and see which keywords the ATS will look for, which ones you already have, and what’s missing. Updates as you type."
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Card className="flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <label htmlFor="jd-input" className="text-[14px] font-semibold text-ink">
              Job ad
            </label>
            <div className="flex items-center gap-1">
              {pending && (
                <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-3" role="status">
                  <Loader className="size-3.5 animate-spin" aria-hidden="true" /> Matching…
                </span>
              )}
              {draft && (
                <Button size="sm" variant="ghost" icon={<X className="size-3.5" />} onClick={() => onDraftChange('')}>
                  Clear
                </Button>
              )}
            </div>
          </div>
          <textarea
            id="jd-input"
            value={draft}
            onChange={(e) => onDraftChange(e.target.value.slice(0, MAX_JD))}
            placeholder="Paste the full job description here: title, requirements, nice-to-haves…"
            spellCheck={false}
            className="scroll-thin min-h-[260px] flex-1 resize-y bg-transparent px-4 py-3 font-mono text-[12.5px] leading-relaxed text-ink placeholder:text-ink-3 focus:outline-none lg:min-h-[420px]"
          />
          <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[12px] text-ink-3">
            <span className="tabular-nums">{draft.length.toLocaleString()} characters</span>
            {!draft && (
              <button type="button" className="text-accent hover:underline" onClick={() => onDraftChange(SAMPLE_JOB_AD)}>
                Use an example job ad
              </button>
            )}
          </div>
        </Card>

        {match ? <MatchSummary match={match} /> : <NoJob />}
      </div>

      {match && (
        <>
          <Requirements items={match.requirements} />
          <Keywords match={match} onShowLine={onShowLine} />
        </>
      )}
    </div>
  )
}

function NoJob() {
  return (
    <Card className="flex flex-col justify-center p-8">
      <div className="mb-4 grid size-11 place-items-center rounded-xl border border-line bg-raised text-accent">
        <Target className="size-5" />
      </div>
      <h3 className="text-[18px] font-semibold tracking-tight text-ink">Most CVs are filtered on keywords</h3>
      <p className="mt-2 max-w-md text-[14px] leading-relaxed text-ink-2">
        Recruiters search their ATS for the exact skills in the ad. Paste one and you’ll get:
      </p>
      <ul className="mt-4 space-y-2 text-[14px] text-ink-2">
        {[
          'A match score weighted toward the “required” skills',
          'Every keyword you’re missing, required ones first',
          'Synonyms we caught (JS ↔ JavaScript) and where they appear',
          'Checks for years of experience, degree and job title',
        ].map((t) => (
          <li key={t} className="flex gap-2.5">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            {t}
          </li>
        ))}
      </ul>
      <p className="mt-6 text-[12.5px] text-ink-3">Jobscan charges for this. Here it’s free and the ad never leaves your browser.</p>
    </Card>
  )
}

function MatchSummary({ match }: { match: MatchResult }) {
  const job = match.job
  const meta = [job.company, job.seniority, job.minYears !== undefined ? `${job.minYears}+ yrs` : undefined].filter(Boolean)
  return (
    <Card className="p-6">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
        <ScoreRing score={match.score} size={148} label="Job match" sublabel="match" />
        <div className="w-full min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <BriefcaseBusiness className="mt-1 size-4 shrink-0 text-ink-3" aria-hidden="true" />
            <div className="min-w-0">
              <div className="truncate text-[16px] font-semibold text-ink">{job.title ?? 'Untitled role'}</div>
              {meta.length > 0 && <div className="text-[13px] text-ink-3 capitalize">{meta.join(' · ')}</div>}
            </div>
          </div>
          <div className="mt-5 space-y-3">
            <ScoreBar label="Hard skills & tools" score={match.hardSkillScore} />
            <ScoreBar label="Soft skills" score={match.softSkillScore} />
          </div>
          <div className="mt-4">
            {match.titleMatch ? (
              <Badge tone="pass" icon={<CircleCheck className="size-3.5" />}>Job title appears in your CV</Badge>
            ) : (
              <Badge tone="warning" icon={<CircleX className="size-3.5" />}>Job title not in your CV</Badge>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}

const REQ_META: Record<RequirementCheck['status'], { tone: 'pass' | 'warning' | 'critical' | 'neutral'; label: string; icon: typeof CircleCheck }> = {
  met: { tone: 'pass', label: 'Met', icon: CircleCheck },
  partial: { tone: 'warning', label: 'Partly', icon: CircleDashed },
  missing: { tone: 'critical', label: 'Missing', icon: CircleX },
  unknown: { tone: 'neutral', label: 'Unclear', icon: CircleDashed },
}

function Requirements({ items }: { items: RequirementCheck[] }) {
  if (items.length === 0) return null
  return (
    <section className="mt-8" aria-labelledby="req-h">
      <h3 id="req-h" className="mb-3 text-[13px] font-semibold tracking-wide text-ink uppercase">
        Requirements check
      </h3>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-line text-[12px] text-ink-3">
              <th scope="col" className="px-4 py-2.5 font-medium">Requirement</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Job asks for</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Your CV shows</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((r) => {
              const m = REQ_META[r.status]
              const Icon = m.icon
              return (
                <tr key={r.id}>
                  <th scope="row" className="px-4 py-3 font-medium text-ink">{r.label}</th>
                  <td className="px-4 py-3 text-ink-2">{r.required}</td>
                  <td className="px-4 py-3 font-mono text-[12.5px] text-ink">{r.found || '—'}</td>
                  <td className="px-4 py-3">
                    <Badge tone={m.tone} icon={<Icon className="size-3.5" />}>{m.label}</Badge>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Card>
    </section>
  )
}

function Keywords({ match, onShowLine }: { match: MatchResult; onShowLine: (line: number) => void }) {
  const [openTerm, setOpenTerm] = useState<string | null>(null)
  const byPriority = (a: KeywordMatch, b: KeywordMatch) => Number(b.required) - Number(a.required) || b.weight - a.weight
  const missing = useMemo(() => match.keywords.filter((k) => !k.matched).sort(byPriority), [match.keywords])
  const matched = useMemo(() => match.keywords.filter((k) => k.matched).sort(byPriority), [match.keywords])
  const open = match.keywords.find((k) => k.term === openTerm) ?? null

  return (
    <section className="mt-8" aria-labelledby="kw-h">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="kw-h" className="text-[13px] font-semibold tracking-wide text-ink uppercase">Keywords</h3>
          <p className="mt-1 text-[13px] text-ink-3">
            {matched.length} of {match.keywords.length} found. Bars show how much weight the ad puts on each one.
          </p>
        </div>
        {missing.length > 0 && (
          <CopyButton size="sm" text={missing.map((k) => k.term).join(', ')} label={`Copy ${missing.length} missing keywords`} />
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <KeywordGroup title="Missing" tone="critical" items={missing} openTerm={openTerm} onToggle={setOpenTerm} empty="Nothing missing. Nice." />
        <KeywordGroup title="Matched" tone="pass" items={matched} openTerm={openTerm} onToggle={setOpenTerm} empty="No matches yet." />
      </div>

      {open && (
        <Card className="mt-4 p-5" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[15px] font-semibold text-ink">{open.term}</span>
            <Badge>{KEYWORD_KIND_LABEL[open.kind]}</Badge>
            {open.required && <Badge tone="critical">Required</Badge>}
            <button type="button" className="ml-auto text-[12px] text-ink-3 hover:text-ink" onClick={() => setOpenTerm(null)}>
              Close
            </button>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-[13px] sm:grid-cols-4">
            <div><dt className="text-ink-3">In job ad</dt><dd className="font-mono text-ink">{open.jdCount}×</dd></div>
            <div><dt className="text-ink-3">In your CV</dt><dd className="font-mono text-ink">{open.cvCount}×</dd></div>
            <div><dt className="text-ink-3">Weight</dt><dd className="font-mono text-ink">{Math.round(open.weight * 100)}%</dd></div>
            <div><dt className="text-ink-3">Found in</dt><dd className="text-ink">{open.foundIn.length ? open.foundIn.map((s) => SECTION_LABEL[s]).join(', ') : '—'}</dd></div>
          </dl>
          {open.matchedVia && (
            <p className="mt-4 text-[13px] text-ink-2">
              The ad says <span className="font-mono text-ink">“{open.term}”</span>, your CV says <span className="font-mono text-ink">“{open.matchedVia}”</span>.
              Most ATSs count that, but some only search the exact wording: consider using both.
            </p>
          )}
          {!open.matched && (
            <p className="mt-4 text-[13px] text-ink-2">
              If you genuinely have this, add it to a bullet that shows how you used it, and to your skills list. Don’t add skills you can’t talk about in an interview.
            </p>
          )}
          {open.lines.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {open.lines.slice(0, 8).map((ln) => (
                <Button key={ln} size="sm" icon={<ScanLine className="size-3.5" />} onClick={() => onShowLine(ln)}>
                  Line {ln + 1}
                </Button>
              ))}
            </div>
          )}
        </Card>
      )}
    </section>
  )
}

function KeywordGroup({
  title,
  tone,
  items,
  openTerm,
  onToggle,
  empty,
}: {
  title: string
  tone: 'critical' | 'pass'
  items: KeywordMatch[]
  openTerm: string | null
  onToggle: (t: string | null) => void
  empty: string
}) {
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center gap-2">
        {tone === 'critical' ? <CircleX className="size-4 text-critical" /> : <CircleCheck className="size-4 text-pass" />}
        <h4 className="text-[14px] font-semibold text-ink">{title}</h4>
        <span className="font-mono text-[12px] text-ink-3">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-[13px] text-ink-3"><ClipboardList className="size-4" /> {empty}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {items.map((k) => {
            const isOpen = openTerm === k.term
            return (
              <li key={k.term}>
                <button
                  type="button"
                  aria-pressed={isOpen}
                  onClick={() => onToggle(isOpen ? null : k.term)}
                  title={k.matchedVia ? `Matched via “${k.matchedVia}”` : undefined}
                  className={cn(
                    'press inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 text-[13px]',
                    tone === 'critical'
                      ? 'border-[color-mix(in_oklab,var(--color-critical)_28%,transparent)] bg-[color-mix(in_oklab,var(--color-critical)_7%,transparent)]'
                      : 'border-[color-mix(in_oklab,var(--color-pass)_26%,transparent)] bg-[color-mix(in_oklab,var(--color-pass)_6%,transparent)]',
                    isOpen && 'ring-2 ring-accent',
                  )}
                >
                  <span className="font-medium text-ink">{k.term}</span>
                  {k.required && <span className="rounded bg-critical/15 px-1 text-[10.5px] font-semibold tracking-wide text-critical uppercase">Req</span>}
                  {k.matchedVia && <span className="font-mono text-[11px] text-ink-3">≈ {k.matchedVia}</span>}
                  <WeightMeter weight={k.weight} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function WeightMeter({ weight }: { weight: number }) {
  const filled = Math.max(1, Math.round(weight * 4))
  return (
    <span className="inline-flex items-end gap-[2px]" aria-label={`Weight ${Math.round(weight * 100)}%`} role="img">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={cn('w-[3px] rounded-sm', i < filled ? 'bg-ink-2' : 'bg-line-strong')} style={{ height: 5 + i * 2.5 }} />
      ))}
    </span>
  )
}
