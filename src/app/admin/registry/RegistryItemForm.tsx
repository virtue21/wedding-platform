'use client'

import { useState, useRef } from 'react'
import { Camera } from 'lucide-react'
import ImageCropModal, { uploadToStorage } from '@/components/ImageCropModal'
import { createClient } from '@/lib/supabase/client'
import { saveRegistryItem } from './actions'
import type { RegistryItem } from '@/lib/supabase/database.types'
import { track } from '@/lib/mixpanel'

type Props = {
  item?: RegistryItem
  nextSortOrder: number
  onClose: () => void
  availableCurrencies?: string[]
}

const ALL_CURRENCIES = [
  { code: 'NGN', label: '₦ NGN — Nigerian Naira' },
  { code: 'USD', label: '$ USD — US Dollar' },
  { code: 'GBP', label: '£ GBP — British Pound' },
  { code: 'EUR', label: '€ EUR — Euro' },
  { code: 'USDT', label: 'USDT — Tether' },
  { code: 'USDC', label: 'USDC — USD Coin' },
]

export default function RegistryItemForm({ item, nextSortOrder, onClose, availableCurrencies }: Props) {
  const currencies = availableCurrencies && availableCurrencies.length > 0
    ? ALL_CURRENCIES.filter(c => availableCurrencies.includes(c.code))
    : ALL_CURRENCIES
  const [pending, setPending] = useState(false)
  const [preview, setPreview] = useState<string | null>(item?.image_url ?? null)
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 20 * 1024 * 1024) {
      alert('Please choose an image under 20 MB.')
      return
    }
    setCropFile(file)
  }

  async function handleCropped(blob: Blob) {
    const { data: { user } } = await createClient().auth.getUser()
    if (!user) throw new Error('Please sign in again.')
    const url = await uploadToStorage('registry-images', `${user.id}/${crypto.randomUUID()}.jpg`, blob)
    setUploadedUrl(url)
    setPreview(url)
    setCropFile(null)
  }

  async function handleSubmit(formData: FormData) {
    setPending(true)
    await saveRegistryItem(formData)
    setPending(false)
    if (!item) {
      track('registry_item_added')
    }
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-3xl shadow-xl w-full max-w-md p-7 max-h-[90vh] overflow-y-auto">
        <h3 className="font-serif text-xl text-stone-800 mb-6">
          {item ? 'Edit item' : 'Add registry item'}
        </h3>
        <form action={handleSubmit} encType="multipart/form-data" className="space-y-4">
          {item && <input type="hidden" name="id" value={item.id} />}
          <input type="hidden" name="sort_order" value={item?.sort_order ?? nextSortOrder} />

          {/* Image upload */}
          <div>
            <label className="block text-xs font-medium text-stone-400 uppercase tracking-wide mb-1.5">Photo</label>
            <div
              className="relative w-40 aspect-square rounded-2xl border-2 border-dashed border-rose-100 overflow-hidden cursor-pointer hover:border-rose-300 transition-colors bg-rose-50/40 flex items-center justify-center"
              onClick={() => fileRef.current?.click()}
            >
              {preview ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/20 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-white text-xs font-medium bg-black/50 px-3 py-1.5 rounded-full">Change photo</span>
                  </div>
                </>
              ) : (
                <div className="text-center p-3">
                  <Camera size={24} className="mx-auto mb-1.5 text-stone-300" />
                  <p className="text-xs text-stone-400">Add a photo</p>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            {uploadedUrl && <input type="hidden" name="image_url" value={uploadedUrl} />}
          </div>
          {cropFile && (
            <ImageCropModal
              file={cropFile}
              aspect={1}
              maxWidth={900}
              title="Position item photo"
              onCancel={() => setCropFile(null)}
              onConfirm={handleCropped}
            />
          )}

          <div>
            <label className="block text-xs font-medium text-stone-400 uppercase tracking-wide mb-1.5">Item name *</label>
            <input maxLength={120} name="name" type="text" required defaultValue={item?.name} placeholder="Samsung 500L Refrigerator" className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-400 uppercase tracking-wide mb-1.5">Description</label>
            <textarea maxLength={1000} name="description" rows={2} defaultValue={item?.description ?? ''} placeholder="Specs, color, model…" className="input resize-none" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-400 uppercase tracking-wide mb-1.5">Currency *</label>
              <select name="currency" defaultValue={item?.currency ?? currencies[0]?.code ?? 'NGN'} className="input">
                {currencies.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
              {currencies.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">Add a payment account in Setup first.</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400 uppercase tracking-wide mb-1.5">Quantity needed</label>
              <input name="quantity_needed" type="number" required min={1} defaultValue={item?.quantity_needed ?? 1} className="input" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-400 uppercase tracking-wide mb-1.5">Price *</label>
            {/* step="any" — real prices aren't round numbers, and currencies
                with decimals (USD, GBP, EUR) need them */}
            <input name="price" type="number" required min={0} step="any" defaultValue={item?.price} placeholder="350000" className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-400 uppercase tracking-wide mb-1.5">Checkout link</label>
            <input maxLength={500} name="checkout_link" type="url" defaultValue={item?.checkout_link ?? ''} placeholder="https://jumia.com/…" className="input" />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-rose-100 text-stone-500 rounded-xl text-sm hover:bg-rose-50 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={pending} className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-50">
              {pending ? 'Saving…' : item ? 'Save changes' : 'Add item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
