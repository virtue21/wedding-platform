'use client'

import { useCallback, useEffect, useState } from 'react'
import { Expand, Download, Share2, ChevronLeft, ChevronRight, X, Loader2 } from 'lucide-react'
import type { GalleryPhoto } from '@/lib/supabase/database.types'

/** Photo book: one photo per page, swipe or tap the arrows to turn the page. */
export function GalleryGrid({ photos, coupleNames, allowSave }: { photos: GalleryPhoto[]; coupleNames: string; allowSave: boolean }) {
  const [idx, setIdx] = useState(0)
  const [flip, setFlip] = useState<'next' | 'prev' | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const [touchX, setTouchX] = useState<number | null>(null)
  const n = photos.length

  // Warm the cache for the neighbouring pages so turns never show a blank.
  useEffect(() => {
    for (const k of [idx - 1, idx + 1, idx + 2]) {
      const p = photos[k]
      if (p) { const im = new Image(); im.src = p.thumb_url ?? p.image_url }
    }
  }, [idx, photos])

  if (!n) {
    return <p className="text-center text-sm text-stone-400 py-10">Photos are coming soon.</p>
  }

  const go = (dir: 'next' | 'prev') => {
    if (flip) return
    if (dir === 'next' && idx >= n - 1) return
    if (dir === 'prev' && idx <= 0) return
    setFlip(dir)
  }
  const done = () => {
    setIdx(i => (flip === 'next' ? i + 1 : i - 1))
    setFlip(null)
  }

  const under = flip === 'next' ? idx + 1 : idx
  const turning = flip === 'next' ? idx : flip === 'prev' ? idx - 1 : null

  return (
    <>
      <style>{`
        /* Page turn on a tilted axis, lifting from the bottom-right corner
           first, with a slight skew at mid-turn so it reads as a fold. */
        @keyframes nemi-flip-next {
          0%   { transform: rotate3d(-0.35, 1, 0, 0deg) skewY(0deg) }
          35%  { transform: rotate3d(-0.35, 1, 0, -55deg) skewY(-6deg) }
          65%  { transform: rotate3d(-0.35, 1, 0, -125deg) skewY(-4deg) }
          100% { transform: rotate3d(-0.35, 1, 0, -180deg) skewY(0deg) }
        }
        @keyframes nemi-flip-prev {
          0%   { transform: rotate3d(-0.35, 1, 0, -180deg) skewY(0deg) }
          35%  { transform: rotate3d(-0.35, 1, 0, -125deg) skewY(-4deg) }
          65%  { transform: rotate3d(-0.35, 1, 0, -55deg) skewY(-6deg) }
          100% { transform: rotate3d(-0.35, 1, 0, 0deg) skewY(0deg) }
        }
        /* fold highlight sweeping across the turning page */
        @keyframes nemi-fold {
          0%   { opacity: 0; background-position: 120% 120% }
          40%  { opacity: 1 }
          100% { opacity: 0; background-position: -20% -20% }
        }
        @keyframes nemi-shade { 0% { opacity: 0 } 50% { opacity: .35 } 100% { opacity: 0 } }
      `}</style>
      <div
        className="relative mx-auto w-full max-w-md select-none"
        style={{ perspective: '1800px' }}
        onTouchStart={e => setTouchX(e.touches[0].clientX)}
        onTouchEnd={e => {
          if (touchX === null) return
          const dx = e.changedTouches[0].clientX - touchX
          if (dx < -40) go('next')
          else if (dx > 40) go('prev')
          setTouchX(null)
        }}
      >
        <div className="relative aspect-[4/5] w-full">
          {/* spine shadow */}
          <div className="pointer-events-none absolute inset-y-0 left-0 z-30 w-4 rounded-l-2xl bg-gradient-to-r from-black/20 to-transparent" />
          <Page photo={photos[under]} onOpen={() => !flip && setOpen(under)} />
          {flip && (
            <div className="pointer-events-none absolute inset-0 z-10 rounded-2xl bg-black" style={{ animation: 'nemi-shade 700ms ease-in-out' }} />
          )}
          {turning !== null && (
            <div
              className="absolute inset-0 z-20"
              style={{
                transformOrigin: 'left top',
                transformStyle: 'preserve-3d',
                animation: `${flip === 'next' ? 'nemi-flip-next' : 'nemi-flip-prev'} 800ms cubic-bezier(.45,.05,.25,1) forwards`,
              }}
              onAnimationEnd={done}
            >
              <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
                <Page photo={photos[turning]} />
                <div
                  className="pointer-events-none absolute inset-0 rounded-2xl"
                  style={{
                    backgroundImage: 'linear-gradient(135deg, transparent 35%, rgba(255,255,255,.55) 48%, rgba(0,0,0,.28) 56%, transparent 70%)',
                    backgroundSize: '250% 250%',
                    animation: 'nemi-fold 800ms ease-in-out forwards',
                  }}
                />
              </div>
              {/* back of the page */}
              <div
                className="absolute inset-0 rounded-2xl bg-[#f6f0e3] shadow-xl dark:bg-stone-800"
                style={{ transform: 'rotateY(180deg)', backfaceVisibility: 'hidden' }}
              />
            </div>
          )}
        </div>

        <button type="button" onClick={() => go('prev')} disabled={idx === 0}
          aria-label="Previous photo"
          className="absolute left-2 top-1/2 z-40 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 text-stone-700 shadow flex items-center justify-center disabled:opacity-0 transition-opacity">
          <ChevronLeft size={18} />
        </button>
        <button type="button" onClick={() => go('next')} disabled={idx === n - 1}
          aria-label="Next photo"
          className="absolute right-2 top-1/2 z-40 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 text-stone-700 shadow flex items-center justify-center disabled:opacity-0 transition-opacity">
          <ChevronRight size={18} />
        </button>

        <div className="mt-3 flex items-center justify-between text-xs text-stone-400">
          <span className="truncate pr-3">{photos[flip === 'next' ? idx + 1 : flip === 'prev' ? idx - 1 : idx]?.caption ?? ''}</span>
          <span className="shrink-0 tabular-nums">{(flip === 'next' ? idx + 2 : flip === 'prev' ? idx : idx + 1)} / {n}</span>
        </div>
      </div>
      {open !== null && (
        <GalleryViewer photos={photos} start={open} coupleNames={coupleNames} allowSave={allowSave} onClose={() => setOpen(null)} />
      )}
    </>
  )
}

function Page({ photo, onOpen }: { photo?: GalleryPhoto; onOpen?: () => void }) {
  if (!photo) return null
  return (
    <button
      type="button"
      onClick={onOpen}
      tabIndex={onOpen ? 0 : -1}
      aria-label={photo.caption ?? 'Open photo'}
      className="absolute inset-0 overflow-hidden rounded-2xl bg-[#f6f0e3] p-2 shadow-lg dark:bg-stone-800"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.thumb_url ?? photo.image_url} alt={photo.caption ?? ''} className="h-full w-full rounded-xl object-contain" draggable={false} />
      {onOpen && (
        <span className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-white/90 text-stone-700 flex items-center justify-center shadow-sm">
          <Expand size={14} />
        </span>
      )}
    </button>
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
      window.open(photo.image_url, '_blank')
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
