import { paletteFromDressCode } from './dressCodePalette'
import { mix } from './invitationEmail'

export interface GiftReminderData {
  guestName:     string
  brideName:     string
  groomName:     string
  weddingDate:   string   // ISO date string
  daysToGo:      number
  /** Unclaimed registry items; the email shows the first four. */
  items:         { name: string; price: string }[]
  accounts:      { bankName: string; accountNumber: string; accountName: string; currency?: string }[]
  registryUrl:   string
  coverImageUrl?: string | null
  dressCode?:    string | null
  assetBaseUrl?: string
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const SERIF = `Georgia,'Times New Roman',serif`
const SANS  = `'Helvetica Neue',Helvetica,Arial,sans-serif`
const SHOWN = 4

export function buildGiftReminderEmail(data: GiftReminderData): string {
  const { guestName, brideName, groomName, weddingDate, daysToGo, items, accounts, registryUrl, coverImageUrl } = data
  const base = (data.assetBaseUrl ?? 'https://nemiplanner.xyz').replace(/\/$/, '')
  const p = paletteFromDressCode(data.dressCode)
  const ink = '#2b2420'
  const muted = '#8a7f76'
  const paper = '#fffdf9'
  const hair = mix(p.accent, 0.65)
  const backdrop = mix(p.accent, 0.8)
  const tint = mix(p.accent, 0.92)
  const art = (kind: string) => `${base}/api/email-art/${kind}?c=${p.accent.slice(1)}&v=2`
  const date = new Date(weddingDate + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const countdown = daysToGo === 1 ? '1 day to go' : `${daysToGo} days to go`

  const ornament = `
    <table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto;">
      <tr>
        <td style="width:56px;vertical-align:middle;"><div style="height:0;border-top:1px solid ${hair};font-size:0;line-height:0;"></div></td>
        <td style="padding:0 12px;font-family:${SERIF};font-size:16px;color:${p.accent};line-height:1;">&#10086;</td>
        <td style="width:56px;vertical-align:middle;"><div style="height:0;border-top:1px solid ${hair};font-size:0;line-height:0;"></div></td>
      </tr>
    </table>`

  const label = (text: string) =>
    `<p style="margin:0 0 14px;font-family:${SANS};font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:${p.accent};">${text}</p>`

  const btn = (href: string, text: string, filled: boolean) => `
    <a href="${esc(href)}" style="display:inline-block;padding:13px 28px;border-radius:999px;
       font-family:${SANS};font-size:13px;font-weight:600;letter-spacing:0.06em;text-decoration:none;
       ${filled
         ? `background:${p.accent};color:${p.onAccent};border:1px solid ${p.accent};`
         : `background:transparent;color:${p.accent};border:1px solid ${p.accent};`}">${text}</a>`

  const itemRows = items.slice(0, SHOWN).map(i => `
    <tr>
      <td style="padding:14px 0;border-bottom:1px solid ${hair};text-align:left;font-family:${SERIF};font-size:17px;line-height:1.35;color:${ink};">${esc(i.name)}</td>
      <td style="padding:14px 0 14px 12px;border-bottom:1px solid ${hair};text-align:right;white-space:nowrap;font-family:${SANS};font-size:14px;font-weight:700;color:${p.accent};">${esc(i.price)}</td>
    </tr>`).join('')

  const accountBlocks = accounts.map((a, i) => `
    <div style="padding:${i ? '18px' : '0'} 0 0;">
      <p style="margin:0;font-family:${SANS};font-size:13px;color:${muted};">${esc(a.bankName)}${a.currency ? ` &middot; ${esc(a.currency)}` : ''}</p>
      <p style="margin:6px 0;font-family:${SERIF};font-size:30px;letter-spacing:0.08em;color:${ink};">${esc(a.accountNumber)}</p>
      <p style="margin:0;font-family:${SANS};font-size:13px;color:${ink};">${esc(a.accountName)}</p>
    </div>`).join('')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <title>${countdown}: a gift idea for ${esc(brideName)} &amp; ${esc(groomName)}</title>
</head>
<body style="margin:0;padding:0;background:${backdrop};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${backdrop};padding:28px 12px 40px;">
    <tr><td align="center">

      <p style="margin:0 0 6px;font-family:${SERIF};font-size:18px;letter-spacing:0.6em;color:${p.accent};">&#10047; &#10086; &#10047;</p>
      <p style="margin:0 0 20px;font-family:${SANS};font-size:11px;font-weight:700;letter-spacing:0.32em;text-transform:uppercase;color:${p.accent};">${countdown}</p>

      <table role="presentation" width="600" cellpadding="0" cellspacing="0"
             style="max-width:600px;width:100%;background:${paper};border:1px solid ${hair};">
        <tr><td style="height:6px;background:${p.accent};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:8px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${hair};">

            ${coverImageUrl ? `<tr><td style="padding:0 28px;">
              <img src="${esc(coverImageUrl)}" alt="${esc(brideName)} &amp; ${esc(groomName)}" width="544" style="display:block;width:100%;max-width:544px;height:auto;border-radius:6px;border:0;" />
            </td></tr>` : ''}

            <tr><td style="padding:32px 28px 30px;text-align:center;">
              <img src="${art('bells')}" alt="" width="140" style="display:block;margin:0 auto 14px;width:140px;height:auto;border:0;" />
              <p style="margin:0;font-family:${SERIF};font-size:38px;line-height:1.15;color:${ink};">${esc(brideName)} <span style="font-style:italic;color:${p.accent};">&amp;</span> ${esc(groomName)}</p>
              <p style="margin:6px 0 24px;font-family:${SERIF};font-style:italic;font-size:19px;color:${muted};">get married on ${date}</p>
              ${ornament}
              <p style="margin:26px 0 8px;font-family:${SERIF};font-style:italic;font-size:20px;color:${ink};">Dear ${esc(guestName)},</p>
              <p style="margin:0;font-family:${SANS};font-size:14px;line-height:1.8;color:${muted};">
                We&rsquo;re so glad you&rsquo;ll be celebrating with them. If you&rsquo;re still wondering what to give,${items.length ? ' here are some things from their registry that no one has picked yet.' : ' here&rsquo;s how to send them a cash gift.'}
              </p>
            </td></tr>

            ${items.length ? `
            <tr><td style="padding:30px 28px 30px;background:${tint};border-top:1px solid ${hair};text-align:center;">
              ${label('From their registry')}
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${itemRows}</table>
              ${items.length > SHOWN ? `<p style="margin:14px 0 0;"><a href="${esc(registryUrl)}" style="font-family:${SANS};font-size:13px;color:${p.accent};text-decoration:underline;">View more gifts (${items.length - SHOWN} more)</a></p>` : ''}
              <p style="margin:22px 0 12px;">${btn(registryUrl, 'Choose a gift', true)}</p>
              <p style="margin:0;font-family:${SANS};font-size:12px;line-height:1.6;color:${muted};">Picking it on the registry marks it as taken, so they don&rsquo;t get two of the same thing.</p>
            </td></tr>` : ''}

            ${accounts.length ? `
            <tr><td style="padding:30px 28px 30px;border-top:1px solid ${hair};text-align:center;">
              ${label('Prefer to send cash?')}
              ${accountBlocks}
              <p style="margin:14px 0 0;font-family:${SANS};font-size:12px;color:${muted};">Please check that the account name matches before you send.</p>
            </td></tr>` : ''}

            <tr><td style="padding:32px 28px 34px;border-top:1px solid ${hair};text-align:center;">
              ${ornament}
              <p style="margin:20px 0 0;font-family:${SERIF};font-style:italic;font-size:20px;line-height:1.6;color:${p.accent};">
                Your presence warms their hearts.<br />Your gift warms their home.
              </p>
            </td></tr>

          </table>
        </td></tr>
      </table>

      <p style="margin:18px 0 0;font-family:${SANS};font-size:11px;line-height:1.6;color:${muted};">
        You&rsquo;re receiving this because you RSVP&rsquo;d to ${esc(brideName)} &amp; ${esc(groomName)}&rsquo;s wedding.<br />
        Sent with <a href="https://nemiplanner.xyz" style="color:${muted};">NemiPlanner</a>
      </p>

    </td></tr>
  </table>
</body>
</html>`
}
