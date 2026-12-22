import { paletteFromDressCode } from './dressCodePalette'
import { mix } from './invitationEmail'

export interface ThankYouData {
  guestName:     string
  brideName:     string
  groomName:     string
  weddingDate:   string   // ISO date string
  /** Wedding page, opened on its Moments tab. Omitted when the plan has no moments. */
  momentsUrl?:   string | null
  /** Registry, shown only when the couple has one. */
  registryUrl?:  string | null
  coverImageUrl?: string | null
  dressCode?:    string | null
  assetBaseUrl?: string
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const SERIF = `Georgia,'Times New Roman',serif`
const SANS  = `'Helvetica Neue',Helvetica,Arial,sans-serif`

export function buildThankYouEmail(data: ThankYouData): string {
  const { guestName, brideName, groomName, weddingDate, momentsUrl, registryUrl, coverImageUrl } = data
  const base = (data.assetBaseUrl ?? 'https://nemiplanner.xyz').replace(/\/$/, '')
  const p = paletteFromDressCode(data.dressCode)
  const ink = '#2b2420'
  const muted = '#8a7f76'
  const paper = '#fffdf9'
  const hair = mix(p.accent, 0.65)
  const backdrop = mix(p.accent, 0.8)
  const tint = mix(p.accent, 0.92)
  const art = (kind: string) => `${base}/api/email-art/${kind}?c=${p.accent.slice(1)}&v=2`
  const date = new Date(weddingDate + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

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

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <title>Thank you from ${esc(brideName)} &amp; ${esc(groomName)}</title>
</head>
<body style="margin:0;padding:0;background:${backdrop};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${backdrop};padding:28px 12px 40px;">
    <tr><td align="center">

      <p style="margin:0 0 6px;font-family:${SERIF};font-size:18px;letter-spacing:0.6em;color:${p.accent};">&#10047; &#10086; &#10047;</p>
      <p style="margin:0 0 20px;font-family:${SANS};font-size:11px;font-weight:700;letter-spacing:0.32em;text-transform:uppercase;color:${p.accent};">Thank you</p>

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
              <p style="margin:6px 0 24px;font-family:${SERIF};font-style:italic;font-size:19px;color:${muted};">${date}</p>
              ${ornament}
              <p style="margin:26px 0 8px;font-family:${SERIF};font-style:italic;font-size:20px;color:${ink};">Dear ${esc(guestName)},</p>
              <p style="margin:0;font-family:${SANS};font-size:14px;line-height:1.8;color:${muted};">
                Thank you for celebrating with us. Having you there made our day even more special, and we are so grateful for your love, your time and your kind wishes.
              </p>
            </td></tr>

            ${momentsUrl ? `
            <tr><td style="padding:30px 28px 30px;background:${tint};border-top:1px solid ${hair};text-align:center;">
              ${label('Share the moments')}
              <p style="margin:0 0 20px;font-family:${SANS};font-size:14px;line-height:1.8;color:${muted};">
                Did you take photos or videos of us on the day? We would love to see the day through your eyes. Add your favourite moments to our wedding page.
              </p>
              <p style="margin:0;">${btn(momentsUrl, 'Add your moments', true)}</p>
            </td></tr>` : ''}

            ${registryUrl ? `
            <tr><td style="padding:30px 28px 30px;border-top:1px solid ${hair};text-align:center;">
              ${label('Our registry is still open')}
              <p style="margin:0 0 20px;font-family:${SANS};font-size:14px;line-height:1.8;color:${muted};">
                If you have not had the chance to send a gift yet, or you picked something from the registry and have not completed it, you can still do so here. Thank you for thinking of us.
              </p>
              <p style="margin:0;">${btn(registryUrl, 'View the registry', false)}</p>
            </td></tr>` : ''}

            <tr><td style="padding:32px 28px 34px;border-top:1px solid ${hair};text-align:center;">
              ${ornament}
              <p style="margin:20px 0 0;font-family:${SERIF};font-style:italic;font-size:20px;line-height:1.6;color:${p.accent};">
                With all our love,<br />${esc(brideName)} &amp; ${esc(groomName)}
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
