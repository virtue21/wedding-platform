// Messages arrive in the address bar, so anyone can write them into a link.
// Only show the ones the app itself sends.
const KNOWN = new Set([
  'Too many attempts. Please wait a minute and try again.',
  'Too many attempts. Please wait a while and try again.',
  'Incorrect email or password.',
  'Please confirm your email address before signing in. Check your inbox.',
  'An account with this email already exists. Sign in instead.',
  'Please choose a stronger password (at least 8 characters).',
  'Please enter a valid email address.',
  'Something went wrong. Please try again.',
  'That link has expired or was already used. Please request a new one.',
  'We couldn’t verify that link. Please request a new one.',
  'You were signed out after a period of inactivity. Please sign in again.',
  'That URL slug is already taken. Please choose another.',
  'Could not save your details. Please try again.',
  'Could not upload that image. Please try again.',
  'No file selected',
  'Image must be under 5 MB',
  'That code was not right. Please sign in again.',
])

export const safeMessage = (m: string | undefined) => (m && KNOWN.has(m) ? m : null)
