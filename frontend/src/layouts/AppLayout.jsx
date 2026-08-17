import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Topbar from '../components/Topbar'
import Copilot from '../components/Copilot'
import UploadModal from '../components/UploadModal'
import { useAuth } from '../context/AuthContext'
import { useDashboardData } from '../hooks/useDashboardData'

export default function AppLayout() {
  const { user } = useAuth()
  const { data: summary, refresh } = useDashboardData()
  const [uploadOpen, setUploadOpen] = useState(false)
  const location = useLocation()

  return (
    <div className="flex min-h-screen">
      <Sidebar summary={summary} user={user} />
      <div className="flex-1 min-w-0">
        <Topbar
          pathname={location.pathname}
          onUploadClick={() => setUploadOpen(true)}
          alertCount={summary?.active_conflicts || 0}
        />
        <main className="p-7">
          <Outlet context={{ summary, refreshSummary: refresh }} />
        </main>
      </div>
      <Copilot />
      <UploadModal open={uploadOpen} onClose={() => setUploadOpen(false)} onUploaded={refresh} />
    </div>
  )
}
