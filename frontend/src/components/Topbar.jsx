const TITLES = {
  '/dashboard': ['Dashboard', 'Operational overview for today'],
  '/documents': ['Documents', 'Every document processed by SmartAdmin AI'],
  '/review': ['Review Queue', 'Verify AI-extracted information before it updates school records'],
  '/conflicts': ['Conflicts', 'Detected operational conflicts and recommended actions'],
  '/timetable': ['Timetable', 'Live class schedule with conflict highlighting'],
  '/recommendations': ['Recommendations', 'AI-ranked substitute and resolution suggestions'],
  '/activity': ['Activity Log', 'Full audit trail of administrative actions'],
  '/settings': ['Settings', 'School profile and notification preferences'],
}

export default function Topbar({ pathname, onUploadClick, alertCount = 0 }) {
  const [title, subtitle] = TITLES[pathname] || ['SmartAdmin AI', '']

  return (
    <header className="h-16 border-b border-line bg-surface/90 backdrop-blur sticky top-0 z-30 flex items-center justify-between px-7">
      <div>
        <h1 className="font-display font-semibold text-[16px]">{title}</h1>
        <p className="text-[11.5px] text-inkfaint">{subtitle}</p>
      </div>
      <div className="flex items-center gap-3">
        <button onClick={onUploadClick} className="btn-primary flex items-center gap-1.5">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2">
            <path d="M12 3v12M6 9l6-6 6 6M4 21h16" />
          </svg>
          Upload Document
        </button>
        <div className="w-px h-6 bg-line" />
        <button className="w-9 h-9 rounded-full border border-line flex items-center justify-center hover:bg-bg relative" title="Notifications">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#586074" strokeWidth="1.8">
            <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 01-3.46 0" />
          </svg>
          {alertCount > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-critical" />}
        </button>
      </div>
    </header>
  )
}
