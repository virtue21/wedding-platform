'use client'

import { useState, useTransition } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { saveStory } from './actions'

type Initial = {
  story_title: string | null
  story_text: string | null
  show_story: boolean
  show_gallery: boolean
  gallery_downloads: boolean
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start justify-between gap-4 py-3 cursor-pointer">
      <span>
        <span className="block text-sm font-medium text-stone-700">{label}</span>
        <span className="block text-xs text-stone-400">{hint}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 w-11 h-6 rounded-full transition-colors ${checked ? 'bg-rose-500' : 'bg-stone-200'}`}
      >
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
      </button>
    </label>
  )
}

export default function StoryEditor({ initial }: { initial: Initial }) {
  const [title, setTitle] = useState(initial.story_title ?? '')
  const [text, setText] = useState(initial.story_text ?? '')
  const [showStory, setShowStory] = useState(initial.show_story)
  const [showGallery, setShowGallery] = useState(initial.show_gallery)
  const [downloads, setDownloads] = useState(initial.gallery_downloads)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  function save() {
    setError(null)
    setSaved(false)
    start(async () => {
      const res = await saveStory({ story_title: title, story_text: text, show_story: showStory, show_gallery: showGallery, gallery_downloads: downloads })
      if (res.error) setError(res.error)
      else { setSaved(true); setTimeout(() => setSaved(false), 2500) }
    })
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-stone-700 mb-1.5">Title</label>
        <input maxLength={120} className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. It started at a friend's birthday" />
      </div>
      <div>
        <label className="block text-sm font-medium text-stone-700 mb-1.5">Your story</label>
        <textarea maxLength={20000}
          className="input min-h-[220px] leading-relaxed"
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Write it the way you'd tell it. Leave a blank line between paragraphs — guests see it exactly like this."
        />
        <p className="text-xs text-stone-400 mt-1">The first photo in your gallery shows above your story.</p>
      </div>

      <div className="divide-y divide-stone-100 border-t border-stone-100 pt-1">
        <Toggle label="Show story" hint="Guests see your written story." checked={showStory} onChange={setShowStory} />
        <Toggle label="Show gallery" hint="Guests see your photos." checked={showGallery} onChange={setShowGallery} />
        <Toggle label="Let guests download & share photos" hint="Adds Download and Share buttons to each photo." checked={downloads} onChange={setDownloads} />
      </div>

      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={pending} className="btn-primary flex items-center gap-2">
          {pending && <Loader2 size={16} className="animate-spin" />} Save story
        </button>
        {saved && <span className="text-sm text-emerald-600 flex items-center gap-1"><Check size={15} /> Saved</span>}
        {error && <span className="text-sm text-red-500">{error}</span>}
      </div>
    </div>
  )
}
