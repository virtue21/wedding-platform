'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Music, Pause, Play, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { setMusicUrl } from './actions'

const MAX_BYTES = 20 * 1024 * 1024

export default function MusicUpload({ userId, currentUrl }: { userId: string; currentUrl: string | null }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState(currentUrl)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const previewRef = useRef<HTMLAudioElement>(null)
  const [previewing, setPreviewing] = useState(false)
  const [progress, setProgress] = useState(0)

  function togglePreview() {
    const a = previewRef.current
    if (!a) return
    if (a.paused) a.play().catch(() => setError('Could not play this song in your browser.'))
    else a.pause()
  }

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('audio/')) { setError('Please choose an audio file (MP3 or M4A).'); return }
    if (file.size > MAX_BYTES) { setError('Please choose a song under 20 MB.'); return }

    setUploading(true)
    setError(null)
    try {
      const ext = (file.name.split('.').pop() || 'mp3').toLowerCase()
      const path = `${userId}/song-${Date.now()}.${ext}`
      const sb = createClient()
      const { error: upErr } = await sb.storage.from('wedding-music').upload(path, file, { contentType: file.type })
      if (upErr) throw new Error(upErr.message)
      const publicUrl = sb.storage.from('wedding-music').getPublicUrl(path).data.publicUrl
      const res = await setMusicUrl(publicUrl)
      if (res && 'error' in res && res.error) throw new Error(res.error)
      setUrl(publicUrl)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function remove() {
    setError(null)
    const res = await setMusicUrl(null)
    if (res && 'error' in res && res.error) { setError(res.error); return }
    setUrl(null)
    router.refresh()
  }

  return (
    <div className="space-y-3">
      {url ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 max-w-md rounded-xl border border-rose-100 bg-white px-3 py-2.5">
            <button
              type="button"
              onClick={togglePreview}
              aria-label={previewing ? 'Pause song' : 'Play song'}
              className="w-10 h-10 shrink-0 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center"
            >
              {previewing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
            </button>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-stone-700">Your song</p>
              <div className="h-1 mt-1.5 rounded-full bg-rose-100 overflow-hidden">
                <div className="h-full bg-rose-500" style={{ width: `${progress}%` }} />
              </div>
            </div>
            <audio
              ref={previewRef}
              src={url}
              preload="metadata"
              onTimeUpdate={e => { const a = e.currentTarget; setProgress(a.duration ? (a.currentTime / a.duration) * 100 : 0) }}
              onEnded={() => setPreviewing(false)}
              onPause={() => setPreviewing(false)}
              onPlay={() => setPreviewing(true)}
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading} className="btn-ghost disabled:opacity-50">
              {uploading ? 'Uploading…' : 'Replace song'}
            </button>
            <button type="button" onClick={remove} disabled={uploading} className="flex items-center gap-1.5 text-sm text-stone-400 hover:text-red-500">
              <Trash2 size={15} /> Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex items-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-rose-100 text-rose-500 text-sm hover:border-rose-300 disabled:opacity-60"
        >
          {uploading ? (
            <>
              <span className="w-4 h-4 border-2 border-rose-300 border-t-transparent rounded-full animate-spin" />
              Uploading song…
            </>
          ) : (
            <><Music size={16} /> Upload a song</>
          )}
        </button>
      )}
      <p className="text-xs text-stone-400">MP3 or M4A, up to 20 MB. Guests get a play button; it starts when they first tap the page (browsers don&apos;t allow sound to start on its own).</p>
      {error && <p className="text-xs text-red-500">{error}</p>}
      <input ref={inputRef} type="file" accept="audio/*" className="hidden" onChange={pick} />
    </div>
  )
}
