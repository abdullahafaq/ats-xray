import { useMemo } from 'react'
import { CalendarRange, ScanLine } from 'lucide-react'
import type { Position, Report } from '../../engine/types'
import { Badge } from '../components/Badge'
import { Card, EmptyState, Stat, ViewHeader } from '../components/Card'
import { formatMonths, formatYearMonth, ymToIndex } from '../lib/format'

function nowIndex(createdAt: string): number {
  const d = new Date(createdAt)
  const base = Number.isNaN(d.getTime()) ? new Date() : d
  return base.getFullYear() * 12 + base.getMonth()
}

interface Bar {
  pos: Position
  start: number
  end: number
}

export function TimelineView({ report, onShowLine }: { report: Report; onShowLine: (line: number) => void }) {
  const { experience } = report
  const now = nowIndex(report.createdAt)

  const bars = useMemo<Bar[]>(
    () =>
      experience.positions
        .filter((p) => p.start)
        .map((p) => {
          const start = p.start ? ymToIndex(p.start) : now
          const end = p.current || !p.end ? now : ymToIndex(p.end)
          return { pos: p, start, end: Math.max(end, start + 1) }
        })
        .sort((a, b) => b.start - a.start),
    [experience.positions, now],
  )

  if (bars.length === 0) {
    return (
      <div>
        <ViewHeader title="Timeline" />
        <EmptyState icon={<CalendarRange className="size-5" />} title="No dated positions found">
          An ATS calculates your years of experience from the dates next to each role. Write them as “Sep 2023 – Jun 2024” so they can be read.
        </EmptyState>
      </div>
    )
  }

  const gaps = experience.gaps.map((g) => ({ ...g, s: ymToIndex(g.from), e: ymToIndex(g.to) }))
  const min = Math.min(...bars.map((b) => b.start), ...gaps.map((g) => g.s)) - 2
  const max = Math.max(now, ...bars.map((b) => b.end)) + 2
  const span = Math.max(1, max - min)
  const x = (i: number) => ((i - min) / span) * 100
  const firstYear = Math.ceil(min / 12)
  const lastYear = Math.floor(max / 12)
  const years: number[] = []
  const stepYears = lastYear - firstYear > 12 ? 2 : 1
  for (let y = firstYear; y <= lastYear; y += stepYears) years.push(y)
  const longestGap = gaps.reduce((m, g) => Math.max(m, g.months), 0)

  return (
    <div>
      <ViewHeader
        title="Timeline"
        description="Your experience the way an ATS computes it: every dated role on one axis, overlaps merged, and any gap longer than a couple of months called out."
      />

      <Card className="mb-5 grid grid-cols-2 gap-5 p-5 sm:grid-cols-4">
        <Stat label="Total experience" value={formatMonths(experience.totalMonths)} />
        <Stat label="Roles" value={experience.positions.length} />
        <Stat label="Gaps" value={experience.gaps.length} tone={experience.gaps.length ? 'text-warning' : 'text-pass'} />
        <Stat label="Longest gap" value={longestGap ? formatMonths(longestGap) : 'none'} tone={longestGap >= 6 ? 'text-warning' : 'text-ink'} />
      </Card>

      <Card className="overflow-x-auto p-5">
        <div className="relative min-w-[640px]">
          {/* gap bands span all rows */}
          <div className="relative" style={{ height: bars.length * 56 + 8 }}>
            {years.map((y) => (
              <div key={y} className="absolute inset-y-0 border-l border-line" style={{ left: `${x(y * 12)}%` }} aria-hidden="true" />
            ))}
            {gaps.map((g, i) => (
              <div
                key={i}
                className="hatch absolute inset-y-0 rounded-md border border-dashed border-warning/50"
                style={{ left: `${x(g.s)}%`, width: `${Math.max(0.6, x(g.e) - x(g.s))}%` }}
                title={`${formatMonths(g.months)} gap`}
              >
                <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 -translate-y-full rounded bg-warning px-1.5 py-0.5 font-mono text-[10.5px] font-semibold whitespace-nowrap text-[#1a1100]">
                  {g.months} mo gap
                </span>
              </div>
            ))}
            {bars.map((b, row) => (
              <button
                key={`${b.pos.line}-${row}`}
                type="button"
                onClick={() => onShowLine(b.pos.line)}
                className="group press absolute flex h-10 items-center overflow-hidden rounded-lg border border-[color-mix(in_oklab,var(--color-accent)_45%,transparent)] bg-[color-mix(in_oklab,var(--color-accent)_14%,var(--color-raised))] px-2.5 text-left hover:bg-[color-mix(in_oklab,var(--color-accent)_22%,var(--color-raised))]"
                style={{ top: row * 56 + 8, left: `${x(b.start)}%`, width: `${Math.max(2.5, x(b.end) - x(b.start))}%` }}
                aria-label={`${b.pos.title ?? 'Role'} at ${b.pos.company ?? 'unknown company'}, ${b.pos.dateText}. Show in X-Ray.`}
              >
                {b.pos.current && <span className="absolute inset-y-0 right-0 w-6 bg-gradient-to-r from-transparent to-accent/40" aria-hidden="true" />}
                <span className="min-w-0 truncate text-[12.5px] font-medium text-ink">{b.pos.title ?? 'Untitled role'}</span>
              </button>
            ))}
          </div>
          <div className="relative mt-2 h-5 border-t border-line">
            {years.map((y) => (
              <span key={y} className="absolute top-1 -translate-x-1/2 font-mono text-[11px] text-ink-3" style={{ left: `${x(y * 12)}%` }}>
                {y}
              </span>
            ))}
          </div>
        </div>
      </Card>

      <Card className="mt-5 divide-y divide-line">
        {bars.map((b, i) => (
          <div key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-medium text-ink">{b.pos.title ?? 'Untitled role'}</div>
              <div className="truncate text-[13px] text-ink-3">{b.pos.company ?? 'Company not detected'}</div>
            </div>
            <div className="font-mono text-[12.5px] text-ink-2">
              {b.pos.start ? formatYearMonth(b.pos.start) : '?'} – {b.pos.current ? 'Present' : b.pos.end ? formatYearMonth(b.pos.end) : '?'}
            </div>
            <Badge>{formatMonths(b.pos.months)}</Badge>
            {(b.pos.start && !b.pos.start.monthKnown) || (b.pos.end && !b.pos.end.monthKnown) ? <Badge tone="warning">Year only</Badge> : null}
            <button type="button" onClick={() => onShowLine(b.pos.line)} className="inline-flex items-center gap-1 text-[12px] text-ink-3 hover:text-accent">
              <ScanLine className="size-3.5" aria-hidden="true" /> X-Ray
            </button>
          </div>
        ))}
      </Card>

      {experience.dateFormats.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
          <span>Date formats used:</span>
          {experience.dateFormats.map((f) => (
            <Badge key={f} tone={experience.dateFormats.length > 1 ? 'warning' : 'neutral'}>
              <span className="font-mono">{f}</span>
            </Badge>
          ))}
          {experience.dateFormats.length > 1 && <span className="text-ink-3">Pick one and use it everywhere.</span>}
        </div>
      )}
    </div>
  )
}
