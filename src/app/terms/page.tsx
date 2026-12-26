import Link from 'next/link'

export const metadata = { title: 'Terms of use | NemiPlanner' }

const SECTIONS: [string, string][] = [
  ['The service', 'NemiPlanner gives couples a wedding page, RSVP collection, guest list, seating and a gift registry. Guests use a couple’s page without an account.'],
  ['Your account', 'Keep your password safe. You are responsible for what is done with your account and for the accuracy of the details you publish, including bank details.'],
  ['Plans and payment', 'Paid plans are one-off payments processed by Paystack. For refunds, email hello@nemiplanner.xyz.'],
  ['Gifts', 'Money and gifts pass directly between guests and the couple. NemiPlanner doesn’t receive, hold or guarantee them. Check the account name before you send money.'],
  ['Acceptable use', 'Don’t post unlawful or abusive content, upload things you have no right to share, send spam through the service or try to break into it. We may remove content or close accounts that do.'],
  ['Availability', 'We work to keep NemiPlanner running but can’t promise it will never be interrupted. Keep your own copy of your guest list; you can export it at any time.'],
  ['Contact', 'hello@nemiplanner.xyz'],
]

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12 text-stone-700">
      <Link href="/" className="font-serif text-xl text-stone-800">NemiPlanner</Link>
      <h1 className="mt-8 font-serif text-3xl text-stone-800">Terms of use</h1>
      <p className="mt-2 text-sm text-stone-500">Last updated 26 December 2026</p>
      {SECTIONS.map(([title, body]) => (
        <section key={title} className="mt-8">
          <h2 className="font-serif text-xl text-stone-800">{title}</h2>
          <p className="mt-3 leading-relaxed">{body}</p>
        </section>
      ))}
      <p className="mt-10"><Link href="/privacy" className="underline">Privacy policy</Link></p>
    </main>
  )
}
