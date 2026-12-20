import { cn } from '../lib/cn'

/** The mark: a document outline crossed by a glowing horizontal scan line. */
export function LogoMark({ className, animated = false }: { className?: string; animated?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('shrink-0', className)} aria-hidden="true" fill="none">
      <path
        d="M9 4.5h10.5L25 10v16.5a1.5 1.5 0 0 1-1.5 1.5h-14A1.5 1.5 0 0 1 8 26.5v-20.5A1.5 1.5 0 0 1 9 4.5Z"
        stroke="currentColor"
        strokeOpacity="0.85"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M19.5 4.5V10H25" stroke="currentColor" strokeOpacity="0.85" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M11.5 13.5h7M11.5 21.5h9M11.5 24.5h6" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.4" strokeLinecap="round" />
      <g className={animated ? 'origin-center motion-safe:animate-[logo-scan_3.2s_var(--ease-in-out-strong)_infinite]' : undefined}>
        <rect x="3" y="16.6" width="26" height="1.8" rx="0.9" fill="var(--color-accent)" />
        <rect x="3" y="15.6" width="26" height="3.8" rx="1.9" fill="var(--color-accent)" opacity="0.22" />
      </g>
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-ink', className)}>
      <LogoMark className="size-7" />
      <span className="text-[15px] font-semibold tracking-[-0.01em]">
        ATS <span className="text-accent">X-Ray</span>
      </span>
    </span>
  )
}

export function GithubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  )
}
