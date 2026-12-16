/*
  Draw the SIT launcher icon and the splash screens from one SVG mark.

    node scripts/make-android-assets.mjs

  Run it after `npx cap add android`, or whenever the brand changes, then
  rebuild the APK. Requires the `sharp` package (already in node_modules).
*/
import { access, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const RES = 'android/app/src/main/res'
const INK = '#14130F'
const LIME = '#D8FF4F'
const PAPER = '#f2efe8'
const SPLASH_BG = '#0a0a0a'
const SPLASH_RED = '#e03131'

const FONT = 'Archivo Black, Inter, sans-serif'
const BODY = 'Inter, sans-serif'

// sharp draws text through pango, which needs a fontconfig file. The two brand
// fonts live in .brand-fonts so the VM can render the wordmark without root.
const fontsConf = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.brand-fonts', 'fonts.conf')
try {
  await access(fontsConf)
  process.env.FONTCONFIG_FILE = fontsConf
} catch {
  /* host fonts are fine when the local ones are absent */
}
const sharp = (await import('sharp')).default

/** The wordmark, centred in a square of `size`. `scale` is the share of the square it fills. */
function mark(size, { background = INK, color = LIME, scale = 0.5, radius = 0.2 } = {}) {
  const box = size
  const outerRadius = Math.round(size * radius)
  const text = size * scale
  const barWidth = size * scale * 0.36
  const barY = size * 0.5 + text * 0.6
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="0 0 ${box} ${box}">
  <rect width="${box}" height="${box}" rx="${outerRadius}" fill="${background}"/>
  <text x="${box / 2}" y="${box / 2}" text-anchor="middle" dominant-baseline="central"
        font-family="${FONT}" font-size="${text}" letter-spacing="0"
        fill="${color}">SIT</text>
  <rect x="${(box - barWidth) / 2}" y="${barY}" width="${barWidth}" height="${Math.max(2, size * 0.045)}" rx="${size * 0.02}" fill="${color}" opacity="0.85"/>
</svg>`
}

/** Transparent foreground for the adaptive icon: art inside the 66% safe zone. */
function foreground(size = 432) {
  const text = size * 0.24
  const barWidth = size * 0.1
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <text x="${size / 2}" y="${size * 0.49}" text-anchor="middle" dominant-baseline="central"
        font-family="${FONT}" font-size="${text}" letter-spacing="${-text * 0.02}"
        fill="${LIME}">SIT</text>
  <rect x="${(size - barWidth) / 2}" y="${size * 0.63}" width="${barWidth}" height="${size * 0.018}" rx="${size * 0.01}" fill="${LIME}" opacity="0.85"/>
</svg>`
}

function splash(width, height) {
  const unit = Math.min(width, height)
  const tile = unit * 0.24
  const text = unit * 0.045
  const cx = width / 2
  const cy = height / 2
  // Ink zine splash: near-black paper, bone type, one red block. Icons stay as they are.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${SPLASH_BG}"/>
  <rect x="${cx - tile / 2}" y="${cy - tile * 0.9}" width="${tile}" height="${tile}" rx="0" fill="${SPLASH_RED}"/>
  <text x="${cx}" y="${cy - tile * 0.38}" text-anchor="middle" dominant-baseline="central"
        font-family="${FONT}" font-size="${tile * 0.34}" letter-spacing="0"
        fill="${PAPER}">SIT</text>
  <text x="${cx}" y="${cy + tile * 0.42}" text-anchor="middle"
        font-family="${FONT}" font-size="${text * 1.25}" letter-spacing="${text * 0.08}"
        fill="${PAPER}">SIT INTELLIGENCE</text>
  <text x="${cx}" y="${cy + tile * 0.42 + text * 1.7}" text-anchor="middle"
        font-family="${BODY}" font-size="${text * 0.68}" letter-spacing="${text * 0.05}" fill="${SPLASH_RED}">INK EDITION / V2.0</text>
</svg>`
}

const densities = {
  mdpi: 1,
  hdpi: 1.5,
  xhdpi: 2,
  xxhdpi: 3,
  xxxhdpi: 4,
}

async function writeSvg(svg, target) {
  await mkdir(path.dirname(target), { recursive: true })
  await sharp(Buffer.from(svg)).png().toFile(target)
}

async function main() {
  // Launcher icons, legacy square and round, plus the adaptive foreground.
  for (const [density, factor] of Object.entries(densities)) {
    const size = Math.round(48 * factor)
    await writeSvg(mark(size), `${RES}/mipmap-${density}/ic_launcher.png`)
    const round = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <defs><clipPath id="c"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></clipPath></defs>
      <g clip-path="url(#c)">${mark(size, { radius: 0.5 }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
    </svg>`
    await writeSvg(round, `${RES}/mipmap-${density}/ic_launcher_round.png`)
    await writeSvg(foreground(Math.round(108 * factor)), `${RES}/mipmap-${density}/ic_launcher_foreground.png`)
  }

  // Splash screens, portrait and landscape, for every density.
  const splashSizes = {
    'port-mdpi': [320, 480],
    'port-hdpi': [480, 800],
    'port-xhdpi': [720, 1280],
    'port-xxhdpi': [960, 1600],
    'port-xxxhdpi': [1280, 1920],
    'land-mdpi': [480, 320],
    'land-hdpi': [800, 480],
    'land-xhdpi': [1280, 720],
    'land-xxhdpi': [1600, 960],
    'land-xxxhdpi': [1920, 1280],
  }
  for (const [name, [width, height]] of Object.entries(splashSizes)) {
    await writeSvg(splash(width, height), `${RES}/drawable-${name}/splash.png`)
  }
  await writeSvg(splash(960, 640), `${RES}/drawable/splash.png`)

  // Adaptive icon background and the launch theme colour.
  await writeFile(
    `${RES}/values/ic_launcher_background.xml`,
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${INK}</color>
</resources>
`,
  )
  console.log('Android icon and splash assets written to', RES)
}

await main()
