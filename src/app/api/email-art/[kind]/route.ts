import sharp from 'sharp'

// Decorative PNGs for the invitation email (florals, wedding bells), drawn
// in the couple's dress-code colour. Email apps block SVG, so we render
// the SVG to PNG here and let inboxes cache it.

const HEX = /^[0-9a-f]{6}$/i

function shade(hex: string, toward: string, amt: number) {
  const a = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16))
  const b = [0, 2, 4].map(i => parseInt(toward.slice(i, i + 2), 16))
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * amt).toString(16).padStart(2, '0')).join('')
}

function flower(x: number, y: number, r: number, petal: string, centre: string, rot = 0, n = 6) {
  const petals = Array.from({ length: n }, (_, i) =>
    `<ellipse cx="0" cy="${-r * 0.55}" rx="${r * 0.42}" ry="${r * 0.6}" fill="${petal}" transform="rotate(${(360 / n) * i})"/>`
  ).join('')
  return `<g transform="translate(${x} ${y}) rotate(${rot})">${petals}
    <circle r="${r * 0.28}" fill="${centre}"/><circle r="${r * 0.12}" fill="#fff" opacity=".5"/></g>`
}

function bud(x: number, y: number, r: number, fill: string, rot: number) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})">
    <ellipse rx="${r * 0.55}" ry="${r}" fill="${fill}"/>
    <path d="M ${-r * 0.55} ${r * 0.2} Q 0 ${r * 1.5} ${r * 0.55} ${r * 0.2}" fill="#7f9a76"/></g>`
}

function leaf(x: number, y: number, len: number, rot: number, fill = '#8aa682') {
  return `<g transform="translate(${x} ${y}) rotate(${rot})">
    <path d="M0 0 Q ${len * 0.5} ${-len * 0.32} ${len} 0 Q ${len * 0.5} ${len * 0.32} 0 0 Z" fill="${fill}"/>
    <path d="M0 0 L ${len * 0.9} 0" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/></g>`
}

// A floral spray anchored in the top-left corner; mirrored for the right.
function spray(c: string) {
  const deep = c
  const mid = shade(c.slice(1), 'ffffff', 0.35)
  const pale = shade(c.slice(1), 'ffffff', 0.7)
  const gold = '#d9b36c'
  return `
    <path d="M -10 30 C 80 40, 150 70, 230 130" stroke="#7f9a76" stroke-width="3" fill="none"/>
    <path d="M 20 -10 C 40 70, 70 140, 90 210" stroke="#7f9a76" stroke-width="3" fill="none"/>
    ${leaf(60, 38, 46, -20)}${leaf(120, 62, 52, 15, '#9db594')}${leaf(180, 96, 44, -30)}
    ${leaf(36, 70, 48, 95)}${leaf(55, 130, 50, 60, '#9db594')}${leaf(80, 180, 40, 110)}
    ${leaf(150, 92, 40, 120, '#9db594')}${leaf(210, 120, 36, 40)}
    ${flower(48, 46, 46, deep, gold, 10)}
    ${flower(112, 78, 34, mid, gold, 30, 5)}
    ${flower(52, 118, 30, pale, gold, 0)}
    ${flower(170, 104, 24, pale, gold, 20, 5)}
    ${flower(86, 170, 22, mid, gold, 40)}
    ${bud(226, 134, 10, mid, -50)}${bud(96, 214, 9, deep, 20)}${bud(140, 40, 8, pale, -70)}
    <circle cx="200" cy="70" r="4" fill="${gold}"/><circle cx="30" cy="190" r="4" fill="${gold}"/>
    <circle cx="150" cy="140" r="3" fill="${pale}"/>`
}

function florals(c: string, flip = false) {
  // 1200x400 banner: sprays in both corners (top, or bottom when flipped)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400" viewBox="0 0 1200 400">
    <g transform="${flip ? 'translate(0 400) scale(1 -1)' : ''}">
      <g transform="scale(1.8)">${spray(c)}</g>
      <g transform="translate(1200 0) scale(-1.8 1.8)">${spray(c)}</g>
    </g>
  </svg>`
}

function bell(c: string) {
  const light = shade(c.slice(1), 'ffffff', 0.45)
  return `<path d="M -32 46 C -32 6 -24 -34 0 -34 C 24 -34 32 6 32 46 L 40 56 L -40 56 Z" fill="${c}"/>
    <path d="M -22 40 C -22 6 -16 -24 -2 -28" stroke="${light}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
    <circle cx="0" cy="62" r="8" fill="#d9b36c"/>`
}

function bells(c: string) {
  const ribbon = shade(c.slice(1), 'ffffff', 0.3)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
    <g transform="translate(118 120) rotate(-16)">${bell(c)}</g>
    <g transform="translate(202 120) rotate(16)">${bell(c)}</g>
    <!-- bow -->
    <path d="M160 70 C 120 40, 110 90, 160 74 Z" fill="${ribbon}"/>
    <path d="M160 70 C 200 40, 210 90, 160 74 Z" fill="${ribbon}"/>
    <path d="M158 74 C 150 100, 140 118, 128 130" stroke="${ribbon}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M162 74 C 170 100, 180 118, 192 130" stroke="${ribbon}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <circle cx="160" cy="72" r="9" fill="${c}"/>
    ${leaf(120, 64, 34, 200)}${leaf(200, 64, 34, -20)}
    ${flower(96, 72, 14, ribbon, '#d9b36c')}${flower(224, 72, 14, ribbon, '#d9b36c')}
  </svg>`
}

// Tall branch that runs down the side of the couple's names.
function sprig(c: string, mirror = false) {
  const mid = shade(c.slice(1), 'ffffff', 0.35)
  const pale = shade(c.slice(1), 'ffffff', 0.7)
  const gold = '#d9b36c'
  const body = `
    <path d="M 70 10 C 40 120, 110 220, 60 330 C 40 380, 60 420, 80 450" stroke="#7f9a76" stroke-width="3" fill="none"/>
    ${leaf(64, 40, 44, 200)}${leaf(70, 70, 46, -20, '#9db594')}
    ${leaf(76, 140, 46, 200, '#9db594')}${leaf(84, 170, 44, -10)}
    ${leaf(80, 250, 46, 190)}${leaf(78, 280, 42, -25, '#9db594')}
    ${leaf(58, 360, 44, 200, '#9db594')}${leaf(62, 390, 40, -15)}
    ${flower(66, 105, 30, c, gold, 15)}
    ${flower(86, 215, 24, mid, gold, 0, 5)}
    ${flower(64, 320, 28, pale, gold, 25)}
    ${bud(78, 18, 10, mid, 10)}${bud(84, 438, 9, c, 170)}
    <circle cx="40" cy="160" r="4" fill="${gold}"/><circle cx="110" cy="290" r="4" fill="${gold}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="460" viewBox="0 0 150 460">
    <g transform="${mirror ? 'translate(150 0) scale(-1 1)' : ''}">${body}</g></svg>`
}

export async function GET(req: Request, { params }: { params: { kind: string } }) {
  const c = new URL(req.url).searchParams.get('c') ?? 'a9824f'
  const colour = '#' + (HEX.test(c) ? c : 'a9824f')
  const svg = params.kind === 'bells' ? bells(colour) : params.kind === 'florals' ? florals(colour)
    : params.kind === 'florals-bottom' ? florals(colour, true)
    : params.kind === 'sprig-left' ? sprig(colour)
    : params.kind === 'sprig-right' ? sprig(colour, true) : null
  if (!svg) return new Response('Not found', { status: 404 })

  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer()
  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
