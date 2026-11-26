import { paletteFromDressCode } from './dressCodePalette'

export interface InvitationLocation {
  label:    string
  time:     string | null
  name:     string | null
  address:  string | null
  lat:      number | null
  lng:      number | null
}

export interface InvitationEmailData {
  guestName:     string
  brideName:     string
  groomName:     string
  weddingDate:   string   // ISO date string, e.g. "2025-07-12"
  venueName:     string | null
  venueAddress:  string | null
  venueLat:      number | null
  venueLng:      number | null
  coverImageUrl: string | null
  weddingId:     string
  calendarUrl:   string
  /** All event locations (church, reception…). Falls back to venue* when empty. */
  locations?:    InvitationLocation[]
  dressCode?:    string | null
  guestPageUrl?: string | null
  /** Site origin used to load the decorative images (florals, bells). */
  assetBaseUrl?: string
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function dateParts(iso: string) {
  const d = new Date(iso + 'T12:00:00')
  return {
    weekday: d.toLocaleDateString('en-NG', { weekday: 'long' }),
    day:     String(d.getDate()),
    month:   d.toLocaleDateString('en-NG', { month: 'long' }),
    year:    String(d.getFullYear()),
  }
}

function mapUrl(l: { lat: number | null; lng: number | null; name: string | null; address: string | null }) {
  const q = l.lat && l.lng ? `${l.lat},${l.lng}` : [l.name, l.address].filter(Boolean).join(', ')
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null
}

// Gmail, Yahoo and Outlook ignore web fonts, so stick to Georgia — it
// looks the same in every inbox instead of differing per app.
const SERIF = `Georgia,'Times New Roman',serif`
const SANS  = `'Helvetica Neue',Helvetica,Arial,sans-serif`

export function buildInvitationEmail(data: InvitationEmailData): string {
  const { guestName, brideName, groomName, weddingDate, coverImageUrl, calendarUrl, dressCode, guestPageUrl } = data
  const base = (data.assetBaseUrl ?? 'https://nemiplanner.xyz').replace(/\/$/, '')
  const p = paletteFromDressCode(dressCode)
  const ink = '#2b2420'
  const muted = '#8a7f76'
  const paper = '#fffdf9'
  const hair = mix(p.accent, 0.65)
  const backdrop = mix(p.accent, 0.8)   // coloured page behind the card
  const tint = mix(p.accent, 0.92)      // panel behind date & venues
  const art = (kind: string) => `${base}/api/email-art/${kind}?c=${p.accent.slice(1)}&v=2`

  const { weekday, day, month, year } = dateParts(weddingDate)

  const locations: InvitationLocation[] = data.locations?.length
    ? data.locations
    : (data.venueName || data.venueAddress)
      ? [{ label: 'Venue', time: null, name: data.venueName, address: data.venueAddress, lat: data.venueLat, lng: data.venueLng }]
      : []
  const firstMap = locations.length ? mapUrl(locations[0]) : null

  // Full photo, as the couple cropped it in Setup — no fixed height, so
  // nothing gets cut off.
  const header = coverImageUrl
    ? `<tr><td style="padding:0 28px;">
         <img src="${esc(coverImageUrl)}" alt="${esc(brideName)} &amp; ${esc(groomName)}" width="544"
              style="display:block;width:100%;max-width:544px;height:auto;border-radius:6px;border:0;" />
       </td></tr>`
    : ''

  const ornament = `
    <table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto;">
      <tr>
        <td style="width:56px;vertical-align:middle;"><div style="height:0;border-top:1px solid ${hair};font-size:0;line-height:0;"></div></td>
        <td style="padding:0 12px;font-family:${SERIF};font-size:16px;color:${p.accent};line-height:1;">&#10086;</td>
        <td style="width:56px;vertical-align:middle;"><div style="height:0;border-top:1px solid ${hair};font-size:0;line-height:0;"></div></td>
      </tr>
    </table>`

  const locationRows = locations.map((l, i) => {
    const url = mapUrl(l)
    return `
      <tr><td style="padding:${i ? '22px' : '0'} 0 0;text-align:center;">
        <p style="margin:0 0 6px;font-family:${SANS};font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:${p.accent};">
          ${esc(l.label || 'Venue')}${l.time ? ` &nbsp;&middot;&nbsp; ${esc(l.time)}` : ''}
        </p>
        ${l.name ? `<p style="margin:0 0 4px;font-family:${SERIF};font-size:22px;line-height:1.25;color:${ink};">${esc(l.name)}</p>` : ''}
        ${l.address ? `<p style="margin:0 0 8px;font-family:${SANS};font-size:13px;line-height:1.5;color:${muted};">${esc(l.address)}</p>` : ''}
        ${url ? `<a href="${url}" style="font-family:${SANS};font-size:12px;color:${p.accent};text-decoration:underline;">View on map</a>` : ''}
      </td></tr>`
  }).join('')

  const swatches = p.swatches.length
    ? `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:10px auto 0;"><tr>
         ${p.swatches.slice(0, 5).map(h => `<td style="padding:0 4px;"><div style="width:22px;height:22px;border-radius:11px;background:${h};border:1px solid rgba(0,0,0,0.08);"></div></td>`).join('')}
       </tr></table>`
    : ''

  const btn = (href: string, label: string, filled: boolean) => `
    <a href="${href}" style="display:inline-block;padding:13px 28px;border-radius:999px;
       font-family:${SANS};font-size:13px;font-weight:600;letter-spacing:0.06em;text-decoration:none;
       ${filled
         ? `background:${p.accent};color:${p.onAccent};border:1px solid ${p.accent};`
         : `background:transparent;color:${p.accent};border:1px solid ${p.accent};`}">${label}</a>`

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <title>${esc(brideName)} &amp; ${esc(groomName)} — Wedding Invitation</title>
</head>
<body style="margin:0;padding:0;background:${backdrop};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${backdrop};padding:28px 12px 40px;">
    <tr><td align="center">

      <!-- Flourish above the card -->
      <p style="margin:0 0 6px;font-family:${SERIF};font-size:18px;letter-spacing:0.6em;color:${p.accent};">&#10047; &#10086; &#10047;</p>
      <p style="margin:0 0 20px;font-family:${SANS};font-size:11px;font-weight:700;letter-spacing:0.32em;text-transform:uppercase;color:${p.accent};">You&rsquo;re invited</p>

      <!-- Invitation card with a double hairline frame -->
      <table role="presentation" width="600" cellpadding="0" cellspacing="0"
             style="max-width:600px;width:100%;background:${paper};border:1px solid ${hair};">
        <tr><td style="height:6px;background:${p.accent};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:8px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${hair};">

            <tr><td style="padding:0;line-height:0;font-size:0;">
              <img src="${art('florals')}" alt="" width="582" style="display:block;width:100%;height:auto;border:0;" />
            </td></tr>

            ${header}

            <tr><td style="padding:32px 36px 0;text-align:center;">
              <img src="${art('bells')}" alt="" width="160" style="display:block;margin:0 auto 14px;width:160px;height:auto;border:0;" />
              <p style="margin:0 0 22px;font-family:${SANS};font-size:10px;font-weight:600;letter-spacing:0.3em;text-transform:uppercase;color:${muted};">
                Together with their families
              </p>
              <!-- Names framed by a floral sprig on each side -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
                <tr>
                  <td width="76" style="width:76px;vertical-align:middle;line-height:0;">
                    <img src="${art('sprig-left')}" alt="" width="76" style="display:block;width:76px;height:auto;border:0;" />
                  </td>
                  <td style="vertical-align:middle;text-align:center;padding:0 8px;">
                    <p style="margin:0;font-family:${SERIF};font-size:46px;line-height:1.05;color:${ink};">${esc(brideName)}</p>
                    <p style="margin:6px 0;font-family:${SERIF};font-style:italic;font-size:28px;line-height:1;color:${p.accent};">&amp;</p>
                    <p style="margin:0;font-family:${SERIF};font-size:46px;line-height:1.05;color:${ink};">${esc(groomName)}</p>
                  </td>
                  <td width="76" style="width:76px;vertical-align:middle;line-height:0;">
                    <img src="${art('sprig-right')}" alt="" width="76" style="display:block;width:76px;height:auto;border:0;" />
                  </td>
                </tr>
              </table>
              ${ornament}
              <p style="margin:28px 0 6px;font-family:${SERIF};font-style:italic;font-size:20px;color:${ink};">Dear ${esc(guestName)},</p>
              <p style="margin:0;font-family:${SANS};font-size:14px;line-height:1.8;color:${muted};">
                request the pleasure of your company<br />as they celebrate their marriage
              </p>
            </td></tr>

            <!-- Date, set like a printed invitation -->
            <tr><td style="padding:34px 36px 0;background:${tint};border-top:1px solid ${hair};">
              <table role="presentation" align="center" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="width:150px;text-align:right;padding-right:18px;border-top:1px solid ${hair};border-bottom:1px solid ${hair};">
                    <p style="margin:12px 0;font-family:${SANS};font-size:11px;font-weight:600;letter-spacing:0.24em;text-transform:uppercase;color:${ink};">${esc(weekday)}</p>
                  </td>
                  <td style="text-align:center;padding:0 6px;">
                    <p style="margin:0;font-family:${SERIF};font-size:56px;line-height:1;color:${p.accent};">${day}</p>
                  </td>
                  <td style="width:150px;text-align:left;padding-left:18px;border-top:1px solid ${hair};border-bottom:1px solid ${hair};">
                    <p style="margin:12px 0;font-family:${SANS};font-size:11px;font-weight:600;letter-spacing:0.24em;text-transform:uppercase;color:${ink};">${esc(month)} ${year}</p>
                  </td>
                </tr>
              </table>
            </td></tr>

            ${locations.length ? `
            <tr><td style="padding:34px 36px 0;background:${tint};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${locationRows}</table>
            </td></tr>` : ''}

            ${dressCode ? `
            <tr><td style="padding:30px 36px 0;background:${tint};text-align:center;">
              <p style="margin:0 0 6px;font-family:${SANS};font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:${p.accent};">Dress code</p>
              <p style="margin:0;font-family:${SERIF};font-style:italic;font-size:19px;color:${ink};">${esc(dressCode)}</p>
              ${swatches}
            </td></tr>` : ''}

            <tr><td style="height:32px;background:${tint};border-bottom:1px solid ${hair};font-size:0;line-height:0;">&nbsp;</td></tr>

            <tr><td style="padding:36px 36px 0;text-align:center;">
              ${btn(calendarUrl, 'Save the date', true)}
              ${firstMap ? `<span style="display:inline-block;width:10px;"></span>${btn(firstMap, 'Get directions', false)}` : ''}
            </td></tr>

            ${guestPageUrl ? `
            <tr><td style="padding:18px 36px 0;text-align:center;">
              <a href="${esc(guestPageUrl)}" style="font-family:${SANS};font-size:12px;color:${muted};text-decoration:underline;">Visit our wedding page</a>
            </td></tr>` : ''}

            <tr><td style="padding:36px 36px 34px;text-align:center;">
              ${ornament}
              <p style="margin:20px 0 0;font-family:${SERIF};font-style:italic;font-size:17px;color:${muted};">
                We can&rsquo;t wait to celebrate with you.
              </p>
            </td></tr>
            <tr><td style="padding:0;line-height:0;font-size:0;">
              <img src="${art('florals-bottom')}" alt="" width="582" style="display:block;width:100%;height:auto;border:0;" />
            </td></tr>

          </table>
        </td></tr>
      </table>

      <p style="margin:18px 0 0;font-family:${SANS};font-size:11px;color:${muted};">
        Sent with <a href="https://nemiplanner.xyz" style="color:${muted};">NemiPlanner</a>
      </p>

    </td></tr>
  </table>
</body>
</html>`
}

// Lighten a hex colour toward white by `amount` (0–1)
function mix(hex: string, amount: number) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  return '#' + c.map(v => Math.round(v + (255 - v) * amount).toString(16).padStart(2, '0')).join('')
}
