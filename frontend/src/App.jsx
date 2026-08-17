import { useEffect, useRef } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import ProtectedRoute from './components/ProtectedRoute'
import AppLayout from './layouts/AppLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Documents from './pages/Documents'
import Review from './pages/Review'
import Conflicts from './pages/Conflicts'
import Timetable from './pages/Timetable'
import Teachers from './pages/Teachers'
import Recommendations from './pages/Recommendations'
import Activity from './pages/Activity'
import Settings from './pages/Settings'
import { attachAuthInterceptor } from './services/api'

function AuthBridge({ children }) {
  const { getToken } = useAuth()
  const attached = useRef(false)
  useEffect(() => {
    if (!attached.current) {
      attachAuthInterceptor(getToken)
      attached.current = true
    }
  }, [getToken])
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AuthBridge>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/documents" element={<Documents />} />
              <Route path="/review" element={<Review />} />
              <Route path="/conflicts" element={<Conflicts />} />
              <Route path="/timetable" element={<Timetable />} />
              <Route path="/teachers" element={<Teachers />} />
              <Route path="/recommendations" element={<Recommendations />} />
              <Route path="/activity" element={<Activity />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthBridge>
      </ToastProvider>
    </AuthProvider>
  )
}
