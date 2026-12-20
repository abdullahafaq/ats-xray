import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '../lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: ReactNode
  iconRight?: ReactNode
}

const VARIANT: Record<Variant, string> = {
  primary:
    'bg-accent text-accent-ink font-semibold shadow-[var(--glow)] hover:brightness-110 disabled:opacity-50 disabled:shadow-none',
  secondary:
    'bg-raised text-ink border border-line-strong hover:border-[color-mix(in_oklab,var(--color-accent)_45%,transparent)] hover:bg-[color-mix(in_oklab,var(--color-raised)_80%,var(--color-accent)_6%)] disabled:opacity-50',
  ghost: 'text-ink-2 hover:text-ink hover:bg-raised disabled:opacity-50',
  danger: 'bg-[color-mix(in_oklab,var(--color-critical)_14%,transparent)] text-critical border border-[color-mix(in_oklab,var(--color-critical)_35%,transparent)] hover:bg-[color-mix(in_oklab,var(--color-critical)_22%,transparent)]',
}

const SIZE: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-[10px]',
  lg: 'h-12 px-5 text-[15px] gap-2.5 rounded-xl',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, iconRight, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'press inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium select-none disabled:cursor-not-allowed',
        VARIANT[variant],
        SIZE[size],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
      {iconRight}
    </button>
  )
})

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  size?: 'sm' | 'md'
}

export function IconButton({ label, size = 'md', className, children, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'press inline-flex shrink-0 items-center justify-center rounded-[10px] text-ink-2 hover:bg-raised hover:text-ink',
        size === 'sm' ? 'size-8' : 'size-10',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
