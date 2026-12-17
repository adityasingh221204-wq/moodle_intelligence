/*
  SIT Zine brand mark — vector source for the app icon, favicons and header mark.
  Made By Aditya Singh

  One hand-drawn ink-zine square: black torn paper, a bone calendar with two
  binder rings and one red cell, and a big bone clock over its bottom-right
  corner with a red hand near 1 o'clock, a bone centre dot and three red burst
  marks. Halftone dots and rough ink grain. No text.
*/

const INK = '#0a0a0a'
const BONE = '#f2efe8'
const RED = '#e03131'

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a += 0x6d2b79f5
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A slightly wobbly rounded rectangle outline as a closed path. */
function roughRectPath(x, y, w, h, r, seed, wobble = 3.2) {
  const rand = rng(seed)
  const j = () => (rand() - 0.5) * 2 * wobble
  const pts = []
  const step = 26
  // top edge
  for (let px = x + r; px < x + w - r; px += step) pts.push([px + j() * 0.6, y + j()])
  // top-right corner
  pts.push([x + w - r * 0.3 + j() * 0.4, y + r * 0.3 + j() * 0.4])
  pts.push([x + w + j(), y + r + j() * 0.4])
  // right edge
  for (let py = y + r + step; py < y + h - r; py += step) pts.push([x + w + j(), py + j() * 0.6])
  // bottom-right corner
  pts.push([x + w - r * 0.3 + j() * 0.4, y + h - r * 0.3 + j() * 0.4])
  pts.push([x + w - r + j() * 0.4, y + h + j()])
  // bottom edge
  for (let px = x + w - r - step; px > x + r; px -= step) pts.push([px + j() * 0.6, y + h + j()])
  // bottom-left corner
  pts.push([x + r * 0.3 + j() * 0.4, y + h - r * 0.3 + j() * 0.4])
  pts.push([x + j(), y + h - r + j() * 0.4])
  // left edge
  for (let py = y + h - r - step; py > y + r; py -= step) pts.push([x + j(), py + j() * 0.6])
  // top-left corner
  pts.push([x + r * 0.3 + j() * 0.4, y + r * 0.3 + j() * 0.4])
  pts.push([x + r + j() * 0.4, y + j()])
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ') + ' Z'
}

/** A hand-drawn straight-ish line with a little pressure wobble. */
function roughLine(x1, y1, x2, y2, seed, wobble = 1.8, segments = 5) {
  const rand = rng(seed)
  const pts = [`M${(x1 + (rand() - 0.5) * wobble).toFixed(1)} ${(y1 + (rand() - 0.5) * wobble).toFixed(1)}`]
  for (let i = 1; i <= segments; i++) {
    const t = i / segments
    const px = x1 + (x2 - x1) * t + (rand() - 0.5) * wobble
    const py = y1 + (y2 - y1) * t + (rand() - 0.5) * wobble
    pts.push(`L${px.toFixed(1)} ${py.toFixed(1)}`)
  }
  return pts.join(' ')
}

/** Irregular circle for the clock face. */
function roughCircle(cx, cy, r, seed, wobble = 2.4, points = 36) {
  const rand = rng(seed)
  const pts = []
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2
    const rr = r + (rand() - 0.5) * 2 * wobble
    pts.push([cx + Math.cos(a) * rr + (rand() - 0.5) * wobble, cy + Math.sin(a) * rr + (rand() - 0.5) * wobble])
  }
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ') + ' Z'
}

/** Torn paper edge: a square with jagged tears at the corners and along the edges. */
function tornPaperPath(seed) {
  const rand = rng(seed)
  const j = (amp = 3) => (rand() - 0.5) * 2 * amp
  const S = 512
  const pts = []
  // top edge with a torn top-left corner notch and top-right tear
  pts.push([36, 10 + j(3)])
  pts.push([84, 7 + j(2)])
  for (let x = 130; x < S - 70; x += 34) pts.push([x + j(8), 6 + j(3.4)])
  pts.push([S - 46 + j(4), 9 + j(3)])
  pts.push([S - 26 + j(3), 30 + j(4)])
  pts.push([S - 12 + j(3), 64 + j(5)])
  // right edge
  for (let y = 108; y < S - 80; y += 32) pts.push([S - 7 + j(3.4), y + j(8)])
  pts.push([S - 12 + j(3), S - 52 + j(5)])
  pts.push([S - 34 + j(4), S - 26 + j(4)])
  pts.push([S - 70 + j(5), S - 10 + j(3)])
  // bottom edge
  for (let x = S - 118; x > 96; x -= 34) pts.push([x + j(8), S - 6 + j(3.6)])
  pts.push([74 + j(5), S - 10 + j(3)])
  pts.push([38 + j(4), S - 30 + j(4)])
  pts.push([22 + j(3), S - 68 + j(5)])
  // left edge
  for (let y = S - 120; y > 100; y -= 32) pts.push([7 + j(3.4), y + j(8)])
  pts.push([14 + j(3), 66 + j(5)])
  pts.push([38 + j(4), 34 + j(4)])
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ') + ' Z'
}

