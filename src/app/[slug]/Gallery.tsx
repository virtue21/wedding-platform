'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Expand, Download, Share2, ChevronLeft, ChevronRight, X, Loader2 } from 'lucide-react'
import type { GalleryPhoto } from '@/lib/supabase/database.types'

type Pt = { x: number; y: number }

// Clip a polygon to the half-plane where (X - m)·n <= 0 (keep = 'in') or > 0 ('out').
function clipHalf(poly: Pt[], m: Pt, n: Pt, keep: 'in' | 'out'): Pt[] {
  const side = (q: Pt) => ((q.x - m.x) * n.x + (q.y - m.y) * n.y) * (keep === 'in' ? -1 : 1)
  const out: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    const sa = side(a), sb = side(b)
    if (sa >= 0) out.push(a)
    if ((sa >= 0) !== (sb >= 0)) {
      const t = sa / (sa - sb)
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  return out
}
const poly = (pts: Pt[]) => pts.length ? `polygon(${pts.map(p => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(',')})` : 'polygon(0 0)'
const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2 // soft in, soft out

/**
 * Photo book. The top-right corner of the page curls down and across to the
 * left, following the finger, with the turned-back part shaded so the fold
 * reads as a rounded bend rather than a hard edge.
 */
export function GalleryGrid({ photos, coupleNames, allowSave }: { photos: GalleryPhoto[]; coupleNames: string; allowSave: boolean }) {
  const [idx, setIdx] = useState(0)
  const [turn, setTurn] = useState<{ dir: 'next' | 'prev'; t: number } | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const boxRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; dir: 'next' | 'prev'; moved: boolean } | null>(null)
  const anim = useRef<number | null>(null)
  const n = photos.length

  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [n])

  useEffect(() => {
    for (const k of [idx - 1, idx + 1, idx + 2]) {
      const p = photos[k]
      if (p) { const im = new Image(); im.src = p.thumb_url ?? p.image_url }
    }
  }, [idx, photos])

  useEffect(() => () => { if (anim.current) cancelAnimationFrame(anim.current) }, [])

  if (!n) return <p className="text-center text-sm text-stone-400 py-10">Photos are coming soon.</p>

  // t: 0 = page flat on the right, 1 = fully turned over to the left.
  function animateTo(dir: 'next' | 'prev', from: number, to: number) {
    if (anim.current) cancelAnimationFrame(anim.current)
    const dur = 250 + 650 * Math.abs(to - from)
    const start = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / dur)
      const t = from + (to - from) * ease(k)
      if (k < 1) { setTurn({ dir, t }); anim.current = requestAnimationFrame(step); return }
      anim.current = null
      setTurn(null)
      if (dir === 'next' && to === 1) setIdx(i => i + 1)
      if (dir === 'prev' && to === 0) setIdx(i => i - 1)
    }
    if (dir === 'prev' && to === 0 && from === 1) setTurn({ dir, t: 1 })
    anim.current = requestAnimationFrame(step)
  }
  const go = (dir: 'next' | 'prev') => {
    if (turn || anim.current) return
    if (dir === 'next' && idx < n - 1) animateTo('next', 0, 1)
    if (dir === 'prev' && idx > 0) animateTo('prev', 1, 0)
  }

  const { w: W, h: H } = size
  // Geometry of the curl for progress t.
  let front: string | null = null, flap: string | null = null, flapTf = '', flapBg = '', frontShade = ''
  let turningPhoto: GalleryPhoto | undefined, underPhoto: GalleryPhoto | undefined = photos[idx]
  if (turn && W && H) {
    const t = Math.min(0.999, Math.max(0.001, turn.t))
    turningPhoto = turn.dir === 'next' ? photos[idx] : photos[idx - 1]
    underPhoto = turn.dir === 'next' ? photos[idx + 1] : photos[idx]
    const O = { x: W, y: 0 }
    // The corner travels left and dips down in a soft arc.
    const P = { x: W - 2 * W * t, y: H * 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.05)) }
    const M = { x: (O.x + P.x) / 2, y: (O.y + P.y) / 2 }
    const len = Math.hypot(O.x - P.x, O.y - P.y) || 1
    const nv = { x: (O.x - P.x) / len, y: (O.y - P.y) / len }
    const rect = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }]
    front = poly(clipHalf(rect, M, nv, 'in'))
    flap = poly(clipHalf(rect, M, nv, 'out'))
    const md = 2 * (M.x * nv.x + M.y * nv.y)
    flapTf = `matrix(${1 - 2 * nv.x * nv.x},${-2 * nv.x * nv.y},${-2 * nv.x * nv.y},${1 - 2 * nv.y * nv.y},${md * nv.x},${md * nv.y})`
    // Gradient positions along the normal, in px from the gradient start.
    const ang = (Math.atan2(nv.x, -nv.y) * 180) / Math.PI
    const L = Math.abs(W * nv.x) + Math.abs(H * nv.y)
    const s0 = (M.x - W / 2) * nv.x + (M.y - H / 2) * nv.y + L / 2
    flapBg = `linear-gradient(${ang}deg, transparent ${s0 - 2}px, rgba(90,70,50,.45) ${s0}px, rgba(255,255,255,.55) ${s0 + 18}px, rgba(255,255,255,.15) ${s0 + 55}px, rgba(120,100,80,.18) ${s0 + 140}px, rgba(120,100,80,.08) 100%)`
    frontShade = `linear-gradient(${ang}deg, transparent ${s0 - 70}px, rgba(0,0,0,.18) ${s0 - 4}px, transparent ${s0}px)`
  }

  return (
    <>
      <div className="relative mx-auto w-full max-w-md select-none">
        <div
          ref={boxRef}
          className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl"
          style={{ touchAction: 'pan-y' }}
          onPointerDown={e => {
            if (anim.current) return
            const r = e.currentTarget.getBoundingClientRect()
            const right = e.clientX - r.left > r.width / 2
            const dir = right ? 'next' : 'prev'
            drag.current = { x: e.clientX, y: e.clientY, dir, moved: false }
          }}
          onPointerMove={e => {
            const d = drag.current
            if (!d || !W) return
            const dx = e.clientX - d.x
            if (!d.moved && Math.abs(dx) < 8) return
            if (!d.moved) {
              if (d.dir === 'next' && (dx > 0 || idx >= n - 1)) { drag.current = null; return }
              if (d.dir === 'prev' && (dx < 0 || idx <= 0)) { drag.current = null; return }
              d.moved = true
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            const t = d.dir === 'next' ? -dx / (1.4 * W) : 1 - dx / (1.4 * W)
            setTurn({ dir: d.dir, t: Math.min(1, Math.max(0, t)) })
          }}
          onPointerUp={() => {
            const d = drag.current
            drag.current = null
            if (!d) return
            if (!d.moved) {
              // A tap: open the full-screen viewer.
              setOpen(idx)
              return
            }
            const t = turn?.t ?? 0
            if (d.dir === 'next') animateTo('next', t, t > 0.3 ? 1 : 0)
            else animateTo('prev', t, t < 0.7 ? 0 : 1)
          }}
          onPointerCancel={() => {
            const d = drag.current
            drag.current = null
            if (d?.moved && turn) animateTo(d.dir, turn.t, d.dir === 'next' ? 0 : 1)
          }}
        >
          <div className="pointer-events-none absolute inset-y-0 left-0 z-30 w-4 rounded-l-2xl bg-gradient-to-r from-black/20 to-transparent" />
          <Page photo={underPhoto} expand={!turn} />
          {turn && front && (
            <>
              <div className="absolute inset-0 z-10" style={{ clipPath: front }}>
                <Page photo={turningPhoto} />
                <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: frontShade }} />
              </div>
              <div className="pointer-events-none absolute inset-0 z-20" style={{ filter: 'drop-shadow(-4px 6px 10px rgba(0,0,0,.28))' }}>
                <div
                  className="absolute left-0 top-0 rounded-2xl bg-[#efe6d3] dark:bg-stone-700"
                  style={{ width: W, height: H, clipPath: flap ?? undefined, transform: flapTf, transformOrigin: '0 0', backgroundImage: flapBg }}
                />
              </div>
            </>
          )}
        </div>

        <button type="button" onClick={() => go('prev')} disabled={idx === 0}
          aria-label="Previous photo"
          className="absolute left-2 top-[45%] z-40 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 text-stone-700 shadow flex items-center justify-center disabled:opacity-0 transition-opacity">
          <ChevronLeft size={18} />
        </button>
        <button type="button" onClick={() => go('next')} disabled={idx === n - 1}
          aria-label="Next photo"
          className="absolute right-2 top-[45%] z-40 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 text-stone-700 shadow flex items-center justify-center disabled:opacity-0 transition-opacity">
          <ChevronRight size={18} />
        </button>

        <div className="mt-3 flex items-center justify-between text-xs text-stone-400">
          <span className="truncate pr-3">{photos[idx]?.caption ?? ''}</span>
          <span className="shrink-0 tabular-nums">{idx + 1} / {n}</span>
        </div>
      </div>
      {open !== null && (
        <GalleryViewer photos={photos} start={open} coupleNames={coupleNames} allowSave={allowSave} onClose={() => setOpen(null)} />
      )}
    </>
  )
}

