import { useNavigate } from 'react-router-dom'

export default function KpiCard({ label, value, to }) {
  const navigate = useNavigate()
  return (
    <button
      onClick={() => to && navigate(to)}
      className="card p-4 text-left hover:shadow-pop transition-shadow group"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide">{label}</span>
        <svg
          className="opacity-0 group-hover:opacity-100 transition-opacity"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#8992A3"
          strokeWidth="2"
        >
          <path d="M7 17L17 7M7 7h10v10" />
        </svg>
      </div>
      <div className="font-mono-ui font-semibold text-[28px] leading-none">{value}</div>
    </button>
  )
}
