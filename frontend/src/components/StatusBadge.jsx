import { statusBadgeClass, statusLabel } from '../utils/format'

export function StatusBadge({ status }) {
  return <span className={`badge ${statusBadgeClass(status)}`}>{statusLabel(status)}</span>
}

export function EmptyState({ title, sub }) {
  return (
    <div className="card p-8 flex flex-col items-center justify-center text-center">
      <div className="w-11 h-11 rounded-full bg-successsoft flex items-center justify-center mb-3">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0C9B62" strokeWidth="2">
          <path d="M20 6L9 17l-5-5" />
        </svg>
      </div>
      <p className="font-medium text-[14px]">{title}</p>
      {sub && <p className="text-[12.5px] text-inkfaint mt-1">{sub}</p>}
    </div>
  )
}

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="card p-10 flex items-center justify-center gap-3 text-inkfaint text-[13px]">
      <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      {label}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="card p-8 flex flex-col items-center justify-center text-center">
      <div className="w-11 h-11 rounded-full bg-criticalsoft flex items-center justify-center mb-3">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2">
          <path d="M12 9v4M12 17h.01" />
          <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        </svg>
      </div>
      <p className="font-medium text-[14px]">Something went wrong</p>
      <p className="text-[12.5px] text-inkfaint mt-1 mb-3">{message || 'Could not reach the backend.'}</p>
      {onRetry && (
        <button className="btn-ghost" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}
