import { useEffect, useRef, useState } from 'react'
import { askCopilot } from '../services/copilot'

const SUGGESTIONS = ['Who is absent tomorrow?', 'Show timetable conflicts', 'Suggest substitutes for Class 9 Mathematics']

export default function Copilot() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const scrollRef = useRef(null)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages, open])

  async function send(text) {
    if (!text.trim() || sending) return
    setMessages((m) => [...m, { role: 'user', text }])
    setInput('')
    setSending(true)
    try {
      const res = await askCopilot(text)
      setMessages((m) => [...m, { role: 'assistant', text: res.reply, fallback: res.fallback }])
    } catch {
      setMessages((m) => [...m, { role: 'assistant', text: "I'm having trouble reaching the backend right now." }])
    } finally {
      setSending(false)
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-[#4C7CFF] to-[#7C5CFF] shadow-pop flex items-center justify-center hover:scale-105 transition-transform"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8">
          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
          <path d="M8 10h8M8 14h5" />
        </svg>
      </button>
    )
  }

  return (
    <div className="fixed bottom-6 right-6 z-40 w-[380px] h-[520px] card shadow-pop flex flex-col overflow-hidden">
      <div className="px-4 py-3.5 border-b border-line flex items-center justify-between bg-gradient-to-br from-[#101A33] to-[#1B2A4D]">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#4C7CFF] to-[#7C5CFF] flex items-center justify-center">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
            </svg>
          </div>
          <span className="text-white text-[13px] font-semibold font-display">Admin Copilot</span>
        </div>
        <button onClick={() => setOpen(false)} className="text-[#93A6D6] hover:text-white">✕</button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {messages.length === 0 ? (
          <>
            <p className="text-[12.5px] text-inkfaint mb-1">
              Ask about absences, conflicts, or substitutes — grounded in today&rsquo;s live backend data.
            </p>
            <div className="flex flex-col gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="text-left text-[12.5px] px-3 py-2 rounded-lg border border-line hover:bg-bg">
                  {s}
                </button>
              ))}
            </div>
          </>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-[13px] leading-snug whitespace-pre-line ${
                  m.role === 'user' ? 'bg-primary text-white rounded-br-sm' : 'bg-bg text-ink rounded-bl-sm'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))
        )}
        {sending && (
          <div className="flex justify-start">
            <div className="bg-bg text-ink rounded-2xl rounded-bl-sm px-3.5 py-2.5 flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-inkfaint pulse-dot" />
              <span className="w-1.5 h-1.5 rounded-full bg-inkfaint pulse-dot" style={{ animationDelay: '.2s' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-inkfaint pulse-dot" style={{ animationDelay: '.4s' }} />
            </div>
          </div>
        )}
      </div>

      <form
        className="p-3 border-t border-line flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask SmartAdmin AI…"
          className="flex-1 border border-line rounded-lg px-3 py-2 text-[13px] focus-visible:ring-2 focus-visible:ring-primary"
          autoComplete="off"
        />
        <button type="submit" className="btn-primary !px-3" disabled={sending}>→</button>
      </form>
    </div>
  )
}
