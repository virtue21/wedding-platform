'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Music, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { setMusicUrl } from './actions'

const MAX_BYTES = 20 * 1024 * 1024

export default function MusicUpload({ userId, currentUrl }: { userId: string; currentUrl: string | null }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState(currentUrl)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
        <div className="space-y-2">
          <audio controls src={url} className="w-full max-w-md" />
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