/** Halftone dot cluster: bigger dots near the origin, fading outward. */
function halftone(cx, cy, cols, rows, step, seed, color, opacity = 0.5) {
  const rand = rng(seed)
  let out = ''
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = cx + c * step + (rand() - 0.5) * 1.6
      const y = cy + r * step + (rand() - 0.5) * 1.6
      const fade = 1 - Math.hypot(c / cols, r / rows) * 0.85
      const rad = Math.max(0.7, step * 0.34 * fade + (rand() - 0.5) * 0.5)
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}" fill="${color}" opacity="${(opacity * (0.45 + fade * 0.55)).toFixed(2)}"/>`
    }
  }
  return out
}

/** Small ink flecks that give the bone paper a rough printed texture. */
function speckles(x, y, w, h, count, seed, color = INK, opacity = 0.5) {
  const rand = rng(seed)
  let out = ''
  for (let i = 0; i < count; i++) {
    const px = x + rand() * w
    const py = y + rand() * h
    const len = 1.2 + rand() * 4.5
    const ang = rand() * Math.PI
    out += `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + Math.cos(ang) * len).toFixed(1)}" y2="${(py + Math.sin(ang) * len).toFixed(1)}" stroke="${color}" stroke-width="${(0.8 + rand() * 1.1).toFixed(2)}" stroke-linecap="round" opacity="${(opacity * (0.35 + rand() * 0.65)).toFixed(2)}"/>`
  }
  return out
}

function calendarArt() {
  const rand = rng(41)
  // body
  const body = roughRectPath(66, 114, 252, 252, 16, 11, 3.6)
  let out = ''
  // soft ink drop shadow block behind the calendar
  out += `<path d="${roughRectPath(74, 122, 252, 252, 16, 12, 3.2)}" fill="${INK}" opacity="0.9"/>`
  out += `<path d="${body}" fill="${BONE}" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>`
  // second loose ink pass for a rough hand-printed edge
  out += `<path d="${roughRectPath(68, 116, 249, 249, 15, 13, 4.6)}" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" opacity="0.85"/>`
  // header band (ink) with bone binding strip
  out += `<path d="${roughLine(76, 178, 312, 176, 21, 2.4, 8)}" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`
  out += `<path d="${roughLine(86, 148, 298, 147, 22, 1.6, 6)}" stroke="${INK}" stroke-width="5.5" stroke-linecap="round" opacity="0.75"/>`
  // grid: 4 columns, 4 rows
  const left = 92
  const right = 296
  const top = 196
  const bottom = 344
  const cols = 4
  const rows = 4
  for (let c = 1; c < cols; c++) {
    const x = left + ((right - left) / cols) * c
    out += `<path d="${roughLine(x, top, x + (rand() - 0.5) * 4, bottom, 100 + c, 2.6, 6)}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`
  }
  for (let r = 1; r < rows; r++) {
    const y = top + ((bottom - top) / rows) * r
    out += `<path d="${roughLine(left, y, right, y + (rand() - 0.5) * 4, 200 + r, 2.6, 7)}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`
  }
  // one red cell: third column, second row
  const cw = (right - left) / cols
  const ch = (bottom - top) / rows
  const rx = left + cw * 2 + 5
  const ry = top + ch * 1 + 5
  out += `<path d="${roughRectPath(rx, ry, cw - 10, ch - 10, 5, 301, 2.6)}" fill="${RED}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`
  // rough print grain on the bone paper
  out += speckles(82, 190, 214, 160, 46, 55, INK, 0.5)
  out += speckles(78, 128, 228, 40, 16, 56, INK, 0.35)
  // binder rings: ink outline + bone metal loop
  for (const [i, cx] of [124, 260].entries()) {
    const seed = 400 + i
    const d = `M${cx - 2} 108 C${cx - 13} 84, ${cx - 4} 66, ${cx + 8} 70 C${cx + 21} 74, ${cx + 18} 96, ${cx + 6} 112`
    out += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="21" stroke-linecap="round"/>`
    out += `<path d="${d}" fill="none" stroke="${BONE}" stroke-width="11" stroke-linecap="round"/>`
    out += `<path d="M${cx - 4} 104 C${cx - 9} 88, ${cx - 3} 78, ${cx + 5} 80" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" opacity="0.55"/>`
    out += `<circle cx="${cx - 4}" cy="70" r="7" fill="${BONE}" stroke="${INK}" stroke-width="4"/>`
    void seed
  }
  return out
}

