/** Minimal inline trend line for 0..100 values, oldest first. */
export function Sparkline({
  values,
  width = 160,
  height = 40,
  color = 'var(--color-accent)',
  label,
}: {
  values: number[]
  width?: number
  height?: number
  color?: string
  label: string
}) {
  if (values.length === 0) return null
  const pad = 3
  const step = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0
  const y = (v: number) => pad + (1 - Math.min(100, Math.max(0, v)) / 100) * (height - pad * 2)
  const pts = values.map((v, i) => [pad + i * step, y(v)] as const)
  const d = pts.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <line x1={pad} x2={width - pad} y1={y(50)} y2={y(50)} stroke="var(--color-line)" strokeDasharray="2 3" />
      {values.length > 1 && <path d={d} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />}
      {last && <circle cx={last[0]} cy={last[1]} r={3} fill={color} />}
    </svg>
  )
}
