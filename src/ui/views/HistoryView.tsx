import { useState } from 'react'
import { History, Trash2 } from 'lucide-react'
import { Button } from '../components/Button'
import { Card, EmptyState, ViewHeader } from '../components/Card'
import { Sparkline } from '../components/Sparkline'
import { cn } from '../lib/cn'
import { formatDateTime } from '../lib/format'
import { scoreTone } from '../lib/palette'
import { clearHistory, type HistoryEntry } from '../state/history'

const TONE_TEXT = { critical: 'text-critical', warning: 'text-warning', info: 'text-accent', pass: 'text-pass' } as const

export function HistoryView({
  entries,
  onCleared,
  currentId,
  compact = false,
}: {
  entries: HistoryEntry[]
  onCleared: () => void
  currentId?: string
  compact?: boolean
}) {
  const [confirming, setConfirming] = useState(false)
  const chronological = [...entries].reverse()

  const clear = (
    <div className="flex items-center gap-2">
      {confirming ? (
        <>
          <span className="text-[13px] text-ink-2">Delete all saved scores?</span>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              clearHistory()
              setConfirming(false)
              onCleared()
            }}
          >
            Yes, clear
          </Button>
        </>
      ) : (
        <Button size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onClick={() => setConfirming(true)} disabled={entries.length === 0}>
          Clear history
        </Button>
      )}
    </div>
  )

  return (
    <div>
      {!compact && (
        <ViewHeader
          title="History"
          description="Scores from your past scans, stored only in this browser. We keep the numbers, never your CV text."
          actions={clear}
        />
      )}
      {entries.length === 0 ? (
        <EmptyState icon={<History className="size-5" />} title="No scans yet">
          Each scan’s score is saved here so you can watch it climb as you fix things.
        </EmptyState>
      ) : (
        <>
          {chronological.length > 1 && (
            <Card className="mb-5 flex flex-wrap items-center gap-6 p-5">
              <div>
                <div className="text-[12px] font-medium tracking-wide text-ink-3 uppercase">Overall score over time</div>
                <div className="mt-1 font-mono text-[13px] text-ink-2">
                  {chronological[0]?.overall} → <span className="font-semibold text-ink">{chronological[chronological.length - 1]?.overall}</span>
                </div>
              </div>
              <Sparkline values={chronological.map((e) => e.overall)} width={260} height={48} label="Overall score trend" />
              {chronological.some((e) => e.match !== undefined) && (
                <Sparkline
                  values={chronological.filter((e) => e.match !== undefined).map((e) => e.match ?? 0)}
                  width={160}
                  height={48}
                  color="var(--color-info)"
                  label="Job match trend"
                />
              )}
            </Card>
          )}
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-line text-[12px] text-ink-3">
                  <th scope="col" className="px-4 py-2.5 font-medium">File</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Scanned</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Job</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Overall</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Match</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {entries.map((e) => (
                  <tr key={e.id} className={cn(e.id === currentId && 'bg-accent-soft')}>
                    <td className="max-w-[220px] truncate px-4 py-3 font-medium text-ink">{e.fileName}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-2">{formatDateTime(e.date)}</td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-ink-2">{e.jobTitle ?? '—'}</td>
                    <td className={cn('px-4 py-3 text-right font-mono font-semibold tabular-nums', TONE_TEXT[scoreTone(e.overall)])}>{e.overall}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-2">{e.match ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          {compact && <div className="mt-3 flex justify-end">{clear}</div>}
        </>
      )}
    </div>
  )
}
