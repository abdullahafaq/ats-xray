import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { clamp } from '../lib/format'
import { scoreTone } from '../lib/palette'
import { cn } from '../lib/cn'

const TONE_COLOR = {
  critical: 'var(--color-critical)',
  warning: 'var(--color-warning)',
  info: 'var(--color-accent)',
  pass: 'var(--color-pass)',
} as const

/** Count a number up from 0 once, honouring reduced motion. */
export function useCountUp(target: number, duration = 1.1): number {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(reduce ? target : 0)
  const from = useRef(0)
  useEffect(() => {
    if (reduce) {
      setValue(target)
      return
    }
    const controls = animate(from.current, target, {
      duration,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (v) => {
        from.current = v
        setValue(v)
      },
    })
    return () => controls.stop()
  }, [target, duration, reduce])
  return value
}

export function ScoreRing({
  score,
  size = 132,
  stroke = 9,
  label,
  sublabel,
  className,
}: {
  score: number
  size?: number
  stroke?: number
  label?: string
  sublabel?: string
  className?: string
}) {
  const value = useCountUp(clamp(score))
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const color = TONE_COLOR[scoreTone(score)]
  return (
    <div
      className={cn('relative shrink-0', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label ?? 'Score'}: ${Math.round(score)} out of 100`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line-strong)" strokeWidth={stroke} />
        {/* tick marks: a quiet radiograph ruler */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r - stroke - 3}
          fill="none"
          stroke="var(--color-line-strong)"
          strokeWidth={3}
          strokeDasharray={`1 ${((2 * Math.PI * (r - stroke - 3)) / 60 - 1).toFixed(3)}`}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / 100)}
          style={{ filter: `drop-shadow(0 0 6px color-mix(in oklab, ${color} 55%, transparent))` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="font-mono font-semibold tracking-tight text-ink tabular-nums" style={{ fontSize: size * 0.3, lineHeight: 1 }}>
            {Math.round(value)}
          </div>
          {sublabel && <div className="mt-1 text-[11px] font-medium tracking-wide text-ink-3 uppercase">{sublabel}</div>}
        </div>
      </div>
    </div>
  )
}

export function ScoreBar({ label, score, muted }: { label: string; score: number | undefined; muted?: string }) {
  const value = useCountUp(score ?? 0, 0.9)
  const color = score === undefined ? 'var(--color-line-strong)' : TONE_COLOR[scoreTone(score)]
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-[12.5px] text-ink-2">{label}</span>
        <span className="font-mono text-[13px] font-semibold text-ink tabular-nums">
          {score === undefined ? <span className="font-sans text-[12px] font-normal text-ink-3">{muted ?? 'n/a'}</span> : Math.round(value)}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sunken" role="presentation">
        <div className="h-full rounded-full" style={{ width: `${score === undefined ? 0 : value}%`, background: color }} />
      </div>
    </div>
  )
}
