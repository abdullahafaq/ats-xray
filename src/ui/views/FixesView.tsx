import { useId, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, ChevronDown, ScanLine, Wrench } from 'lucide-react'
import type { Issue, IssueCategory, Report, Severity } from '../../engine/types'
import { SeverityIcon } from '../components/Badge'
import { Card, ViewHeader } from '../components/Card'
import { Segmented, Switch } from '../components/Segmented'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { cn } from '../lib/cn'
import { CATEGORY_BLURB, CATEGORY_LABEL, CATEGORY_ORDER, SEVERITY_LABEL, SEVERITY_ORDER } from '../lib/palette'
import { allIssues } from '../lib/report'
import { isStringArray, STORAGE_KEYS } from '../lib/storage'

type Filter = 'all' | Severity

export function useFixed(fileName: string) {
  return useLocalStorage<string[]>(STORAGE_KEYS.fixed(fileName), [], isStringArray)
}

export function FixesView({ report, onShowLine }: { report: Report; onShowLine: (line: number) => void }) {
  const [fixed, setFixed] = useFixed(report.doc.fileName)
  const [filter, setFilter] = useState<Filter>('all')
  const [hideFixed, setHideFixed] = useState(false)
  const fixedSet = useMemo(() => new Set(fixed), [fixed])
  const issues = useMemo(() => allIssues(report), [report])

  const counts = useMemo(() => {
    const c: Record<Severity, number> = { critical: 0, warning: 0, info: 0, pass: 0 }
    for (const i of issues) c[i.severity]++
    return c
  }, [issues])

  const actionable = issues.filter((i) => i.severity !== 'pass')
  const doneCount = actionable.filter((i) => fixedSet.has(i.id)).length
  const progress = actionable.length ? doneCount / actionable.length : 1

  const visible = issues.filter(
    (i) => (filter === 'all' || i.severity === filter) && !(hideFixed && fixedSet.has(i.id)),
  )
  const groups = CATEGORY_ORDER.map((cat) => ({
    cat,
    issues: visible
      .filter((i) => i.category === cat)
      .sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)),
  })).filter((g) => g.issues.length > 0)

  const toggle = (id: string) =>
    setFixed((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  return (
    <div>
      <ViewHeader
        title="Fixes"
        description="Every check we ran, worst first. Tick things off as you fix them; your progress is saved on this device for this file."
      />

      <Card className="mb-5 flex flex-col gap-4 p-5 md:flex-row md:items-center md:gap-8">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[14px] font-medium text-ink">Fix progress</span>
            <span className="font-mono text-[13px] text-ink-2 tabular-nums">
              {doneCount}/{actionable.length} fixed
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Fix progress">
            <div className="h-full rounded-full bg-accent shadow-[var(--glow)] transition-[width] duration-500 ease-[var(--ease-out-strong)]" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
        <dl className="grid grid-cols-4 gap-4 md:gap-6">
          {SEVERITY_ORDER.map((s) => (
            <div key={s} className="flex items-center gap-2">
              <SeverityIcon severity={s} />
              <div>
                <dt className="sr-only">{SEVERITY_LABEL[s]}</dt>
                <dd className="font-mono text-[16px] font-semibold text-ink tabular-nums">{counts[s]}</dd>
              </div>
            </div>
          ))}
        </dl>
      </Card>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented<Filter>
          label="Filter by severity"
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `All ${issues.length}` },
            { value: 'critical', label: `Critical ${counts.critical}` },
            { value: 'warning', label: `Warnings ${counts.warning}` },
            { value: 'info', label: `Tips ${counts.info}` },
            { value: 'pass', label: `Passed ${counts.pass}` },
          ]}
        />
        <Switch checked={hideFixed} onChange={setHideFixed} label="Hide fixed" />
      </div>

      {groups.length === 0 ? (
        <Card className="px-6 py-12 text-center text-[14px] text-ink-2">Nothing here with these filters.</Card>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <CategoryGroup key={g.cat} cat={g.cat} issues={g.issues} fixed={fixedSet} onToggle={toggle} onShowLine={onShowLine} />
          ))}
        </div>
      )}
    </div>
  )
}

