'use client'

import { useEffect, useRef, useState } from 'react'

// Browsers refuse to start audio with sound until the visitor interacts
// with the page, so the song starts on the guest's first tap/key press —
// unless they've already paused it with the button.
export default function GuestMusic({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const userPaused = useRef(false)

  useEffect(() => {
    function start() {
      const a = audioRef.current
      if (!a || userPaused.current || !a.paused) return
      a.volume = 0.6
      a.play().then(() => setPlaying(true)).catch(() => {})
    }
    document.addEventListener('pointerdown', start, { once: true })
    document.addEventListener('keydown', start, { once: true })
    return () => {
      document.removeEventListener('pointerdown', start)
      document.removeEventListener('keydown', start)
    }
  }, [])

  function toggle(e: React.MouseEvent) {
    e.stopPropagation()
    const a = audioRef.current
    if (!a) return
    if (a.paused) {
      userPaused.current = false
      a.play().then(() => setPlaying(true)).catch(() => {})
    } else {
      userPaused.current = true
      a.pause()
      setPlaying(false)
    }
  }

  return (
    <>
      <audio ref={audioRef} src={src} loop preload="none" />
      <button
        type="button"
        onPointerDown={e => e.stopPropagation()}
        onClick={toggle}
        aria-label={playing ? 'Pause music' : 'Play music'}
        className="fixed right-4 z-30 w-11 h-11 rounded-full bg-white/95 border border-rose-100 shadow-lg flex items-center justify-center text-rose-500"
        style={{ bottom: 'calc(96px + env(safe-area-inset-bottom))' }}
      >
        {playing ? (
          <span className="flex items-end gap-[3px] h-4" aria-hidden>
            {[0, 1, 2].map(i => (
              <span key={i} className="w-[3px] bg-rose-500 rounded-full nemi-eq" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </span>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M9 18V5l12-2v13" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        )}
      </button>
      <style>{`
        .nemi-eq { height: 40%; animation: nemiEq 0.9s ease-in-out infinite; }
        @keyframes nemiEq { 0%,100% { height: 30% } 50% { height: 100% } }
      `}</style>
    </>
  )
}
