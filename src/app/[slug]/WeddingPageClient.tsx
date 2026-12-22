'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { WeddingRow, WeddingNote, WeddingPhoto, WeddingLocation, GalleryPhoto } from '@/lib/supabase/database.types'
import NotesSection from './NotesSection'
import PhotosSection from './PhotosSection'
import StoryTab from './StoryTab'
import GuestHome from './GuestHome'
import Celebration from './Celebration'

type Tab = 'home' | 'story' | 'wishes' | 'moments'

type Props = {
  wedding: WeddingRow
  brideName: string
  groomName: string
  directionsUrl: string | null
  formattedDate: string
  initialNotes: WeddingNote[]
  wishesPublic?: boolean
  initialPhotos: WeddingPhoto[]
  gallery?: GalleryPhoto[]
  slug: string
  hasMoments: boolean
  momentsCap?: number | null
  momentsCount?: number
  registryRemaining?: number
  confirmed?: boolean
  justRsvpd?: boolean
  openMoments?: boolean
  rsvpClosed?: boolean
  locations?: WeddingLocation[]
}

export default function WeddingPageClient({
  wedding,
  brideName,
  groomName,
  directionsUrl,
  formattedDate,
  initialNotes,
  wishesPublic = true,
  initialPhotos,
  gallery = [],
  slug,
  hasMoments,
  momentsCap,
  momentsCount,
  registryRemaining = 0,
  confirmed = false,
  justRsvpd = false,
  openMoments = false,
  rsvpClosed = false,
  locations = [],
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>(openMoments && hasMoments ? 'moments' : 'home')
  const showStory = wedding.show_story ?? true
  const showGallery = wedding.show_gallery ?? true

  const tabs: { id: Tab; icon: string; label: string }[] = [
    { id: 'home',    icon: '🏠', label: 'Home' },
    ...(showStory || showGallery ? [{ id: 'story' as Tab, icon: '💑', label: showStory ? 'Story' : 'Gallery' }] : []),
    { id: 'wishes',  icon: '💌', label: 'Wishes' },
    ...(hasMoments ? [{ id: 'moments' as Tab, icon: '📸', label: 'Moments' }] : []),
  ]

  return (
    <div className="min-h-screen bg-[var(--g-bg)]">
      <Celebration />
      {/* Sticky top nav — hidden on Home, where the hero already carries
          the couple's names and the RSVP action */}
      <header className={`fixed top-0 left-0 right-0 z-20 bg-white/90 backdrop-blur-md border-b border-rose-50 ${activeTab === 'home' ? 'hidden' : ''}`}>
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
          <span className="font-serif text-stone-800 text-base">{brideName} & {groomName}</span>
          {wedding.rsvp_enabled && !rsvpClosed && (
            <Link
              href={`/${slug}/rsvp`}
              className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-sm font-medium rounded-xl transition-colors"
            >
              RSVP
            </Link>
          )}
        </div>
      </header>

      {/* Main content */}
      <div className={activeTab === 'home' ? 'pb-28' : 'pt-14 pb-28'}>

        {/* ── HOME TAB ── */}
        {activeTab === 'home' && (
          <GuestHome
            wedding={wedding}
            brideName={brideName}
            groomName={groomName}
            formattedDate={formattedDate}
            directionsUrl={directionsUrl}
            slug={slug}
            registryRemaining={registryRemaining}
            confirmed={confirmed}
            justRsvpd={justRsvpd}
            rsvpClosed={rsvpClosed}
            locations={locations}
          />
        )}

        {/* ── STORY TAB ── */}
        {activeTab === 'story' && (
          <StoryTab
            coupleNames={`${brideName} & ${groomName}`}
            title={wedding.story_title ?? null}
            text={wedding.story_text ?? null}
            leadPhoto={gallery[0]?.image_url ?? wedding.cover_image_url ?? null}
            photos={showGallery ? gallery : []}
            showStory={showStory}
            showGallery={showGallery}
            allowSave={wedding.gallery_downloads ?? true}
          />
        )}

        {/* ── WISHES TAB ── */}
        {activeTab === 'wishes' && (
          <NotesSection weddingId={wedding.id} initialNotes={initialNotes} wishesPublic={wishesPublic} />
        )}

        {/* ── MOMENTS TAB ── */}
        {activeTab === 'moments' && hasMoments && (
          <PhotosSection weddingId={wedding.id} initialPhotos={initialPhotos} momentsCap={momentsCap} momentsCount={momentsCount} />
        )}
      </div>

      {/* Bottom tab bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-20 bg-white border-t border-rose-50"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="max-w-lg mx-auto flex">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex-1 flex flex-col items-center justify-center py-3.5 gap-2"
            >
              <span
                className="rounded-full"
                style={{ width: 6, height: 6, background: activeTab === tab.id ? '#e11d48' : 'var(--g-dot)' }}
              />
              <span
                className="font-semibold"
                style={{ fontSize: 12, letterSpacing: '0.04em', color: activeTab === tab.id ? '#e11d48' : 'var(--g-muted)' }}
              >
                {tab.label}
              </span>
            </button>
          ))}
          <Link
            href={`/${slug}/registry`}
            className="flex-1 flex flex-col items-center justify-center py-3.5 gap-2"
          >
            <span className="rounded-full" style={{ width: 6, height: 6, background: 'var(--g-dot)' }} />
            <span className="font-semibold" style={{ fontSize: 12, letterSpacing: '0.04em', color: 'var(--g-muted)' }}>
              Registry
            </span>
          </Link>
        </div>
      </nav>
    </div>
  )
}
