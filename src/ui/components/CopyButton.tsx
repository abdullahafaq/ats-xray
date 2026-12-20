import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyText } from '../lib/download'
import { Button, type ButtonProps } from './Button'

/** Copies text and confirms inline, so no toast system is needed. */
export function CopyButton({ text, label = 'Copy', copiedLabel = 'Copied', ...rest }: Omit<ButtonProps, 'onClick'> & { text: string; label?: string; copiedLabel?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const t = window.setTimeout(() => setState('idle'), 1800)
    return () => window.clearTimeout(t)
  }, [state])
  return (
    <Button
      {...rest}
      icon={state === 'copied' ? <Check className="size-4 text-pass" /> : <Copy className="size-4" />}
      onClick={async () => setState((await copyText(text)) ? 'copied' : 'failed')}
      aria-live="polite"
    >
      {state === 'copied' ? copiedLabel : state === 'failed' ? 'Copy failed' : label}
    </Button>
  )
}
