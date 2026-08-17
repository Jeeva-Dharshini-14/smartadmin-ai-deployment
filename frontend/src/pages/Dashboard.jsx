import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import KpiCard from '../components/KpiCard'
import ConflictCard from '../components/ConflictCard'
import { EmptyState, ErrorState, LoadingState } from '../components/StatusBadge'
import { getDashboardBriefing } from '../services/dashboard'
import { formatTimestamp } from '../utils/format'

function ActivityIcon({ action }) {
  const stroke = {
    document_uploaded: '#2954E3',
    ai_extraction_completed: '#7C5CFF',
    document_verified: '#0C9B62',
    conflict_detected: '#D97706',
    resolution_approved: '#0C9B62',
    timetable_updated: '#2954E3',
    document_rejected: '#DC2626',
  }[action] || '#586074'
  return (
    <div className="w-7 h-7 rounded-full bg-bg flex items-center justify-center shrink-0 mt-0.5">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2">
        <circle cx="12" cy="12" r="4" />
      </svg>
    </div>
  )
}

export default function Dashboard() {
  const { summary, refreshSummary } = useOutletContext()
  const [briefing, setBriefing] = useState(null)

  useEffect(() => {
    getDashboardBriefing().then(setBriefing).catch(() => {})
  }, [summary])

  if (!summary) return <LoadingState label="Loading dashboard…" />

  const openConflicts = summary.priority_alerts || []
  const absentTeachers = summary.absent_teachers || []

  return (
    <div>
      <div className="mb-6 card p-5 bg-gradient-to-br from-[#101A33] to-[#1B2A4D] border-none text-white flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold text-[#93A6D6] uppercase tracking-wide mb-1">AI Daily Briefing</p>
          <p className="font-display text-[18px] font-medium">
            {briefing?.text || 'Loading briefing…'}
          </p>
        </div>
        <div className="hidden md:flex items-center gap-3 shrink-0 pl-6">
          <div className="text-right">
            <div className="font-mono-ui font-semibold text-[22px] leading-none">{summary.health_score.score}</div>
            <div className="text-[10.5px] text-[#93A6D6] mt-0.5">{summary.health_score.label}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        <KpiCard label="Documents to Review" value={summary.documents_to_review} to="/review" />
        <KpiCard label="Active Conflicts" value={summary.active_conflicts} to="/conflicts" />
        <KpiCard label="Teachers Absent Today" value={summary.teachers_absent} to="/timetable" />
        <KpiCard label="Pending Approvals" value={summary.pending_approvals} to="/recommendations" />
      </div>

      <div className="grid grid-cols-5 gap-5 mb-6">
        <div className="col-span-3">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-semibold text-[14.5px]">Priority Alerts &amp; Recommended Actions</h2>
          </div>
          <div className="flex flex-col gap-3">
            {openConflicts.length === 0 ? (
              <EmptyState title="No active alerts" sub="All conflicts are resolved. Nice work." />
            ) : (
              openConflicts.map((c) => <ConflictCard key={c.id} conflict={c} onResolved={refreshSummary} />)
            )}
          </div>
        </div>

        <div className="col-span-2">
          <h2 className="font-display font-semibold text-[14.5px] mb-3">Today&rsquo;s Operational Overview</h2>
          <div className="card p-4 mb-4">
            <p className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide mb-2.5">Teachers Absent</p>
            {absentTeachers.length ? (
              absentTeachers.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-criticalsoft text-critical flex items-center justify-center text-[11px] font-semibold font-display">
                      {t.name.split(' ').map((n) => n[0]).join('')}
                    </div>
                    <div>
                      <p className="text-[13px] font-medium leading-none">{t.name}</p>
                      <p className="text-[11px] text-inkfaint mt-0.5">{t.subject}</p>
                    </div>
                  </div>
                  <span className="badge bg-criticalsoft text-critical">On Leave</span>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-inkfaint">No absences reported today.</p>
            )}
          </div>
          <div className="card p-4">
            <p className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide mb-2.5">Timetable Issues</p>
            {summary.timetable_issues.length === 0 ? (
              <p className="text-[13px] text-inkfaint">No timetable issues right now.</p>
            ) : (
              summary.timetable_issues.map((i) => (
                <div key={i.conflict_id} className="flex items-center justify-between py-2 border-b border-linesoft last:border-0">
                  <p className="text-[13px] font-medium">{i.title}</p>
                  <span className="badge bg-criticalsoft text-critical">{i.severity}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5">
        <div className="card p-4">
          <h3 className="font-display font-semibold text-[13.5px] mb-3">Recent Documents</h3>
          <table className="w-full data-table">
            <tbody>
              {summary.recent_documents.map((d) => (
                <tr key={d.id}>
                  <td>
                    <span className="text-ink font-medium">{d.file_name}</span>
                  </td>
                  <td className="text-inkfaint">{formatTimestamp(d.uploaded_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card p-4">
          <h3 className="font-display font-semibold text-[13.5px] mb-3">Recent Activity</h3>
          <div className="flex flex-col gap-3.5">
            {summary.recent_activity.map((a) => (
              <div key={a.id} className="flex gap-3 items-start">
                <ActivityIcon action={a.action} />
                <div>
                  <p className="text-[13px] leading-snug">{a.text}</p>
                  <p className="text-[11px] text-inkfaint font-mono-ui mt-0.5">{formatTimestamp(a.timestamp)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
