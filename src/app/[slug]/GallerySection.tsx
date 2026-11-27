'use client'

import { useCallback, useEffect, useState } from 'react'
import { Download, Share2, ChevronLeft, ChevronRight, X, Loader2 } from 'lucide-react'
import type { GalleryPhoto } from '@/lib/supabase/database.types'

export default function GallerySection({ photos, coupleNames }: { photos: GalleryPhoto[]; coupleNames: string }) {
  const [open, setOpen] = useState<number | null>(null)
  if (!photos.length) return null

  return (
    <section className="max-w-lg mx-auto px-4 pb-6">
      <div className="text-center pt-2 pb-4">
        <p className="text-xs text-rose-300 tracking-widest uppercase mb-1">Gallery</p>
        <h2 className="font-serif text-2xl text-stone-800">Moments we love</h2>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {photos.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setOpen(i)}
            className={`relative overflow-hidden rounded-xl bg-stone-100 ${i % 5 === 0 ? 'col-span-2 aspect-[4/3]' : 'aspect-square'}`}
            aria-label={p.caption ?? `Photo ${i + 1}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.thumb_url ?? p.image_url} alt={p.caption ?? ''} loading="lazy" className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
      {open !== null && (
        <GalleryViewer photos={photos} start={open} coupleNames={coupleNames} onClose={() => setOpen(null)} />
      )}
    </section>
  )
}

function fileName(p: GalleryPhoto, i: number, names: string) {
  const ext = (p.image_url.split('?')[0].split('.').pop() ?? 'jpg').toLowerCase()
  const base = names.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'wedding'
  return `${base}-${i + 1}.${ext}`
}

function GalleryViewer({ photos, start, coupleNames, onClose }: {
  photos: GalleryPhoto[]; start: number; coupleNames: string; onClose: () => void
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
        <div className="flex justify-center gap-3">
          <button type="button" onClick={download} disabled={!!busy} className={btn}>
            {busy === 'download' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Download
          </button>
          <button type="button" onClick={share} disabled={!!busy} className={btn}>
            {busy === 'share' ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />} Share
          </button>
        </div>
      </div>
    </div>
  )
}
