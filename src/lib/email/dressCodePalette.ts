// Turns a free-text dress code ("Garden formal · blush and emerald") into
// colours for the invite email. Only recognises colour words; anything it
// can't read falls back to a classic gold-on-ivory invitation palette.

const COLOURS: Record<string, string> = {
  // reds / pinks
  red: '#b91c1c', wine: '#722f37', burgundy: '#800020', maroon: '#6d1f2b', crimson: '#a4161a',
  ruby: '#9b111e', cherry: '#8e1b2f', rose: '#c2556f', pink: '#e48aa6', blush: '#e8b4b8',
  'dusty rose': '#c4878f', 'hot pink': '#d6337a', fuchsia: '#c026d3', magenta: '#b5179e',
  coral: '#e8735a', peach: '#f2b8a0', salmon: '#e9967a',
  // oranges / yellows / golds
  orange: '#e46a1b', 'burnt orange': '#c0562a', rust: '#a4492a', terracotta: '#c0643f',
  mustard: '#c99a2e', yellow: '#e8c547', gold: '#b08d57', champagne: '#d9c39a',
  bronze: '#8c6239', copper: '#b06a3b', amber: '#c98a1b',
  // greens
  green: '#2f7a4f', emerald: '#1f6f50', 'emerald green': '#1f6f50', sage: '#9caf88',
  olive: '#6b6e2f', mint: '#a8d5ba', 'forest green': '#2a4d34', teal: '#1f7a7a', jade: '#3a8a6e',
  // blues / purples
  blue: '#2f5d9b', navy: '#1f2f4f', 'navy blue': '#1f2f4f', 'royal blue': '#2b4bb0',
  'sky blue': '#8fbfe0', 'baby blue': '#a9c9e8', 'powder blue': '#b5cde3', cobalt: '#1f4fa0',
  turquoise: '#2bb3b1', aqua: '#4fc1c6',
  purple: '#6b3fa0', lilac: '#c3a6d8', lavender: '#b9a3d6', violet: '#7a4fb0', plum: '#6e3b5c',
  mauve: '#b08497', 'royal purple': '#5b2a86',
  // neutrals
  black: '#1c1917', white: '#f7f4ef', ivory: '#f6f0e3', cream: '#efe4cf', beige: '#d9c8ad',
  nude: '#d8b9a0', taupe: '#8b7d70', brown: '#6b4a32', chocolate: '#4e3226', tan: '#c19a6b',
  grey: '#8a8a8a', gray: '#8a8a8a', silver: '#b8b8b8', charcoal: '#36393f',
}

export type Palette = {
  accent: string      // buttons, date numeral, ornaments
  onAccent: string    // text colour on top of accent
  soft: string        // tinted card backgrounds
  swatches: string[]  // every colour found, for the dress-code chips
}

const DEFAULT: Palette = { accent: '#a9824f', onAccent: '#ffffff', soft: '#f7f1e6', swatches: [] }

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function mix(hex: string, withHex: string, amount: number) {
  const a = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  const b = [1, 3, 5].map(i => parseInt(withHex.slice(i, i + 2), 16))
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, '0')).join('')
}

export function paletteFromDressCode(dressCode: string | null | undefined): Palette {
  if (!dressCode) return DEFAULT
  const text = ` ${dressCode.toLowerCase().replace(/[^a-z\s]/g, ' ')} `
  // Longest names first so "navy blue" wins over "blue"
  const names = Object.keys(COLOURS).sort((a, b) => b.length - a.length)
  const found: { at: number; hex: string }[] = []
  let rest = text
  for (const n of names) {
    const idx = rest.indexOf(` ${n} `)
    if (idx >= 0) {
      found.push({ at: idx, hex: COLOURS[n] })
      rest = rest.slice(0, idx) + ' '.repeat(n.length + 2) + rest.slice(idx + n.length + 2)
    }
  }
  if (!found.length) return DEFAULT
  const swatches = found.sort((a, b) => a.at - b.at).map(f => f.hex)

  // Accent = the first colour dark enough to carry text; otherwise darken
  // the first one so buttons stay readable.
  const strong = swatches.find(h => luminance(h) < 0.35)
  const accent = strong ?? mix(swatches[0], '#000000', 0.35)
  const onAccent = luminance(accent) > 0.5 ? '#2b2420' : '#ffffff'
  // Soft background = the lightest colour, washed out further
  const lightest = [...swatches].sort((a, b) => luminance(b) - luminance(a))[0]
  const soft = mix(lightest, '#ffffff', 0.82)
  return { accent, onAccent, soft, swatches }
}