function Page({ photo, expand }: { photo?: GalleryPhoto; expand?: boolean }) {
  if (!photo) return null
  return (
    <div className="absolute inset-0 overflow-hidden rounded-2xl bg-[#f6f0e3] p-2 shadow-lg dark:bg-stone-800">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.thumb_url ?? photo.image_url} alt={photo.caption ?? ''} className="h-full w-full rounded-xl object-contain" draggable={false} />
      {expand && (
        <span className="pointer-events-none absolute bottom-3 right-3 w-8 h-8 rounded-full bg-white/90 text-stone-700 flex items-center justify-center shadow-sm">
          <Expand size={14} />
        </span>
      )}
    </div>
  )
}

function fileName(p: GalleryPhoto, i: number, names: string) {
  const ext = (p.image_url.split('?')[0].split('.').pop() ?? 'jpg').toLowerCase()
  const base = names.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'wedding'
  return `${base}-${i + 1}.${ext}`
}

export function GalleryViewer({ photos, start, coupleNames, allowSave = true, onClose }: {
  photos: GalleryPhoto[]; start: number; coupleNames: string; allowSave?: boolean; onClose: () => void
}) {
  const [i, setI] = useState(start)
  const [busy, setBusy] = useState<'share' | 'download' | null>(null)
  const [touchX, setTouchX] = useState<number | null>(null)
  const photo = photos[i]
  const prev = useCallback(() => setI(n => (n - 1 + photos.length) % photos.length), [photos.length])
  const next = useCallback(() => setI(n => (n + 1) % photos.length), [photos.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') prev()
      if (e.key === 'ArrowRight') next()
    }
    document.addEventListener('keydown', onKey)
    const o = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = o }
  }, [onClose, prev, next])

  async function getFile() {
    const res = await fetch(photo.image_url)
    const blob = await res.blob()
    return new File([blob], fileName(photo, i, coupleNames), { type: blob.type || 'image/jpeg' })
  }

  async function download() {
    setBusy('download')
    try {
      const file = await getFile()
      const url = URL.createObjectURL(file)
      const a = document.createElement('a')
      a.href = url
      a.download = file.name
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    } catch {
      if (photo.image_url.startsWith('https://')) window.open(photo.image_url, '_blank', 'noopener')
    } finally { setBusy(null) }
  }

  async function share() {
    setBusy('share')
    try {
      const file = await getFile()
      const text = photo.caption ? `${photo.caption} — ${coupleNames}` : coupleNames
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text })
      } else if (navigator.share) {
        await navigator.share({ url: photo.image_url, text })
      } else {
        await navigator.clipboard.writeText(photo.image_url)
        alert('Photo link copied')
      }
    } catch { /* cancelled */ } finally { setBusy(null) }
  }

  const btn = 'flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-sm font-medium disabled:opacity-50'

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] bg-black/95 flex flex-col"
      onTouchStart={e => setTouchX(e.touches[0].clientX)}
      onTouchEnd={e => {
        if (touchX === null) return
        const dx = e.changedTouches[0].clientX - touchX
        if (Math.abs(dx) > 50) { if (dx > 0) prev(); else next() }
        setTouchX(null)
      }}
    >
      <div className="flex items-center justify-between px-4 text-white/70 text-sm" style={{ paddingTop: 'calc(14px + env(safe-area-inset-top))' }}>
        <span>{i + 1} / {photos.length}</span>
        <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center">
          <X size={20} />
        </button>
      </div>

      <div className="relative flex-1 min-h-0 flex items-center justify-center p-3" onClick={onClose}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={photo.id} src={photo.image_url} alt={photo.caption ?? ''} onClick={e => e.stopPropagation()}
          className="max-w-full max-h-full object-contain rounded-lg" />
        {photos.length > 1 && (
          <>
            <button type="button" onClick={e => { e.stopPropagation(); prev() }} aria-label="Previous photo"
              className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center"><ChevronLeft size={22} /></button>
            <button type="button" onClick={e => { e.stopPropagation(); next() }} aria-label="Next photo"
              className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center"><ChevronRight size={22} /></button>
          </>
        )}
      </div>

      <div className="px-4 pt-2 text-center" style={{ paddingBottom: 'calc(18px + env(safe-area-inset-bottom))' }}>
        {photo.caption && <p className="text-white/85 text-sm mb-3">{photo.caption}</p>}
        {allowSave && <div className="flex justify-center gap-3">
          <button type="button" onClick={download} disabled={!!busy} className={btn}>
            {busy === 'download' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Download
          </button>
          <button type="button" onClick={share} disabled={!!busy} className={btn}>
            {busy === 'share' ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />} Share
          </button>
        </div>}
      </div>
    </div>
  )
}
