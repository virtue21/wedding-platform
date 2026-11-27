'use client'

import { useCallback, useEffect, useState } from 'react'
import { Expand, Download, Share2, ChevronLeft, ChevronRight, X, Loader2 } from 'lucide-react'
import type { GalleryPhoto } from '@/lib/supabase/database.types'

/** Two-column masonry grid; photos keep their own shape. */
export function GalleryGrid({ photos, coupleNames, allowSave }: { photos: GalleryPhoto[]; coupleNames: string; allowSave: boolean }) {
  const [open, setOpen] = useState<number | null>(null)
  if (!photos.length) {
    return <p className="text-center text-sm text-stone-400 py-10">Photos are coming soon.</p>
  }
  return (
    <>
      <div className="columns-2 gap-3 [column-fill:_balance]">
        {photos.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setOpen(i)}
            className="relative mb-3 block w-full break-inside-avoid overflow-hidden rounded-2xl bg-stone-100"
            aria-label={p.caption ?? `Photo ${i + 1}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.thumb_url ?? p.image_url} alt={p.caption ?? ''} loading="lazy" className="block w-full h-auto" />
            <span className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-white/90 text-stone-700 flex items-center justify-center shadow-sm">
              <Expand size={14} />
            </span>
          </button>
        ))}
      </div>
      {open !== null && (
        <GalleryViewer photos={photos} start={open} coupleNames={coupleNames} allowSave={allowSave} onClose={() => setOpen(null)} />
      )}
    </>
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