function CategoryGroup({
  cat,
  issues,
  fixed,
  onToggle,
  onShowLine,
}: {
  cat: IssueCategory
  issues: Issue[]
  fixed: Set<string>
  onToggle: (id: string) => void
  onShowLine: (line: number) => void
}) {
  return (
    <section aria-labelledby={`cat-${cat}`}>
      <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
        <h3 id={`cat-${cat}`} className="text-[13px] font-semibold tracking-wide text-ink uppercase">
          {CATEGORY_LABEL[cat]}
        </h3>
        <span className="hidden text-[12.5px] text-ink-3 sm:block">{CATEGORY_BLURB[cat]}</span>
      </div>
      <Card className="divide-y divide-line overflow-hidden">
        {issues.map((i) => (
          <IssueRow key={i.id} issue={i} fixed={fixed.has(i.id)} onToggle={() => onToggle(i.id)} onShowLine={onShowLine} />
        ))}
      </Card>
    </section>
  )
}

function IssueRow({
  issue,
  fixed,
  onToggle,
  onShowLine,
}: {
  issue: Issue
  fixed: boolean
  onToggle: () => void
  onShowLine: (line: number) => void
}) {
  const [open, setOpen] = useState(issue.severity === 'critical')
  const reduce = useReducedMotion()
  const panelId = useId()
  const isPass = issue.severity === 'pass'

  return (
    <div className={cn('transition-colors', fixed && 'bg-[color-mix(in_oklab,var(--color-pass)_4%,transparent)]')}>
      <div className="flex items-start gap-3 px-4 py-3">
        {isPass ? (
          <span className="mt-0.5 grid size-5 place-items-center">
            <SeverityIcon severity="pass" />
          </span>
        ) : (
          <button
            type="button"
            role="checkbox"
            aria-checked={fixed}
            aria-label={`Mark “${issue.title}” as fixed`}
            onClick={onToggle}
            className={cn(
              'press mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border',
              fixed ? 'border-transparent bg-pass text-[#03140b]' : 'border-line-strong bg-sunken hover:border-ink-3',
            )}
          >
            {fixed && <Check className="size-3.5" strokeWidth={3} />}
          </button>
        )}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
        >
          {!isPass && <SeverityIcon severity={issue.severity} className="mt-0.5" />}
          <span className={cn('min-w-0 flex-1 text-[14px] leading-snug font-medium', fixed ? 'text-ink-3 line-through decoration-ink-3/50' : 'text-ink')}>
            {issue.title}
          </span>
          <ChevronDown className={cn('mt-0.5 size-4 shrink-0 text-ink-3 transition-transform duration-200', open && 'rotate-180')} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-3 pr-4 pb-4 pl-12 text-[13.5px] leading-relaxed">
              <p className="text-ink-2">{issue.detail}</p>
              {issue.fix && (
                <div className="flex gap-2.5 rounded-lg border border-line bg-raised px-3 py-2.5">
                  <Wrench className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                  <p className="text-ink">
                    <span className="sr-only">How to fix: </span>
                    {issue.fix}
                  </p>
                </div>
              )}
              {issue.evidence && issue.evidence.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[11.5px] font-medium tracking-wide text-ink-3 uppercase">Found in your CV</div>
                  <ul className="space-y-1">
                    {issue.evidence.map((e, idx) => (
                      <li key={idx}>
                        {e.line !== undefined ? (
                          <button
                            type="button"
                            onClick={() => onShowLine(e.line ?? 0)}
                            className="group inline-flex max-w-full items-center gap-2 rounded-md border border-line bg-sunken px-2 py-1 text-left hover:border-[color-mix(in_oklab,var(--color-accent)_45%,transparent)]"
                          >
                            <span className="truncate font-mono text-[12px] text-ink-2 group-hover:text-ink">{e.text}</span>
                            <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] text-accent">
                              <ScanLine className="size-3.5" aria-hidden="true" /> Show in X-Ray
                            </span>
                          </button>
                        ) : (
                          <span className="inline-block rounded-md border border-line bg-sunken px-2 py-1 font-mono text-[12px] text-ink-2">{e.text}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
