import { confidenceTone } from '../utils/format'

/**
 * Radial confidence gauge, reused across Review Queue, Conflicts, and
 * Recommendations — the visual signature that ties "AI transparency"
 * together across the whole app.
 */
export default function ConfidenceGauge({ value /* 0-1 */, size = 44, stroke = 5 }) {
  const pct = Math.round(value * 100)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const off = c - (pct / 100) * c
  const color = confidenceTone(value).stroke

  return (
    <svg className="gauge" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="#EEF0F4" strokeWidth={stroke} fill="none" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={off}
      />
    </svg>
  )
}
