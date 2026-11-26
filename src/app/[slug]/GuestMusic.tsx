'use client'

import { useEffect, useRef, useState } from 'react'

// Browsers refuse to start audio with sound until the visitor interacts
// with the page, so the song starts on the guest's first tap/key press —
// unless they've already paused it with the button.
export default function GuestMusic({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const userPaused = useRef(false)
  const btnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    // Phones only accept a finished tap (touchend/click) as permission to
    // play sound — a touch "pointerdown" is rejected — so listen for those,
    // and keep listening until playback actually starts.
    const events = ['click', 'touchend', 'keydown'] as const
    function stop() { events.forEach(ev => document.removeEventListener(ev, start, true)) }
    function start(e: Event) {
      // Taps on the music button itself are handled by toggle()
      if (btnRef.current?.contains(e.target as Node)) return
      const a = audioRef.current
      if (!a || userPaused.current) { stop(); return }
      if (!a.paused) { stop(); return }
      a.volume = 0.6
      a.play().then(() => { setPlaying(true); stop() }).catch(() => {})
    }
    events.forEach(ev => document.addEventListener(ev, start, true))
    return stop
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
      <audio ref={audioRef} src={src} loop playsInline preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button
        ref={btnRef}
        type="button"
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
