import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { user, login, isFirebaseConfigured } = useAuth()
  const [email, setEmail] = useState('admin@greenwood.edu')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  if (user) {
    const dest = location.state?.from?.pathname || '/dashboard'
    return <Navigate to={dest} replace />
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(email, password)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.message || 'Could not sign in. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-navbg flex items-center justify-center px-4">
      <div className="w-full max-w-[380px]">
        <div className="flex items-center gap-2.5 mb-8 justify-center">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#4C7CFF] to-[#7C5CFF] flex items-center justify-center">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L3 7V17L12 22L21 17V7L12 2Z" stroke="white" strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M12 2V22M3 7L12 12M21 7L12 12" stroke="white" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="font-display font-semibold text-white text-[17px]">
              SmartAdmin <span className="text-[#7C9CFF]">AI</span>
            </div>
            <div className="text-[11px] text-navink">From Documents to Decisions in Seconds.</div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-7 shadow-pop">
          <h1 className="font-display font-semibold text-[16px] mb-1">Sign in</h1>
          <p className="text-[12.5px] text-inkfaint mb-5">Greenwood Public School administrator access</p>

          {!isFirebaseConfigured && (
            <div className="mb-4 rounded-lg bg-aisoft border border-[#DCD2FF] px-3 py-2.5 text-[11.5px] text-ai">
              Dev mode — no Firebase project configured. Any email &amp; password signs in locally.
            </div>
          )}

          <div className="mb-3">
            <label className="text-[11.5px] font-medium text-inkfaint">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full mt-1 border border-line rounded-lg px-3 py-2.5 text-[13.5px] focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>
          <div className="mb-4">
            <label className="text-[11.5px] font-medium text-inkfaint">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full mt-1 border border-line rounded-lg px-3 py-2.5 text-[13.5px] focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>

          {error && <p className="text-[12px] text-critical mb-3">{error}</p>}

          <button type="submit" disabled={loading} className="btn-primary w-full !py-2.5">
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}
