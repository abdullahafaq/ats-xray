import type { ReactNode } from 'react'
import { CircleCheck, CircleX, Info, TriangleAlert } from 'lucide-react'
import type { Severity } from '../../engine/types'
import { cn } from '../lib/cn'
import { SEVERITY_LABEL, SEVERITY_TEXT, type Tone } from '../lib/palette'

const TONE_BG: Record<Tone | 'neutral' | 'accent', string> = {
  critical: 'text-critical bg-[color-mix(in_oklab,var(--color-critical)_12%,transparent)] border-[color-mix(in_oklab,var(--color-critical)_28%,transparent)]',
  warning: 'text-warning bg-[color-mix(in_oklab,var(--color-warning)_12%,transparent)] border-[color-mix(in_oklab,var(--color-warning)_28%,transparent)]',
  info: 'text-info bg-[color-mix(in_oklab,var(--color-info)_12%,transparent)] border-[color-mix(in_oklab,var(--color-info)_28%,transparent)]',
  pass: 'text-pass bg-[color-mix(in_oklab,var(--color-pass)_12%,transparent)] border-[color-mix(in_oklab,var(--color-pass)_28%,transparent)]',
  accent: 'text-accent bg-accent-soft border-[color-mix(in_oklab,var(--color-accent)_30%,transparent)]',
  neutral: 'text-ink-2 bg-raised border-line',
}

export function Badge({
  tone = 'neutral',
  children,
  className,
  icon,
}: {
  tone?: Tone | 'neutral' | 'accent'
  children: ReactNode
  className?: string
  icon?: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[12px] font-medium whitespace-nowrap',
        TONE_BG[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}

export function SeverityIcon({ severity, className }: { severity: Severity; className?: string }) {
  const cls = cn('size-4 shrink-0', SEVERITY_TEXT[severity], className)
  const label = SEVERITY_LABEL[severity]
  switch (severity) {
    case 'critical':
      return <CircleX className={cls} aria-label={label} role="img" />
    case 'warning':
      return <TriangleAlert className={cls} aria-label={label} role="img" />
    case 'info':
      return <Info className={cls} aria-label={label} role="img" />
    case 'pass':
      return <CircleCheck className={cls} aria-label={label} role="img" />
  }
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line-strong bg-raised px-1 font-mono text-[11px] text-ink-2">
      {children}
    </kbd>
  )
}
