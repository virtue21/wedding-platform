'use client'

import { useState } from 'react'
import RPNInput, { type Value, isValidPhoneNumber } from 'react-phone-number-input'
import 'react-phone-number-input/style.css'

export default function PhoneInput({ defaultValue }: { defaultValue?: string }) {
  const [value, setValue] = useState<Value | undefined>(defaultValue as Value | undefined)
  const [touched, setTouched] = useState(false)
  const invalid = touched && !!value && !isValidPhoneNumber(value)

  // Nigerian mobiles are exactly 10 digits after +234. The phone library
  // allows up to 14 for Nigeria (special/landline formats), so cap it here:
  // drop a leading 0 and ignore any digit past the 10th.
  function handleChange(v?: Value) {
    if (v && v.startsWith('+234')) {
      const digits = v.slice(4).replace(/\D/g, '').replace(/^0+/, '').slice(0, 10)
      setValue(('+234' + digits) as Value)
      return
    }
    setValue(v)
  }

  return (
    <div>
      <label htmlFor="phone-number" className="block text-sm font-medium text-stone-700 mb-1">
        Phone number <span className="text-red-500">*</span>
      </label>
      {/* Hidden input carries the E.164 value for the server action */}
      <input type="hidden" name="phone" value={value ?? ''} />
      <div className="flex items-center w-full border border-rose-100 rounded-xl bg-white focus-within:ring-2 focus-within:ring-rose-300 transition-shadow overflow-hidden">
        <RPNInput
          international
          defaultCountry="NG"
          value={value}
          onChange={handleChange}
          required
          // Stops typing once the number is as long as that country allows
          // (10 digits after +234 for Nigeria)
          limitMaxLength
          className="phone-input-unified flex-1 flex items-center"
          id="phone-number"
          autoComplete="tel"
          numberInputProps={{
            className:
              'flex-1 min-w-0 px-3 py-2.5 border-0 text-base text-stone-900 placeholder:text-stone-400 bg-transparent focus:outline-none focus:ring-0',
            placeholder: '801 234 5678',
            onBlur: () => setTouched(true),
            inputMode: 'tel',
            maxLength: 20,
            // Only digits, spaces, + ( ) - can be typed. Letters or a pasted
            // email used to make the library drop Nigeria and the +234.
            onBeforeInput: (e: React.FormEvent<HTMLInputElement>) => {
              const data = (e.nativeEvent as InputEvent).data
              if (data && /[^\d\s+()-]/.test(data)) { e.preventDefault(); setTouched(true) }
            },
            onPaste: (e: React.ClipboardEvent<HTMLInputElement>) => {
              const text = e.clipboardData.getData('text')
              if (/[^\d\s+()-]/.test(text)) {
                e.preventDefault()
                const digits = text.replace(/[^\d+]/g, '')
                if (digits) handleChange((digits.startsWith('+') ? digits : '+234' + digits.replace(/^0+/, '')) as Value)
                setTouched(true)
              }
            },
          }}
        />
      </div>
      {invalid && (
        <p className="mt-1 text-xs text-red-500">
          That number doesn&apos;t look right. Nigerian numbers have 10 digits after +234, e.g. +234 801 234 5678.
        </p>
      )}
      <style jsx global>{`
        .phone-input-unified .PhoneInputCountry {
          padding-left: 0.875rem;
          margin-right: 0;
          border-right: 1px solid #ffe4e6;
          padding-right: 0.625rem;
        }
        .phone-input-unified .PhoneInputCountrySelect:focus + .PhoneInputCountryIcon {
          outline: none;
        }
      `}</style>
    </div>
  )
}
