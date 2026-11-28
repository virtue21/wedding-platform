'use client'

import { useEffect, useState } from 'react'

// One-off balloons + confetti burst when the guest page opens.
// Pure CSS, pointer-events off, skipped for reduced-motion users.
const COLORS = ['#f43f5e', '#fb7185', '#fda4af', '#f59e0b', '#fde68a', '#a78bfa', '#60a5fa', '#34d399']

type Piece = { left: number; delay: number; dur: number; color: string; size: number; rot: number; drift: number }

let celebrated = false

function rand(a: number, b: number) { return a + Math.random() * (b - a) }

export default function Celebration() {
  const [pieces, setPieces] = useState<{ confetti: Piece[]; balloons: Piece[] } | null>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Plays on every fresh page load, but not again when a guest comes
    // back from the registry within the same visit (module state survives
    // in-app navigation, resets on reload).
    if (celebrated) return
    celebrated = true
    const mk = (n: number, big: boolean): Piece[] => Array.from({ length: n }, () => ({
      left: rand(2, 95),
      delay: rand(0, big ? 1.2 : 0.8),
      dur: big ? rand(5, 7.5) : rand(2.8, 4.5),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      size: big ? rand(34, 52) : rand(6, 11),
      rot: rand(0, 360),
      drift: rand(-60, 60),
    }))
    setPieces({ confetti: mk(70, false), balloons: mk(10, true) })
    const t = setTimeout(() => setPieces(null), 9000)
    return () => clearTimeout(t)
  }, [])

  if (!pieces) return null

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none overflow-hidden"
      // contain + clip-path: iOS WebKit can let animated children of a fixed
      // layer stretch the page; this keeps every piece inside the screen.
      style={{ contain: 'strict', clipPath: 'inset(0)', height: '100dvh' }}
      aria-hidden
    >
      {pieces.confetti.map((p, i) => (
        <span
          key={`c${i}`}
          className="nemi-confetti"
          style={{
            left: `${p.left}%`, width: p.size, height: p.size * 0.45, background: p.color,
            animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`,
            ['--rot' as string]: `${p.rot}deg`, ['--drift' as string]: `${p.drift}px`,
          }}
        />
      ))}
      {pieces.balloons.map((p, i) => (
        <span
          key={`b${i}`}
          className="nemi-balloon"
          style={{
            left: `${p.left}%`, width: p.size, height: p.size * 1.2,
            animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`,
            ['--drift' as string]: `${p.drift}px`,
          }}
        >
          <span className="nemi-balloon-body" style={{ background: p.color }} />
          <span className="nemi-balloon-string" />
        </span>
      ))}
      <style>{`
        .nemi-confetti { position:absolute; top:-20px; border-radius:2px; opacity:0;
          animation-name: nemiFall; animation-timing-function: cubic-bezier(.3,.6,.6,1); animation-fill-mode: forwards; }
        @keyframes nemiFall {
          0% { opacity:1; transform: translate(0,0) rotate(var(--rot)); }
          85% { opacity:1; }
          100% { opacity:0; transform: translate(var(--drift), 105dvh) rotate(calc(var(--rot) + 720deg)); }
        }
        .nemi-balloon { position:absolute; bottom:-90px; opacity:0;
          animation-name: nemiRise; animation-timing-function: ease-in; animation-fill-mode: forwards; }
        .nemi-balloon-body { position:absolute; inset:0; border-radius:50% 50% 48% 48% / 55% 55% 45% 45%;
          box-shadow: inset -6px -8px 0 rgba(0,0,0,.08), inset 6px 6px 10px rgba(255,255,255,.35); }
        .nemi-balloon-string { position:absolute; top:100%; left:50%; width:1px; height:40px; background:rgba(120,113,108,.5); }
        @keyframes nemiRise {
          0% { opacity:.95; transform: translate(0,0) rotate(-4deg); }
          50% { transform: translate(calc(var(--drift) * .5), -60dvh) rotate(4deg); }
          90% { opacity:.95; }
          100% { opacity:0; transform: translate(var(--drift), -125dvh) rotate(-3deg); }
        }
      `}</style>
    </div>
  )
}
