import { motion, useReducedMotion } from 'motion/react'
import { Check, Lock } from 'lucide-react'
import { SCAN_STEPS } from '../state/scan'
import { cn } from '../lib/cn'

const STEP_TEXT: Record<(typeof SCAN_STEPS)[number], string> = {
  'Reading file': 'Opening your file',
  'Rebuilding layout': 'Working out the page layout',
  'Reading like an ATS': 'Reading it the way an ATS does',
  'Checking content': 'Checking sections, dates and bullet points',
  'Matching job': 'Comparing it with the job ad',
}

/** A page being read line by line, with the steps listed beside it. */
export function ScanningView({ fileName, step, withJob }: { fileName: string; step: number; withJob: boolean }) {
  const reduce = useReducedMotion()
  const steps = withJob ? SCAN_STEPS : SCAN_STEPS.slice(0, -1)
  return (
    <div className="mx-auto max-w-[680px] px-4 pt-12 sm:px-6 sm:pt-20" aria-live="polite">
      <div className="panel flex flex-col items-center gap-8 p-6 sm:flex-row sm:items-center sm:gap-10 sm:p-8">
        <div className="relative h-52 w-40 shrink-0 overflow-hidden rounded-xl border border-line bg-surface p-4">
          <div className="h-2.5 w-20 rounded-full bg-ink-3/40" />
          <div className="mt-2 h-2 w-14 rounded-full bg-ink-3/25" />
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="mt-2.5 h-1.5 rounded-full bg-ink-3/20" style={{ width: `${55 + ((i * 37) % 40)}%` }} />
          ))}
          {!reduce && (
            <motion.div
              aria-hidden
              className="absolute inset-x-0 h-10 bg-gradient-to-b from-transparent via-accent/20 to-transparent"
              initial={{ top: '-15%' }}
              animate={{ top: ['-15%', '95%', '-15%'] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <div className="absolute top-1/2 h-0.5 w-full bg-accent" />
            </motion.div>
          )}
        </div>
        <div className="w-full min-w-0">
          <h1 className="text-[22px] text-ink">Checking your CV</h1>
          <p className="mt-1 truncate text-[15px] text-ink-3">{fileName}</p>
          <ol className="mt-6 space-y-3">
            {steps.map((label, i) => {
              const done = i < step
              const active = i === step
              return (
                <li key={label} className={cn('flex items-center gap-3 text-[15px] transition-colors', done ? 'text-ink-2' : active ? 'font-medium text-ink' : 'text-ink-3')}>
                  <span
                    className={cn(
                      'grid size-6 shrink-0 place-items-center rounded-full',
                      done ? 'bg-pass text-white' : active ? 'bg-accent-soft text-accent' : 'bg-sunken',
                    )}
                  >
                    {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : active ? <span className="size-2 animate-pulse rounded-full bg-accent" /> : null}
                  </span>
                  {STEP_TEXT[label]}
                </li>
              )
            })}
          </ol>
        </div>
      </div>
      <p className="mt-5 inline-flex w-full items-center justify-center gap-2 text-[14px] text-ink-3">
        <Lock className="size-4" aria-hidden /> Running on this device. Nothing is uploaded.
      </p>
    </div>
  )
}
