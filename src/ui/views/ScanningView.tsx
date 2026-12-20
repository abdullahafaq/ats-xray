import { motion, useReducedMotion } from 'motion/react'
import { Check } from 'lucide-react'
import { SCAN_STEPS } from '../state/scan'
import { cn } from '../lib/cn'

/** A document silhouette with an X-ray beam sweeping over it, plus step labels. */
export function ScanningView({ fileName, step, withJob }: { fileName: string; step: number; withJob: boolean }) {
  const reduce = useReducedMotion()
  const steps = withJob ? SCAN_STEPS : SCAN_STEPS.slice(0, -1)
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-5 py-20 sm:flex-row sm:items-center sm:gap-14" aria-live="polite">
      <div className="lightbox-grid relative h-72 w-52 shrink-0 overflow-hidden rounded-lg border border-line-strong bg-surface p-5">
        <div className="h-3 w-24 rounded bg-ink-3/40" />
        <div className="mt-2 h-2 w-16 rounded bg-ink-3/25" />
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="mt-3 h-1.5 rounded bg-ink-3/20" style={{ width: `${55 + ((i * 37) % 40)}%` }} />
        ))}
        {!reduce && (
          <motion.div
            aria-hidden
            className="absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-accent/25 to-transparent"
            initial={{ top: '-15%' }}
            animate={{ top: ['-15%', '95%', '-15%'] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <div className="absolute top-1/2 h-px w-full bg-accent shadow-[0_0_12px_2px_var(--color-accent)]" />
          </motion.div>
        )}
      </div>
      <div className="mt-10 w-full sm:mt-0">
        <p className="font-mono text-[12px] tracking-wide text-ink-3 uppercase">Scanning</p>
        <p className="mt-1 truncate text-[20px] font-medium text-ink">{fileName}</p>
        <ol className="mt-6 space-y-3">
          {steps.map((label, i) => {
            const done = i < step
            const active = i === step
            return (
              <li key={label} className={cn('flex items-center gap-3 text-[15px] transition-colors', done ? 'text-ink-2' : active ? 'text-ink' : 'text-ink-3/60')}>
                <span className={cn('flex size-5 items-center justify-center rounded-full border', done ? 'border-pass bg-pass/15 text-pass' : active ? 'border-accent text-accent' : 'border-line-strong')}>
                  {done ? <Check className="size-3" aria-hidden /> : active ? <span className="size-1.5 animate-pulse rounded-full bg-accent" /> : null}
                </span>
                {label}
              </li>
            )
          })}
        </ol>
        <p className="mt-8 text-[13px] text-ink-3">Running on this device. Nothing is being uploaded.</p>
      </div>
    </div>
  )
}
