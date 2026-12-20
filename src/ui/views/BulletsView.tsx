import { useMemo, useState, type ReactNode } from 'react'
import { Lightbulb, ScanLine } from 'lucide-react'
import type { BulletAnalysis, BulletFlag, Report } from '../../engine/types'
import { Badge } from '../components/Badge'
import { Card, EmptyState, Stat, ViewHeader } from '../components/Card'
import { Segmented } from '../components/Segmented'
import { cn } from '../lib/cn'
import { pct } from '../lib/format'
import { FLAG_LABEL, scoreTone, SECTION_LABEL } from '../lib/palette'

type Sort = 'weakest' | 'strongest' | 'document'

const TONE_TEXT = { critical: 'text-critical', warning: 'text-warning', info: 'text-accent', pass: 'text-pass' } as const

export function BulletsView({ report, onShowLine }: { report: Report; onShowLine: (line: number) => void }) {
  const { bullets, stats } = report
  const [sort, setSort] = useState<Sort>('weakest')
  const [flag, setFlag] = useState<BulletFlag | 'all' | 'clean'>('all')

  const flagCounts = useMemo(() => {
    const m = new Map<BulletFlag, number>()
    for (const b of bullets) for (const f of b.flags) m.set(f, (m.get(f) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [bullets])

  const cleanCount = bullets.filter((b) => b.flags.length === 0).length
  const avg = bullets.length ? bullets.reduce((s, b) => s + b.score, 0) / bullets.length : 0

  const shown = useMemo(() => {
    const filtered = bullets.filter((b) => (flag === 'all' ? true : flag === 'clean' ? b.flags.length === 0 : b.flags.includes(flag)))
    const sorted = [...filtered]
    if (sort === 'weakest') sorted.sort((a, b) => a.score - b.score)
    else if (sort === 'strongest') sorted.sort((a, b) => b.score - a.score)
    else sorted.sort((a, b) => a.line - b.line)
    return sorted
  }, [bullets, flag, sort])

  if (bullets.length === 0) {
    return (
      <div>
        <ViewHeader title="Bullet Doctor" />
        <EmptyState icon={<Lightbulb className="size-5" />} title="No bullet points found">
          Recruiters skim bullets far faster than paragraphs. Break your experience into 3–5 bullets per role, each starting with an action verb.
        </EmptyState>
      </div>
    )
  }

  const maxVerb = Math.max(1, ...stats.verbs.map((v) => v.count))

  return (
    <div>
      <ViewHeader
        title="Bullet Doctor"
        description="Every bullet, scored the way a recruiter reads it: strong verb first, a concrete result, a number, no filler."
      />

      <div className="mb-5 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="grid grid-cols-2 gap-5 p-5 sm:grid-cols-4">
          <Stat label="Bullets" value={stats.bulletCount || bullets.length} />
          <Stat
            label="Quantified"
            value={pct(stats.quantifiedRatio)}
            tone={stats.quantifiedRatio >= 0.6 ? 'text-pass' : stats.quantifiedRatio >= 0.4 ? 'text-warning' : 'text-critical'}
            hint="aim for 60%+"
          />
          <Stat label="Avg score" value={Math.round(avg)} tone={TONE_TEXT[scoreTone(avg)]} />
          <Stat label="Reading ease" value={Math.round(stats.readingEase)} hint={stats.readingEase >= 50 ? 'easy to skim' : stats.readingEase >= 30 ? 'fairly dense' : 'hard going'} />
        </Card>
        <Card className="grid gap-5 p-5 sm:grid-cols-2">
          <div>
            <div className="mb-2 text-[12px] font-medium tracking-wide text-ink-3 uppercase">Top opening verbs</div>
            {stats.verbs.length === 0 ? (
              <p className="text-[13px] text-ink-3">No action verbs found.</p>
            ) : (
              <ul className="space-y-1.5">
                {stats.verbs.slice(0, 5).map((v) => (
                  <li key={v.verb} className="flex items-center gap-2 text-[13px]">
                    <span className="w-20 truncate text-ink">{v.verb}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
                      <span className="block h-full rounded-full bg-accent/70" style={{ width: `${(v.count / maxVerb) * 100}%` }} />
                    </span>
                    <span className="w-5 text-right font-mono text-[12px] text-ink-3">{v.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <div className="mb-2 text-[12px] font-medium tracking-wide text-ink-3 uppercase">Buzzwords</div>
            {stats.buzzwords.length === 0 ? (
              <p className="text-[13px] text-pass">None. Good.</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {stats.buzzwords.map((b) => (
                  <li key={b.term}>
                    <Badge tone="warning">
                      {b.term}
                      {b.count > 1 && <span className="font-mono opacity-70">×{b.count}</span>}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented<Sort>
          label="Sort bullets"
          size="sm"
          value={sort}
          onChange={setSort}
          options={[
            { value: 'weakest', label: 'Weakest first' },
            { value: 'strongest', label: 'Strongest first' },
            { value: 'document', label: 'CV order' },
          ]}
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by problem">
          <FilterChip active={flag === 'all'} onClick={() => setFlag('all')}>All {bullets.length}</FilterChip>
          {flagCounts.map(([f, n]) => (
            <FilterChip key={f} active={flag === f} onClick={() => setFlag(f)}>
              {FLAG_LABEL[f]} {n}
            </FilterChip>
          ))}
          {cleanCount > 0 && (
            <FilterChip active={flag === 'clean'} onClick={() => setFlag('clean')}>
              No issues {cleanCount}
            </FilterChip>
          )}
        </div>
      </div>

      <ul className="space-y-2.5">
        {shown.map((b) => (
          <li key={`${b.line}-${b.text.slice(0, 16)}`}>
            <BulletCard bullet={b} onShowLine={onShowLine} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'press h-7 rounded-lg border px-2.5 text-[12.5px] font-medium',
        active ? 'border-[color-mix(in_oklab,var(--color-accent)_45%,transparent)] bg-accent-soft text-ink' : 'border-line text-ink-3 hover:text-ink-2',
      )}
    >
      {children}
    </button>
  )
}

function BulletCard({ bullet, onShowLine }: { bullet: BulletAnalysis; onShowLine: (line: number) => void }) {
  const tone = scoreTone(bullet.score)
  const verbMatch = bullet.verb ? bullet.text.match(new RegExp(`^(\\W*)(${escapeRe(bullet.verb)})`, 'i')) : null
  return (
    <Card className="flex gap-4 p-4">
      <div className="flex w-12 shrink-0 flex-col items-center">
        <div className={cn('font-mono text-[20px] leading-none font-semibold tabular-nums', TONE_TEXT[tone])}>{Math.round(bullet.score)}</div>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-sunken">
          <div className="h-full rounded-full" style={{ width: `${bullet.score}%`, background: `var(--color-${tone === 'info' ? 'accent' : tone})` }} />
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] leading-relaxed text-ink">
          {verbMatch ? (
            <>
              {verbMatch[1]}
              <span className="font-semibold text-accent">{verbMatch[2]}</span>
              {bullet.text.slice(verbMatch[0].length)}
            </>
          ) : (
            bullet.text
          )}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] text-ink-3">{SECTION_LABEL[bullet.section]} · {bullet.wordCount} words</span>
          {bullet.hasMetric && <Badge tone="pass">Has a number</Badge>}
          {bullet.flags.map((f) => (
            <Badge key={f} tone={f === 'weak-opener' || f === 'no-metric' ? 'warning' : 'neutral'}>
              {FLAG_LABEL[f]}
            </Badge>
          ))}
          <button
            type="button"
            onClick={() => onShowLine(bullet.line)}
            className="ml-auto inline-flex items-center gap-1 text-[12px] text-ink-3 hover:text-accent"
          >
            <ScanLine className="size-3.5" aria-hidden="true" /> Show in X-Ray
          </button>
        </div>
        {bullet.tips.length > 0 && bullet.flags.length > 0 && (
          <ul className="mt-3 space-y-1 border-t border-line pt-3">
            {bullet.tips.map((t) => (
              <li key={t} className="flex gap-2 text-[13px] leading-relaxed text-ink-2">
                <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
