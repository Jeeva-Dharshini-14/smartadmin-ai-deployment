import { NavLink } from 'react-router-dom'
import { initials } from '../utils/format'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'M3 13h8V3H3v10zm10 8h8V3h-8v18zM3 21h8v-6H3v6z' },
  { to: '/documents', label: 'Documents', icon: 'M7 3h7l5 5v13H7V3z M14 3v5h5 M9 13h6 M9 17h6' },
  { to: '/review', label: 'Review Queue', icon: 'M9 11l3 3L22 4 M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11', badgeKey: 'documents_to_review' },
  { to: '/conflicts', label: 'Conflicts', icon: 'M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z M12 9v4M12 17h.01', badgeKey: 'active_conflicts' },
  { to: '/timetable', label: 'Timetable', icon: null },
  { to: '/teachers', label: 'Teachers', icon: 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2 M9 11a4 4 0 100-8 4 4 0 000 8z M23 21v-2a4 4 0 00-3-3.87 M16 3.13a4 4 0 010 7.75' },
  { to: '/recommendations', label: 'Recommendations', icon: 'M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z' },
  { to: '/activity', label: 'Activity', icon: 'M12 8v4l3 3' },
  { to: '/settings', label: 'Settings', icon: null },
]

export default function Sidebar({ summary, user }) {
  return (
    <aside className="w-[236px] shrink-0 bg-navbg flex flex-col py-5 px-3 sticky top-0 h-screen">
      <div className="flex items-center gap-2.5 px-2 mb-7">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#4C7CFF] to-[#7C5CFF] flex items-center justify-center shrink-0">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
            <path d="M12 2L3 7V17L12 22L21 17V7L12 2Z" stroke="white" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M12 2V22M3 7L12 12M21 7L12 12" stroke="white" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="leading-tight">
          <div className="font-display text-white text-[14.5px] font-semibold">
            SmartAdmin <span className="text-[#7C9CFF]">AI</span>
          </div>
          <div className="text-[10.5px] text-navink font-mono-ui">Greenwood Public School</div>
        </div>
      </div>

      <nav className="flex flex-col gap-1 flex-1">
        {NAV_ITEMS.map((item) => {
          const badgeVal = item.badgeKey ? summary?.[item.badgeKey] : null
          return (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>
              {item.icon ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                  {item.icon.split(' M').map((p, i) => (
                    <path key={i} d={i === 0 ? p : 'M' + p} />
                  ))}
                </svg>
              ) : (
                <span className="w-[17px] h-[17px] inline-block" />
              )}
              {item.label}
              {!!badgeVal && <span className="ml-auto badge bg-criticalsoft text-critical">{badgeVal}</span>}
            </NavLink>
          )
        })}
      </nav>

      <div className="mt-4 px-2">
        <div className="rounded-xl bg-[#131C33] border border-navline p-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10.5px] font-semibold text-navink uppercase tracking-wide">Admin Health</span>
            <span className="font-mono-ui text-[11px] text-[#4ADE80] font-semibold">
              {summary?.health_score?.score ?? '—'}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[#1D2740] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#4C7CFF] to-[#4ADE80] rounded-full transition-all"
              style={{ width: `${summary?.health_score?.score ?? 0}%` }}
            />
          </div>
        </div>
        <div className="flex items-center gap-2.5 mt-3.5 px-1">
          <div className="w-8 h-8 rounded-full bg-[#2A3556] flex items-center justify-center text-white text-[12px] font-semibold font-display">
            {initials(user?.name || user?.email || 'Admin')}
          </div>
          <div className="leading-tight">
            <div className="text-white text-[12.5px] font-medium">{user?.name || user?.email}</div>
            <div className="text-navink text-[10.5px]">Administrator</div>
          </div>
        </div>
      </div>
    </aside>
  )
}
