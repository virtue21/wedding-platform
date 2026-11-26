'use client'

import { useState, useRef } from 'react'
import { Sparkles, Lock, Heart } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { WeddingStorySlide } from '@/lib/supabase/database.types'
import ImageCropModal, { uploadToStorage } from '@/components/ImageCropModal'

type Props = {
  weddingId: string
  initialSlides: WeddingStorySlide[]
  /** Plan includes AI illustrations. When false, the ✨ buttons don't render. */
  canIllustrate?: boolean
}

type DraftSlide = {
  title: string
  body: string
  image_url: string | null
  imageFile?: File
  imagePrompt?: string
  imageLoading?: boolean
}

export default function StorySetup({ weddingId, initialSlides, canIllustrate = false }: Props) {
  const [slides, setSlides] = useState<WeddingStorySlide[]>(
    [...initialSlides].sort((a, b) => a.slide_number - b.slide_number)
  )
  const [storyText, setStoryText] = useState('')
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draftSlides, setDraftSlides] = useState<DraftSlide[] | null>(null)
  const [editingIdx, setEditingIdx] = useState<number | null>(null)
  const [imageNotice, setImageNotice] = useState<string | null>(null)
  const [imageError, setImageError] = useState<string | null>(null)
  const [cropTarget, setCropTarget] = useState<{ idx: number; file: File } | null>(null)
  const [publishedCrop, setPublishedCrop] = useState<{ id: string; file: File } | null>(null)
  const publishedFileRef = useRef<HTMLInputElement>(null)
  const publishedTargetId = useRef<string | null>(null)

  async function handlePublishedUpload(id: string, blob: Blob) {
    const publicUrl = await uploadToStorage('story-images', `${weddingId}/slide-${id}-${Date.now()}.jpg`, blob)
    const sb = createClient()
    const { error } = await sb.from('wedding_story_slides').update({ image_url: publicUrl }).eq('id', id)
    if (error) throw new Error(error.message)
    setSlides(prev => prev.map(s => (s.id === id ? { ...s, image_url: publicUrl } : s)))
    setPublishedCrop(null)
  }
  // Illustrations still running. If the couple saves before they finish, we
  // keep generating and write each result straight onto the saved slide.
  const [pendingImages, setPendingImages] = useState(0)
  const savedSlideIds = useRef<Record<number, string>>({})
  const fileRefs = useRef<(HTMLInputElement | null)[]>([])

  // Slides written before AI prompts existed (or edited by hand) still get
  // illustrated — fall back to the slide's own words as the scene.
  function effectivePrompt(slide: DraftSlide): string {
    return slide.imagePrompt?.trim() || [slide.title, slide.body].filter(Boolean).join('. ')
  }

  /** Put a finished illustration wherever the slide currently lives. */
  async function applyImage(idx: number, imageUrl: string | null) {
    const savedId = savedSlideIds.current[idx]
    if (savedId) {
      // Slides were already published — write straight to the saved slide.
      if (imageUrl) {
        const sb = createClient()
        await sb.from('wedding_story_slides').update({ image_url: imageUrl }).eq('id', savedId)
        setSlides(prev => prev.map(s => (s.id === savedId ? { ...s, image_url: imageUrl } : s)))
      }
      return
    }
    setDraftSlides(prev => {
      if (!prev) return prev
      const updated = [...prev]
      updated[idx] = {
        ...updated[idx],
        image_url: imageUrl ?? updated[idx].image_url,
        imageLoading: false,
      }
      return updated
    })
  }

  async function generateSlideImage(idx: number, imagePrompt: string, attempt = 0) {
    if (attempt === 0) setPendingImages(n => n + 1)
    try {
      const res = await fetch('/api/generate-slide-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imagePrompt, slideIndex: idx }),
      })
      const data = await res.json()

      // Rate-limited: wait for the window Google asks for, then retry.
      if (res.status === 429 && attempt < 3) {
        const waitSeconds = Number(data?.retryAfter) || 20 * (attempt + 1)
        await new Promise(r => setTimeout(r, waitSeconds * 1000))
        setPendingImages(n => n - 1)
        return generateSlideImage(idx, imagePrompt, attempt + 1)
      }

      if (res.status === 403) {
        setImageNotice('upgrade')
      } else if (res.status === 402) {
        // Our own Google billing isn't configured — not the couple's problem.
        setImageNotice('unavailable')
        setImageError(data?.detail ?? null)
      } else if (!res.ok) {
        setImageNotice('error')
        setImageError(data?.detail ?? null)
      }
      await applyImage(idx, data.imageUrl ?? null)
    } catch {
      setImageNotice('error')
      await applyImage(idx, null)
    } finally {
      setPendingImages(n => Math.max(0, n - 1))
    }
  }

  // Load already-published slides back into the editor so the couple can
  // reword them, swap photos, or add AI illustrations after saving.
  function handleEditPublished() {
    setImageNotice(null)
    savedSlideIds.current = {}
    setDraftSlides(
      slides.map(s => ({
        title: s.title ?? '',
        body: s.body,
        image_url: s.image_url,
      }))
    )
  }

  async function handleGenerate() {
    if (!storyText.trim()) return
    setGenerating(true)
    try {
      const res = await fetch('/api/generate-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyText }),
      })
      const data = await res.json()
      if (data.slides) {
        savedSlideIds.current = {}
        const withImages: boolean = data.canGenerateImages === true
        const drafts: DraftSlide[] = data.slides.map(
          (s: { title: string; body: string; imagePrompt?: string }) => ({
            title: s.title,
            body: s.body,
            image_url: null,
            imagePrompt: s.imagePrompt,
            imageLoading: withImages && !!s.imagePrompt,
          })
        )
        setDraftSlides(drafts)
        // Illustrate a few at a time so a long story doesn't trip Gemini's
        // per-minute rate limit; each finishes independently into its slide.
        if (withImages) {
          const queue = drafts
            .map((d, idx) => ({ idx, prompt: d.imagePrompt }))
            .filter((q): q is { idx: number; prompt: string } => !!q.prompt)

          const CONCURRENCY = 3
          const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
            for (;;) {
              const next = queue.shift()
              if (!next) return
              await generateSlideImage(next.idx, next.prompt)
            }
          })
          void Promise.all(workers)
        }
      }
    } finally {
      setGenerating(false)
    }
  }

  async function handleCroppedUpload(idx: number, blob: Blob) {
    const publicUrl = await uploadToStorage('story-images', `${weddingId}/slide-${idx}-${Date.now()}.jpg`, blob)
    setDraftSlides(prev => {
      if (!prev) return prev
      const updated = [...prev]
      updated[idx] = { ...updated[idx], image_url: publicUrl }
      return updated
    })
    setCropTarget(null)
  }

  async function handleSaveDrafts() {
    if (!draftSlides) return
    setSaving(true)
    const sb = createClient()
    // Delete existing slides for this wedding
    await sb.from('wedding_story_slides').delete().eq('wedding_id', weddingId)
    // Insert new slides
    const rows = draftSlides.map((s, i) => ({
      wedding_id: weddingId,
      slide_number: i,
      title: s.title || null,
      body: s.body,
      image_url: s.image_url,
    }))
    const { data, error } = await sb.from('wedding_story_slides').insert(rows).select()
    if (!error && data) {
      const saved = (data as WeddingStorySlide[]).sort((a, b) => a.slide_number - b.slide_number)
      // Point any still-running illustrations at their now-saved slide, so
      // they write themselves in when they finish.
      savedSlideIds.current = Object.fromEntries(saved.map(s => [s.slide_number, s.id]))
      setSlides(saved)
      setDraftSlides(null)
      setStoryText('')
    }
    setSaving(false)
  }

  async function handleDeleteSlide(id: string) {
    const sb = createClient()
    await sb.from('wedding_story_slides').delete().eq('id', id)
    setSlides(prev => prev.filter(s => s.id !== id))
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-rose-50 shadow-sm p-6">
        <h2 className="font-serif text-2xl font-semibold text-stone-800 mb-1">Your love story</h2>
        <p className="text-sm text-stone-400 mb-5">
          Tell your story in your own words — our AI will turn it into beautiful slides for your guests.
        </p>

        <textarea
          value={storyText}
          onChange={e => setStoryText(e.target.value)}
          placeholder="How did you meet? What was your first date like? When did you know they were the one? Write as much or as little as you like…"
          rows={6}
          className="w-full px-4 py-3 border border-stone-200 rounded-xl text-sm text-stone-800 placeholder-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-200 resize-none"
        />

        <button
          onClick={handleGenerate}
          disabled={generating || !storyText.trim()}
          className="mt-3 flex items-center gap-2 px-5 py-2.5 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-colors"
        >
          {generating ? (
            <>
              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Generating…
            </>
          ) : (
            <><Sparkles size={15} /> Generate story slides with AI</>
          )}
        </button>
      </div>

      {/* Draft slides preview */}
      {draftSlides && (
        <div className="space-y-3">
          {imageNotice === 'upgrade' && (
            <div className="flex items-center justify-between gap-4 p-4 bg-stone-50 border border-stone-200 rounded-2xl">
              <div className="flex items-center gap-3">
                <Lock size={20} className="text-stone-400" />
                <div>
                  <p className="text-sm font-medium text-stone-700">AI illustrations are a Grand &amp; Prestige feature</p>
                  <p className="text-xs text-stone-400 mt-0.5">Upgrade your plan to turn each slide into a beautiful storybook illustration.</p>
                </div>
              </div>
              <a
                href="/admin/plans"
                className="flex-shrink-0 px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-xs font-medium rounded-xl transition-colors"
              >
                Upgrade
              </a>
            </div>
          )}
          {imageNotice === 'unavailable' && (
            <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs text-stone-600">
              <p>AI illustrations are temporarily unavailable. Your slides are saved — add your own photos for now and you can illustrate them later.</p>
              {imageError && (
                <p className="mt-1.5 font-mono text-[11px] text-stone-400 break-words">{imageError}</p>
              )}
            </div>
          )}
          {imageNotice === 'error' && (
            <div className="p-3 bg-amber-50 border border-amber-100 rounded-2xl text-xs text-amber-700">
              <p>Some illustrations couldn&apos;t be generated right now — use the ✨ button on a slide to retry, or add your own photos.</p>
              {imageError && (
                <p className="mt-1.5 font-mono text-[11px] text-amber-600/80 break-words">{imageError}</p>
              )}
            </div>
          )}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-stone-600">
                {draftSlides.length} {draftSlides.length === 1 ? 'slide' : 'slides'} — edit, illustrate, then save
              </p>
              {pendingImages > 0 && (
                <p className="text-xs text-stone-400 mt-0.5">
                  Illustrating {pendingImages} {pendingImages === 1 ? 'slide' : 'slides'} — you can save now and they&apos;ll finish on their own.
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button onClick={() => setDraftSlides(null)} className="text-xs text-stone-400 hover:text-stone-600">Discard</button>
              <button
                onClick={handleSaveDrafts}
                disabled={saving}
                className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-medium rounded-xl disabled:opacity-50 transition-colors"
              >
                {saving ? 'Saving…' : 'Save All Slides'}
              </button>
            </div>
          </div>

          {draftSlides.map((slide, idx) => (
            <div key={idx} className="bg-white rounded-2xl border border-rose-50 shadow-sm overflow-hidden">
              {/* Image area */}
              {slide.imageLoading ? (
                <div className="w-full aspect-video bg-rose-50 animate-pulse flex flex-col items-center justify-center gap-2 text-rose-300">
                  <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  <span className="text-xs">Illustrating this moment…</span>
                </div>
              ) : slide.image_url ? (
                <div className="relative aspect-video group">
                  <button
                    type="button"
                    onClick={() => fileRefs.current[idx]?.click()}
                    className="block w-full h-full"
                    title="Change photo"
                  >
                    <img src={slide.image_url} alt="" className="w-full h-full object-cover" />
                    <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs font-medium bg-black/50 px-3 py-1.5 rounded-full">
                        Change photo
                      </span>
                    </span>
                  </button>
                  <div className="absolute top-2 right-2 flex gap-1.5">
                    {canIllustrate && (
                      <button
                        onClick={() => {
                          const updated = [...draftSlides]
                          updated[idx] = { ...updated[idx], imageLoading: true }
                          setDraftSlides(updated)
                          generateSlideImage(idx, effectivePrompt(slide))
                        }}
                        title="Replace with an AI illustration"
                        className="h-7 px-2.5 bg-black/50 hover:bg-black/70 text-white rounded-full flex items-center justify-center text-xs"
                      >🔄</button>
                    )}
                    <button
                      onClick={() => {
                        const updated = [...draftSlides]
                        updated[idx] = { ...updated[idx], image_url: null }
                        setDraftSlides(updated)
                      }}
                      className="w-7 h-7 bg-black/50 hover:bg-black/70 text-white rounded-full flex items-center justify-center text-xs"
                    >×</button>
                  </div>
                </div>
              ) : (
                <div className="flex">
                  <button
                    onClick={() => fileRefs.current[idx]?.click()}
                    className="flex-1 h-24 bg-rose-50 hover:bg-rose-100 flex items-center justify-center gap-2 text-rose-400 text-sm transition-colors"
                  >
                    <span>🖼️</span> Add photo for this slide
                  </button>
                  {canIllustrate && (
                    <button
                      onClick={() => {
                        const updated = [...draftSlides]
                        updated[idx] = { ...updated[idx], imageLoading: true }
                        setDraftSlides(updated)
                        generateSlideImage(idx, effectivePrompt(slide))
                      }}
                      className="flex-1 h-24 bg-stone-50 hover:bg-stone-100 border-l border-white flex items-center justify-center gap-2 text-stone-400 text-sm transition-colors"
                    >
                      <Sparkles size={14} /> Illustrate with AI
                    </button>
                  )}
                </div>
              )}
              <input
                ref={el => { fileRefs.current[idx] = el }}
                type="file" accept="image/*" className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) setCropTarget({ idx, file: f })
                }}
              />

              <div className="p-4 space-y-2">
                {editingIdx === idx ? (
                  <>
                    <input
                      value={slide.title}
                      onChange={e => {
                        const updated = [...draftSlides]
                        updated[idx] = { ...updated[idx], title: e.target.value }
                        setDraftSlides(updated)
                      }}
                      placeholder="Slide title"
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-rose-200"
                    />
                    <textarea
                      value={slide.body}
                      onChange={e => {
                        const updated = [...draftSlides]
                        updated[idx] = { ...updated[idx], body: e.target.value }
                        setDraftSlides(updated)
                      }}
                      rows={3}
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm text-stone-600 focus:outline-none focus:ring-2 focus:ring-rose-200 resize-none"
                    />
                    <button onClick={() => setEditingIdx(null)} className="text-xs text-rose-500">Done</button>
                  </>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {slide.title && <p className="font-serif font-medium text-stone-800 text-sm">{slide.title}</p>}
                        <p className="text-stone-500 text-sm mt-0.5 leading-relaxed">{slide.body}</p>
                      </div>
                      <button onClick={() => setEditingIdx(idx)} className="text-xs text-stone-300 hover:text-stone-500 shrink-0">Edit</button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Existing published slides */}
      {!draftSlides && slides.length > 0 && (
        <div className="space-y-3">
          {pendingImages > 0 && (
            <div className="flex items-center gap-3 p-3.5 bg-rose-50 border border-rose-100 rounded-2xl">
              <svg className="animate-spin w-4 h-4 text-rose-400 shrink-0" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              <p className="text-xs text-rose-700">
                Still illustrating {pendingImages} {pendingImages === 1 ? 'slide' : 'slides'} in the background — they&apos;ll appear here automatically. Feel free to keep working.
              </p>
            </div>
          )}
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-400 uppercase tracking-wide">Published Slides ({slides.length})</p>
            <button
              onClick={handleEditPublished}
              className="px-3.5 py-1.5 border border-rose-200 hover:border-rose-300 text-rose-500 text-xs font-medium rounded-xl transition-colors bg-white"
            >
              ✏️ Edit slides
            </button>
          </div>
          {slides.map((slide, idx) => (
            <div key={slide.id} className="bg-white rounded-2xl border border-rose-50 shadow-sm overflow-hidden flex">
              <button
                type="button"
                onClick={() => { publishedTargetId.current = slide.id; publishedFileRef.current?.click() }}
                title={slide.image_url ? 'Change photo' : 'Add photo'}
                className="w-20 h-20 shrink-0 bg-rose-50 hover:opacity-80 transition-opacity flex items-center justify-center text-rose-300 text-xs"
              >
                {slide.image_url
                  ? <img src={slide.image_url} alt="" className="w-20 h-20 object-cover" />
                  : <span>+ Photo</span>}
              </button>
              <div className="p-4 flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-stone-300 mb-0.5">Slide {idx + 1}</p>
                    {slide.title && <p className="font-medium text-stone-700 text-sm">{slide.title}</p>}
                    <p className="text-stone-400 text-xs mt-0.5 line-clamp-2">{slide.body}</p>
                  </div>
                  <button
                    onClick={() => handleDeleteSlide(slide.id)}
                    className="text-stone-200 hover:text-red-400 transition-colors shrink-0 text-lg leading-none"
                  >×</button>
                </div>
              </div>
            </div>
          ))}
          <p className="text-xs text-stone-400 text-center pt-1">
            Use <strong className="font-medium text-stone-500">Edit slides</strong> to reword them or add AI illustrations — or generate a new story above to start over.
          </p>
        </div>
      )}

      {!draftSlides && slides.length === 0 && (
        <div className="text-center py-8 text-stone-300">
          <Heart size={32} className="mx-auto mb-2 text-stone-200" />
          <p className="text-sm">No story slides yet. Write your story above to get started.</p>
        </div>
      )}

      <input
        ref={publishedFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={e => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f && publishedTargetId.current) setPublishedCrop({ id: publishedTargetId.current, file: f })
        }}
      />

      {publishedCrop && (
        <ImageCropModal
          file={publishedCrop.file}
          aspect={16 / 9}
          title="Position this photo"
          onCancel={() => setPublishedCrop(null)}
          onConfirm={blob => handlePublishedUpload(publishedCrop.id, blob)}
        />
      )}

      {cropTarget && (
        <ImageCropModal
          file={cropTarget.file}
          aspect={16 / 9}
          title="Position this photo"
          onCancel={() => setCropTarget(null)}
          onConfirm={blob => handleCroppedUpload(cropTarget.idx, blob)}
        />
      )}
    </div>
  )
}