function clockArt() {
  const cx = 352
  const cy = 340
  const R = 116
  let out = ''
  // black halo so the clock reads cleanly over the calendar
  out += `<path d="${roughCircle(cx, cy, R + 10, 501, 2.8)}" fill="${INK}"/>`
  // bone face
  out += `<path d="${roughCircle(cx, cy, R, 502, 3)}" fill="${BONE}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>`
  // loose second outline for ink roughness
  out += `<path d="${roughCircle(cx, cy, R - 1, 503, 4.2)}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round" opacity="0.75"/>`
  // paper grain
  out += speckles(cx - R + 26, cy - R + 26, R * 2 - 52, R * 2 - 52, 34, 57, INK, 0.42)
  // 12 tick marks, rough
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const r1 = R - 16
    const r2 = i % 3 === 0 ? R - 34 : R - 27
    const x1 = cx + Math.sin(a) * r1
    const y1 = cy - Math.cos(a) * r1
    const x2 = cx + Math.sin(a) * r2
    const y2 = cy - Math.cos(a) * r2
    out += `<path d="${roughLine(x1, y1, x2, y2, 600 + i, 1.6, 2)}" stroke="${INK}" stroke-width="${i % 3 === 0 ? 8 : 6}" stroke-linecap="round"/>`
  }
  // inner ring
  out += `<path d="${roughCircle(cx, cy, R - 42, 504, 2.2, 28)}" fill="none" stroke="${INK}" stroke-width="3.4" opacity="0.55"/>`
  // hour hand (ink, short, toward 1)
  out += `<path d="${roughLine(cx + 2, cy - 2, cx + 22, cy - 40, 510, 2, 3)}" stroke="${INK}" stroke-width="11" stroke-linecap="round"/>`
  // red minute hand pointing around 1 o'clock (30° clockwise from 12)
  const a = (1 / 12) * Math.PI * 2
  const tipX = cx + Math.sin(a) * (R - 32)
  const tipY = cy - Math.cos(a) * (R - 32)
  out += `<path d="M${cx + 3} ${cy - 5} L${(cx + Math.sin(a) * 34).toFixed(1)} ${(cy - Math.cos(a) * 34).toFixed(1)}" stroke="${INK}" stroke-width="16" stroke-linecap="round" opacity="0.55"/>`
  out += `<path d="M${cx - 5} ${cy + 7} L${tipX.toFixed(1)} ${tipY.toFixed(1)}" stroke="${RED}" stroke-width="13" stroke-linecap="round"/>`
  // slight tail of the red hand
  out += `<path d="M${cx - 4} ${cy + 5} L${(cx - Math.sin(a) * 16).toFixed(1)} ${(cy + Math.cos(a) * 16).toFixed(1)}" stroke="${RED}" stroke-width="11" stroke-linecap="round"/>`
  // bone centre dot with an ink ring
  out += `<circle cx="${cx}" cy="${cy}" r="15" fill="${INK}"/>`
  out += `<circle cx="${cx}" cy="${cy}" r="9.5" fill="${BONE}"/>`
  // three red burst marks at the clock's upper right
  const bursts = [
    [452, 206, 30, -58],
    [477, 232, 28, -12],
    [470, 188, 24, -84],
  ]
  for (const [bx, by, len, deg] of bursts) {
    const rad = (deg * Math.PI) / 180
    out += `<path d="M${bx - Math.cos(rad) * len * 0.5} ${by - Math.sin(rad) * len * 0.5} L${bx + Math.cos(rad) * len * 0.5} ${by + Math.sin(rad) * len * 0.5}" stroke="${RED}" stroke-width="11" stroke-linecap="round"/>`
  }
  return out
}

/** The full mark group, drawn in a 0..512 space. `withBackground` adds the torn black square. */
export function markGroup() {
  return `${calendarArt()}${clockArt()}`
}

export function tornBackground() {
  let out = `<path d="${tornPaperPath(9)}" fill="${INK}"/>`
  // rough torn-paper grain on the black square
  out += speckles(24, 24, 464, 464, 90, 77, BONE, 0.16)
  // halftone clusters in the corners
  out += halftone(40, 380, 5, 5, 13, 801, BONE, 0.42)
  out += halftone(414, 44, 4, 4, 12, 802, BONE, 0.32)
  out += halftone(52, 52, 3, 3, 12, 803, RED, 0.5)
  return out
}

/**
 * Full icon SVG.
 * - size: pixel width/height
 * - background: draw the torn black paper square (false for transparent foregrounds)
 * - inset: scale the art down toward the centre (0.6 = middle 60% for Android adaptive icons)
 * - round: clip to a circle (legacy round launcher icon)
 */
export function iconSvg({ size = 512, background = true, inset = null, round = false, id = 'sit-zine' } = {}) {
  const art = markGroup()
  const artTransform = inset
    ? `transform="translate(256 256) scale(${inset}) translate(-268 -268)"`
    : ''
  const bg = background ? tornBackground() : ''
  const clip = round
    ? `<defs><clipPath id="${id}-clip"><circle cx="256" cy="256" r="256"/></clipPath></defs>`
    : ''
  const openClip = round ? `<g clip-path="url(#${id}-clip)">` : '<g>'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 256 256">
  ${clip}
  ${openClip}
    ${bg ? `<g transform="scale(0.5)">${bg}</g>` : ''}
    <g transform="scale(0.5)">
      <g ${artTransform}>${art}</g>
    </g>
  </g>
</svg>`
}
