'use client'

import { useCallback, useEffect, useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import { createClient } from '@/lib/supabase/client'

// Renders the chosen region to a canvas and re-encodes it as a JPEG,
// capped at maxWidth. Phone photos are routinely 3–8 MB; this brings them
// down to a few hundred KB before they ever leave the browser.
async function cropToBlob(src: string, area: Area, maxWidth: number): Promise<Blob> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = reject
    i.src = src
  })
  const scale = Math.min(1, maxWidth / area.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(area.width * scale)
  canvas.height = Math.round(area.height * scale)
  const ctx = canvas.getContext('2d')!
  // When zoomed out past the edges, fill the gaps with a soft blurred copy
  // of the photo instead of black bars, so heads/full bodies can fit.
  const outside = area.x < 0 || area.y < 0 || area.x + area.width > img.naturalWidth || area.y + area.height > img.naturalHeight
  if (outside) {
    const cover = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight)
    const bw = img.naturalWidth * cover, bh = img.naturalHeight * cover
    ctx.filter = 'blur(24px) brightness(0.9)'
    ctx.drawImage(img, (canvas.width - bw) / 2 - 40, (canvas.height - bh) / 2 - 40, bw + 80, bh + 80)
    ctx.filter = 'none'
  }
  ctx.drawImage(img, -area.x * scale, -area.y * scale, img.naturalWidth * scale, img.naturalHeight * scale)
  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not process image'))), 'image/jpeg', 0.86)
  )
}

/**
 * Uploads straight from the browser to Supabase Storage. Going through a
 * server action instead hits Next's 1 MB action body limit (and Vercel's
 * 4.5 MB request cap) — which is why larger photos used to fail silently.
 */
export async function uploadToStorage(bucket: string, path: string, blob: Blob): Promise<string> {
  const sb = createClient()
  const { error } = await sb.storage.from(bucket).upload(path, blob, { upsert: true, contentType: 'image/jpeg' })
  if (error) throw new Error(error.message)
  // Version param so a re-upload to the same path isn't served from cache
  return `${sb.storage.from(bucket).getPublicUrl(path).data.publicUrl}?v=${Date.now()}`
}

type Props = {
  file: File
  /** Width ÷ height of the frame guests will see the image in. */
  aspect: number
  title?: string
  maxWidth?: number
  onCancel: () => void
  /** Offer a button that uploads the photo uncropped. */
  allowWhole?: boolean
  /** Receives the cropped JPEG; should upload and resolve when done. */
  onConfirm: (blob: Blob) => Promise<void>
}

export default function ImageCropModal({ file, aspect, title = 'Adjust photo', maxWidth = 1600, onCancel, onConfirm, allowWhole = false }: Props) {
  const [src, setSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), [])

  // Upload the entire photo, uncropped (just resized), for couples who
  // want guests to see all of it.
  async function useWhole() {
    if (!src) return
    setBusy(true)
    setError(null)
    try {
      const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src })
      const blob = await cropToBlob(src, { x: 0, y: 0, width: img.naturalWidth, height: img.naturalHeight }, maxWidth)
      await onConfirm(blob)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed — please try again.')
      setBusy(false)
    }
  }

  async function confirm() {
    if (!src || !area) return
    setBusy(true)
    setError(null)
    try {
      const blob = await cropToBlob(src, area, maxWidth)
      await onConfirm(blob)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed — please try again.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
        <div className="px-5 pt-5 pb-3">
          <h3 className="font-serif text-xl text-stone-800">{title}</h3>
          <p className="text-xs text-stone-400 mt-0.5">Drag to reposition. Slide left to zoom out and fit everyone in.</p>
        </div>

        <div className="relative w-full bg-stone-900" style={{ height: 420 }}>
          {src && (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              minZoom={0.4}
              restrictPosition={false}
              maxZoom={4}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
              objectFit="cover"
            />
          )}
          {busy && (
            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2 text-white text-sm">
              <svg className="animate-spin w-6 h-6" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Uploading…
            </div>
          )}
        </div>

        <div className="px-5 py-4 space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-xs text-stone-400 w-10">Zoom</span>
            <input
              type="range"
              min={0.4}
              max={4}
              step={0.01}
              value={zoom}
              onChange={e => setZoom(Number(e.target.value))}
              disabled={busy}
              className="flex-1 accent-rose-500"
            />
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
          {allowWhole && (
            <button
              type="button"
              onClick={useWhole}
              disabled={busy || !src}
              className="w-full mb-3 py-2.5 border border-rose-200 text-rose-600 rounded-xl text-sm font-medium hover:bg-rose-50 disabled:opacity-50"
            >
              Use whole photo (no cropping)
            </button>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="flex-1 py-2.5 border border-stone-200 text-stone-500 rounded-xl text-sm hover:bg-stone-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={busy || !area}
              className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-sm font-medium disabled:opacity-50"
            >
              {busy ? 'Uploading…' : 'Save photo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
