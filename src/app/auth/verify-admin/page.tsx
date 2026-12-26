import { verifyAdminCode } from '../actions'

export const metadata = { title: 'Enter your code | NemiPlanner' }

export default function VerifyAdminPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-950 p-4">
      <form action={verifyAdminCode} className="w-full max-w-xs space-y-4 rounded-2xl bg-white p-6">
        <label htmlFor="code" className="block text-sm font-medium text-stone-700">
          Enter the 6-digit code from your authenticator app
        </label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus className="input" />
        <button type="submit" className="w-full rounded-lg bg-stone-900 py-3 text-sm font-semibold text-white">Continue</button>
      </form>
    </div>
  )
}
