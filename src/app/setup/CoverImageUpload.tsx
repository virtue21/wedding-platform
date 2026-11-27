'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus } from 'lucide-react'
import ImageCropModal, { uploadToStorage } from '@/components/ImageCropModal'
import { setCoverImageUrl } from './actions'

// Matches the guest-page hero closely enough that what the couple frames
// here (heads included) is what guests see.
const COVER_ASPECT = 4 / 3

export default function CoverImageUpload({ userId, currentUrl }: { userId: string; currentUrl: string | null }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState(currentUrl)

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > 20 * 1024 * 1024) { alert('Please choose an image under 20 MB.'); return }
    setFile(f)
  }

  async function save(blob: Blob) {
    const publicUrl = await uploadToStorage('cover-images', `${userId}/cover.jpg`, blob)
    const res = await setCoverImageUrl(publicUrl)
    if (res && 'error' in res && res.error) throw new Error(res.error)
    setUrl(publicUrl)
    setFile(null)
    router.refresh()
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="group relative block w-full max-w-sm aspect-[4/3] rounded-2xl overflow-hidden border border-rose-100 bg-rose-50"
      >
        {url ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="Cover" className="w-full h-full object-cover" />
            <span className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
              <span className="opacity-0 group-hover:opacity-100 transition-opacity text-white text-sm font-medium bg-black/50 px-3 py-1.5 rounded-full">
                Change photo
              </span>
            </span>
          </>
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-rose-400 text-sm">
            <ImagePlus size={26} />
            Add a cover photo
          </span>
        )}
      </button>
      <p className="text-xs text-stone-400">Tap the photo to change it. You can zoom and reposition before saving.</p>

      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={pick} />

      {file && (
        <ImageCropModal
          file={file}
          aspect={COVER_ASPECT}
          allowWhole
          title="Position your cover photo"
          onCancel={() => setFile(null)}
          onConfirm={save}
        />
      )}
    </div>
  )
}
