'use client'

import { useState } from 'react'
import type { GalleryPhoto } from '@/lib/supabase/database.types'
import { GalleryGrid } from './Gallery'
import PhotoViewer, { ExpandButton } from '@/components/PhotoViewer'

type Props = {
  coupleNames: string
  title: string | null
  text: string | null
  leadPhoto: string | null
  photos: GalleryPhoto[]
  showStory: boolean
  showGallery: boolean
  allowSave: boolean
}

export default function StoryTab({ coupleNames, title, text, leadPhoto, photos, showStory, showGallery, allowSave }: Props) {
  const both = showStory && showGallery
  const [view, setView] = useState<'story' | 'gallery'>(showStory ? 'story' : 'gallery')
  const [viewingLead, setViewingLead] = useState(false)
  const paragraphs = (text ?? '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)

  return (
    <div className="max-w-lg mx-auto px-5 pt-8 pb-6">
      <div className="text-center mb-6">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-rose-500 mb-2">{coupleNames}</p>
        <h1 className="font-serif text-4xl text-stone-900">{showStory ? 'Our story' : 'Gallery'}</h1>
      </div>

      {both && (
        <div className="sticky top-14 z-10 mb-5 flex rounded-2xl border border-stone-200 bg-white p-1 shadow-sm">
          {(['story', 'gallery'] as const).map(v => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition-colors ${
                view === v ? 'bg-rose-50 text-rose-700' : 'text-stone-500'
              }`}
            >
              {v === 'story' ? 'Story' : `Gallery · ${photos.length}`}
            </button>
          ))}
        </div>
      )}

      {view === 'story' && showStory ? (
        <article>
          {leadPhoto && (
            <div className="relative mb-6 overflow-hidden rounded-3xl bg-stone-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leadPhoto} alt={coupleNames} className="block w-full h-auto" />
              <ExpandButton onClick={() => setViewingLead(true)} />
            </div>
          )}
          {viewingLead && leadPhoto && <PhotoViewer src={leadPhoto} alt={coupleNames} onClose={() => setViewingLead(false)} />}
          {title && <h2 className="font-serif text-2xl text-stone-900 mb-3">{title}</h2>}
          {paragraphs.length ? (
            <div className="space-y-4 text-[17px] leading-relaxed text-stone-600">
              {paragraphs.map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
            </div>
          ) : (
            <p className="text-center text-sm text-stone-400 py-6">Our story is coming soon.</p>
          )}
          {both && photos.length > 0 && (
            <button type="button" onClick={() => { setView('gallery'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
              className="mt-8 w-full rounded-2xl border border-stone-200 bg-white py-3 text-sm font-medium text-stone-700">
              See all {photos.length} photos →
            </button>
          )}
        </article>
      ) : (
        <GalleryGrid photos={photos} coupleNames={coupleNames} allowSave={allowSave} />
      )}
    </div>
  )
}
