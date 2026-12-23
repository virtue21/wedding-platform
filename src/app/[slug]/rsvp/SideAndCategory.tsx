'use client'

import { useState } from 'react'
import type { RelationshipCategory, RelationshipSubcategory } from '@/lib/supabase/database.types'

type Props = {
  brideCategories: RelationshipCategory[]
  groomCategories: RelationshipCategory[]
  subcategories: RelationshipSubcategory[]
  /** The guest's current answers, when they are changing their reply. */
  initial?: { side: 'bride' | 'groom' | 'both'; category_id: string | null; subcategory_id: string | null } | null
}

export default function SideAndCategory({ brideCategories, groomCategories, subcategories, initial }: Props) {
  const [side, setSide]           = useState<'bride' | 'groom' | 'both' | ''>(initial?.side ?? '')
  const [categoryId, setCategoryId] = useState(initial?.category_id ?? '')
  const [subcategoryId, setSubcategoryId] = useState(initial?.subcategory_id ?? '')

  const categories =
    side === 'bride' ? brideCategories
    : side === 'groom' ? groomCategories
    : side === 'both'
      ? [...brideCategories, ...groomCategories].filter(
          (c, i, arr) => arr.findIndex(x => x.label === c.label) === i
        )
      : []

  // Subcategories for the selected category
  const availableSubs = categoryId
    ? subcategories.filter(s => s.category_id === categoryId)
    : []

  function handleSideChange(s: 'bride' | 'groom' | 'both') {
    setSide(s)
    setCategoryId('')
    setSubcategoryId('')
  }

  function handleCategoryChange(id: string) {
    setCategoryId(id)
    setSubcategoryId('')
  }

  return (
    <div className="space-y-4">

      {/* Who do you know */}
      <div>
        <p id="side-label" className="block text-sm font-medium text-stone-700 mb-2">
          Who do you know? <span className="text-red-500" aria-hidden="true">*</span>
        </p>
        <div role="group" aria-labelledby="side-label" className="grid grid-cols-3 gap-2">
          {(['bride', 'groom', 'both'] as const).map(s => (
            <button
              key={s}
              type="button"
              aria-pressed={side === s}
              onClick={() => handleSideChange(s)}
              className={`py-2.5 px-2 rounded-xl border text-sm font-medium whitespace-nowrap transition-colors ${
                side === s
                  ? 'bg-rose-500 border-rose-500 text-white shadow-sm shadow-rose-200'
                  : 'border-rose-100 text-stone-500 hover:border-rose-200 bg-white'
              }`}
            >
              {s === 'bride' ? 'Bride' : s === 'groom' ? 'Groom' : 'Both'}
            </button>
          ))}
        </div>
        <input type="hidden" name="side" value={side} required />
      </div>

      {/* Category */}
      {side && (
        <div>
          <label htmlFor="category_id" className="block text-sm font-medium text-stone-700 mb-1">
            How do you know them? <span className="text-red-500">*</span>
          </label>
          <select
            id="category_id"
            name="category_id"
            required
            value={categoryId}
            onChange={e => handleCategoryChange(e.target.value)}
            className="input"
          >
            <option value="" disabled>Select a category</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>
      )}

      {/* Subcategory — only shown when the selected category has subcategories */}
      {categoryId && availableSubs.length > 0 && (
        <div>
          <label htmlFor="subcategory_id" className="block text-sm font-medium text-stone-700 mb-1">
            More specifically? <span className="text-red-500">*</span>
          </label>
          <select
            id="subcategory_id"
            name="subcategory_id"
            required
            value={subcategoryId}
            onChange={e => setSubcategoryId(e.target.value)}
            className="input"
          >
            <option value="" disabled>Select a sub-category</option>
            {availableSubs.map(s => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}
