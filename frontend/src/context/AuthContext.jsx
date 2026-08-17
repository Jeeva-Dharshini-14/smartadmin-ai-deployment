import { createContext, useContext, useEffect, useState } from 'react'
import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from 'firebase/auth'
import { auth, isFirebaseConfigured } from '../firebase/config'

const AuthContext = createContext(null)

const DEV_SESSION_KEY = 'smartadmin_dev_session'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (isFirebaseConfigured) {
      const unsub = onAuthStateChanged(auth, (fbUser) => {
        setUser(fbUser ? { uid: fbUser.uid, email: fbUser.email, name: fbUser.displayName || fbUser.email } : null)
        setLoading(false)
      })
      return unsub
    }
    // Dev mode: no Firebase project configured. Session persists in
    // localStorage so refreshes don't kick the admin back to /login.
    const saved = localStorage.getItem(DEV_SESSION_KEY)
    if (saved) setUser(JSON.parse(saved))
    setLoading(false)
  }, [])

  async function login(email, password) {
    if (isFirebaseConfigured) {
      const cred = await signInWithEmailAndPassword(auth, email, password)
      return cred.user
    }
    // Dev-mode login: any non-empty email/password is accepted so the
    // hackathon demo isn't blocked on Firebase project setup. Swap in
    // real Firebase Authentication by setting the VITE_FIREBASE_* env vars.
    if (!email || !password) throw new Error('Email and password are required')
    const devUser = { uid: 'dev-admin', email, name: 'Anitha Rao' }
    localStorage.setItem(DEV_SESSION_KEY, JSON.stringify(devUser))
    setUser(devUser)
    return devUser
  }

  async function logout() {
    if (isFirebaseConfigured) {
      await firebaseSignOut(auth)
    } else {
      localStorage.removeItem(DEV_SESSION_KEY)
      setUser(null)
    }
  }

  async function getToken() {
    if (isFirebaseConfigured && auth.currentUser) {
      return auth.currentUser.getIdToken()
    }
    return 'dev-token'
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, getToken, isFirebaseConfigured }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
