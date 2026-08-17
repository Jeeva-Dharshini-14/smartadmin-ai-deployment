import { createContext, useCallback, useContext, useState } from 'react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const push = useCallback((message, tone = 'default') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed top-[18px] right-[18px] z-[100] flex flex-col gap-2.5">
        {toasts.map((t) => {
          const dot = t.tone === 'success' ? '#4ADE80' : t.tone === 'error' ? '#F87171' : '#4C7CFF'
          return (
            <div
              key={t.id}
              className="bg-ink text-white px-4 py-3 rounded-[10px] text-[13px] font-medium shadow-pop flex items-center gap-2.5 min-w-[260px] fade-in"
            >
              <span style={{ width: 7, height: 7, borderRadius: 99, background: dot, flexShrink: 0 }} />
              <span>{t.message}</span>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
