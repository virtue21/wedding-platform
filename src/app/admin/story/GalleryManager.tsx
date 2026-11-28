'use client'

import { useRef, useState } from 'react'
import { ImagePlus, Trash2, ArrowLeft, ArrowRight, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { GalleryPhoto } from '@/lib/supabase/database.types'

const MAX_BYTES = 10 * 1024 * 1024 // originals above this are scaled down
const BIG_EDGE = 4000
const THUMB_EDGE = 800

async function resize(file: File, maxEdge: number, quality: number): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('Could not read photo'))), 'image/jpeg', quality))
}

export default function GalleryManager({ weddingId, initialPhotos }: { weddingId: string; initialPhotos: GalleryPhoto[] }) {
  const [photos, setPhotos] = useState<GalleryPhoto[]>(initialPhotos)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function upload(files: FileList) {
    const list = Array.from(files).filter(f => f.type.startsWith('image/'))
    if (!list.length) return
    setError(null)
    setProgress({ done: 0, total: list.length })
    const sb = createClient()
    let order = photos.reduce((m, p) => Math.max(m, p.sort_order), -1) + 1
    const failed: string[] = []

    for (const file of list) {
      try {
        const id = crypto.randomUUID()
        // Keep the original untouched unless it's huge (or a format browsers can't show)
        const keepOriginal = file.size <= MAX_BYTES && /image\/(jpeg|png|webp)/.test(file.type)
        const full: Blob = keepOriginal ? file : await resize(file, BIG_EDGE, 0.92)
        const ext = keepOriginal ? (file.type.split('/')[1] === 'jpeg' ? 'jpg' : file.type.split('/')[1]) : 'jpg'
        const thumb = await resize(file, THUMB_EDGE, 0.8)

        const fullPath = `${weddingId}/${id}.${ext}`
        const thumbPath = `${weddingId}/${id}-thumb.jpg`
        const up1 = await sb.storage.from('gallery').upload(fullPath, full, { contentType: keepOriginal ? file.type : 'image/jpeg' })
        if (up1.error) throw up1.error
        const up2 = await sb.storage.from('gallery').upload(thumbPath, thumb, { contentType: 'image/jpeg' })
        if (up2.error) throw up2.error

        const { data, error: insErr } = await sb.from('wedding_gallery').insert({
          wedding_id: weddingId,
          image_url: sb.storage.from('gallery').getPublicUrl(fullPath).data.publicUrl,
          thumb_url: sb.storage.from('gallery').getPublicUrl(thumbPath).data.publicUrl,
          sort_order: order++,
        }).select().single()
        if (insErr) throw insErr
        setPhotos(prev => [...prev, data as GalleryPhoto])
      } catch {
        failed.push(file.name)
      }
      setProgress(p => (p ? { ...p, done: p.done + 1 } : p))
    }
    setProgress(null)
    if (failed.length) setError(`Couldn't upload ${failed.length} photo${failed.length > 1 ? 's' : ''}: ${failed.join(', ')}`)
  }

  async function remove(photo: GalleryPhoto) {
    if (!confirm('Remove this photo from your gallery?')) return
    const sb = createClient()
    const { error: delErr } = await sb.from('wedding_gallery').delete().eq('id', photo.id)
    if (delErr) { setError(delErr.message); return }
    const paths = [photo.image_url, photo.thumb_url]
      .filter(Boolean)
      .map(u => decodeURIComponent(new URL(u!).pathname.split('/gallery/')[1] ?? ''))
      .filter(Boolean)
    if (paths.length) await sb.storage.from('gallery').remove(paths)
    setPhotos(prev => prev.filter(p => p.id !== photo.id))
  }

  async function move(idx: number, dir: -1 | 1) {
    const j = idx + dir
    if (j < 0 || j >= photos.length) return
    const next = [...photos]
    ;[next[idx], next[j]] = [next[j], next[idx]]
    const renumbered = next.map((p, i) => ({ ...p, sort_order: i }))
    setPhotos(renumbered)
    const sb = createClient()
    await Promise.all([renumbered[idx], renumbered[j]].map(p =>
      sb.from('wedding_gallery').update({ sort_order: p.sort_order }).eq('id', p.id)))
  }

  async function saveCaption(photo: GalleryPhoto, caption: string) {
    const value = caption.trim() || null
    if (value === (photo.caption ?? null)) return
    setPhotos(prev => prev.map(p => (p.id === photo.id ? { ...p, caption: value } : p)))
    await createClient().from('wedding_gallery').update({ caption: value }).eq('id', photo.id)
  }

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={e => { if (e.target.files) upload(e.target.files); e.target.value = '' }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={!!progress}
        className="w-full border-2 border-dashed border-rose-200 hover:border-rose-300 rounded-2xl py-8 flex flex-col items-center gap-2 text-rose-500 disabled:opacity-60"
      >
        {progress ? (
          <>
            <Loader2 size={22} className="animate-spin" />
            <span className="text-sm font-medium">Uploading {progress.done + 1 > progress.total ? progress.total : progress.done + 1} of {progress.total}…</span>
          </>
        ) : (
          <>
            <ImagePlus size={22} />
            <span className="text-sm font-medium">Add photos</span>
            <span className="text-xs text-stone-400">Select as many as you like — they keep their full size</span>
          </>
        )}
      </button>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {photos.length === 0 ? (
        <p className="text-sm text-stone-400 text-center">No photos yet.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {photos.map((p, i) => (
            <div key={p.id} className="rounded-xl overflow-hidden border border-stone-100 bg-white">
              <div className="relative aspect-square bg-stone-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.thumb_url ?? p.image_url} alt={p.caption ?? ''} className="w-full h-full object-cover" loading="lazy" />
                <div className="absolute top-1.5 right-1.5 flex gap-1">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier"
                    className="w-7 h-7 rounded-full bg-black/45 text-white flex items-center justify-center disabled:opacity-30"><ArrowLeft size={14} /></button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === photos.length - 1} aria-label="Move later"
                    className="w-7 h-7 rounded-full bg-black/45 text-white flex items-center justify-center disabled:opacity-30"><ArrowRight size={14} /></button>
                  <button type="button" onClick={() => remove(p)} aria-label="Remove photo"
                    className="w-7 h-7 rounded-full bg-black/45 hover:bg-red-600 text-white flex items-center justify-center"><Trash2 size={14} /></button>
                </div>
              </div>
              <input maxLength={300}
                defaultValue={p.caption ?? ''}
                placeholder="Add a caption (optional)"
                onBlur={e => saveCaption(p, e.target.value)}
                className="w-full px-2.5 py-2 text-xs text-stone-600 border-0 border-t border-stone-100 focus:outline-none focus:ring-0"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
