'use client'

import { useState, useRef, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { startMomentUpload, finishMomentUpload } from './guestActions'
import type { WeddingPhoto } from '@/lib/supabase/database.types'

type Props = {
  weddingId: string
  initialPhotos: WeddingPhoto[]
  momentsCap?: number | null
  momentsCount?: number
}

export default function PhotosSection({ weddingId, initialPhotos, momentsCap, momentsCount }: Props) {
  const [photos, setPhotos] = useState<WeddingPhoto[]>(initialPhotos)
  const [uploaderName, setUploaderName] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)
  // Can this device hand an actual image file to WhatsApp/Instagram/TikTok?
  const [canShareFiles, setCanShareFiles] = useState(false)
  const [sharing, setSharing] = useState(false)
  // Preview before confirm
  const [previewFile, setPreviewFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Probe once on mount — checked client-side to avoid a hydration mismatch.
  useEffect(() => {
    try {
      const probe = new File([new Blob([''], { type: 'image/jpeg' })], 'probe.jpg', { type: 'image/jpeg' })
      setCanShareFiles(Boolean(navigator.canShare?.({ files: [probe] })))
    } catch {
      setCanShareFiles(false)
    }
  }, [])

  async function handleShareImage() {
    if (!lightboxSrc) return
    setSharing(true)
    try {
      const res = await fetch(lightboxSrc)
      const blob = await res.blob()
      const ext = blob.type.includes('png') ? 'png' : 'jpg'
      const file = new File([blob], `wedding-moment.${ext}`, { type: blob.type || 'image/jpeg' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
      } else {
        await navigator.share({ url: lightboxSrc })
      }
    } catch {
      /* user cancelled, or the share sheet closed */
    } finally {
      setSharing(false)
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      alert('Max 5MB per photo')
      return
    }
    setPreviewFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  function handleCancelPreview() {
    setPreviewFile(null)
    setPreviewUrl(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleConfirmUpload() {
    if (!previewFile) return
    setUploading(true)
    setUploadError(null)
    const sb = createClient()
    const fail = (message: string) => { setUploading(false); setUploadError(message) }
    const slot = await startMomentUpload(weddingId, previewFile.type).catch(() => ({ error: 'Upload failed. Please try again.' }))
    if ('error' in slot) return fail(slot.error)
    const { error: storageError } = await sb.storage.from('wedding-moments')
      .uploadToSignedUrl(slot.path, slot.token, previewFile, { contentType: previewFile.type })
    if (storageError) return fail('Upload failed. Please try again.')
    const saved = await finishMomentUpload(weddingId, slot.path, uploaderName).catch(() => ({ error: 'Upload failed. Please try again.', id: undefined }))
    if (saved.error) return fail(saved.error)
    const inserted = { id: saved.id }
    // Mirror to the couple's Google Drive folder — fire-and-forget
    if (inserted?.id) {
      fetch('/api/drive/mirror', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoId: inserted.id }),
      }).catch(() => {})
    }
    // Refetch
    const { data } = await sb
      .from('wedding_photos')
      .select('*')
      .eq('wedding_id', weddingId)
      .order('created_at', { ascending: false })
      .limit(50)
    setPhotos(data ?? [])
    setUploading(false)
    setPreviewFile(null)
    setPreviewUrl(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
      <div>
        <h2 className="font-serif text-2xl text-stone-800 mb-1">Moments</h2>
        <p className="text-stone-400 text-sm">Share your photos from this special day.</p>
      </div>

      {/* Upload area */}
      <div className="bg-white rounded-2xl border border-rose-50 shadow-sm p-5 space-y-3">
        {momentsCap !== null && momentsCap !== undefined && (momentsCount ?? 0) >= momentsCap ? (
          <div className="flex flex-col items-center justify-center py-8 gap-2 text-stone-400">
            <span className="text-3xl">📸</span>
            <p className="text-sm font-medium text-stone-500">
              {momentsCap === 0 ? 'Moments not available' : 'Moments wall is full'}
            </p>
            <p className="text-xs text-stone-400">
              {momentsCap === 0
                ? 'Photo sharing isn\'t enabled for this wedding.'
                : 'The upload limit has been reached for this wedding.'}
            </p>
          </div>
        ) : (
        <>
        <input
          value={uploaderName}
          onChange={e => setUploaderName(e.target.value)}
          placeholder="Your name"
          maxLength={80}
          className="w-full px-4 py-3 border border-stone-200 rounded-xl text-sm text-stone-800 placeholder-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-200"
        />

        {/* Preview state */}
        {previewUrl ? (
          <div className="space-y-3">
            <div className="relative rounded-xl overflow-hidden aspect-video bg-stone-100">
              <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
            </div>
            {uploadError && (
              <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">{uploadError}</p>
            )}
          <div className="flex gap-2">
              <button
                onClick={handleCancelPreview}
                disabled={uploading}
                className="flex-1 py-2.5 border border-stone-200 text-stone-500 text-sm font-medium rounded-xl hover:bg-stone-50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmUpload}
                disabled={uploading}
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {uploading ? (
                  <>
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Uploading…
                  </>
                ) : (
                  '📸 Share this Moment'
                )}
              </button>
            </div>
          </div>
        ) : (
          <label className={`flex flex-col items-center justify-center w-full py-8 border-2 border-dashed rounded-xl transition-colors ${
            uploaderName.trim()
              ? 'border-stone-200 hover:border-rose-300 hover:bg-rose-50/50 cursor-pointer'
              : 'border-stone-100 bg-stone-50/50 cursor-not-allowed opacity-60'
          }`}>
            <span className="text-3xl mb-2">📸</span>
            <span className="text-sm font-medium text-stone-500">
              {uploaderName.trim() ? 'Tap to choose a photo' : 'Enter your name first'}
            </span>
            <span className="text-xs text-stone-300 mt-1">Max 5MB · JPG, PNG, WebP</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              disabled={!uploaderName.trim()}
              onChange={handleFileSelect}
            />
          </label>
        )}
        </>
        )}
      </div>

      {/* Photos grid */}
      {photos.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-3xl mb-2">📸</p>
          <p className="font-serif text-lg text-stone-600">No photos yet — be the first!</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {photos.map(photo => (
            <button
              key={photo.id}
              onClick={() => setLightboxSrc(photo.photo_url)}
              className="aspect-square rounded-xl overflow-hidden bg-stone-100 hover:opacity-90 transition-opacity"
            >
              <img
                src={photo.photo_url}
                alt={photo.uploader_name ?? 'Guest photo'}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
        >
          {/* Top bar */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-3 z-10">
            <button
              className="text-white/60 hover:text-white text-sm font-medium transition-colors"
              onClick={() => setLightboxSrc(null)}
            >
              ← Close
            </button>
            <div className="flex items-center gap-3" onClick={e => e.stopPropagation()}>
              {/* Download */}
              <a
                href={lightboxSrc}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white text-xs font-medium rounded-lg transition-colors"
              >
                ⬇ Download
              </a>
              {/* Sharing the actual image file goes through the native share
                  sheet — WhatsApp, Instagram and TikTok all accept a file
                  there. wa.me links can only carry text, so that's a
                  desktop-only fallback. */}
              {canShareFiles ? (
                <button
                  onClick={handleShareImage}
                  disabled={sharing}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white text-xs font-medium rounded-lg transition-colors disabled:opacity-60"
                >
                  {sharing ? 'Preparing…' : '↗ Share photo'}
                </button>
              ) : (
                <a
                  href={`https://wa.me/?text=${encodeURIComponent('Check out this wedding moment 📸 ' + lightboxSrc)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/80 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  Share link
                </a>
              )}
            </div>
          </div>

          <img
            src={lightboxSrc}
            alt="Full size"
            className="max-w-full max-h-[85vh] rounded-xl object-contain"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}
