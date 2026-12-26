import Link from 'next/link'

export const metadata = { title: 'Privacy policy | NemiPlanner' }

const SECTIONS: [string, string[]][] = [
  ['Who this covers', [
    'NemiPlanner helps couples run their wedding guest list, seating and gift registry. This policy covers couples who make an account and guests who use a couple’s wedding page.',
  ]],
  ['What we collect', [
    'Couples: names, email address, password (stored only in scrambled form), wedding details, photos and music you upload, and bank or wallet details you choose to show guests.',
    'Guests: name, phone number, email address, how you know the couple, wishes and photos you post, gifts you claim, and any payment receipt you upload.',
    'Everyone: basic technical data such as IP address, used to stop abuse, and usage statistics about which pages and buttons are used.',
  ]],
  ['Why we use it', [
    'To run the wedding page, keep the couple’s guest list, send invitations, reminders and thank-you emails about that wedding, take payment for plans, and keep the service secure.',
  ]],
  ['Who sees it', [
    'The couple sees what their guests submit. Anything posted on a public wishes or photo wall can be seen by anyone with the wedding link.',
    'We use service providers to run NemiPlanner: Supabase (database and files), Vercel (hosting), Resend (email), Paystack (payments), Mixpanel (usage statistics) and Google (photo backup to the couple’s Drive). Some of them store data outside Nigeria and the UK. We don’t sell your data.',
  ]],
  ['How long we keep it', [
    'We keep wedding data while the couple’s account is open. Ask us and we will delete it sooner, unless the law requires us to keep a record, for example of a payment.',
  ]],
  ['Your choices', [
    'You can ask to see, correct or delete your data, or object to how we use it, by emailing hello@nemiplanner.xyz. Guests can change or cancel their reply from the same browser they used. You can also complain to the Nigeria Data Protection Commission or, in the UK, the Information Commissioner’s Office.',
  ]],
]

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12 text-stone-700">
      <Link href="/" className="font-serif text-xl text-stone-800">NemiPlanner</Link>
      <h1 className="mt-8 font-serif text-3xl text-stone-800">Privacy policy</h1>
      <p className="mt-2 text-sm text-stone-500">Last updated 26 December 2026</p>
      {SECTIONS.map(([title, body]) => (
        <section key={title} className="mt-8">
          <h2 className="font-serif text-xl text-stone-800">{title}</h2>
          {body.map(p => <p key={p} className="mt-3 leading-relaxed">{p}</p>)}
        </section>
      ))}
    </main>
  )
}
