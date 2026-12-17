/* Made By Aditya Singh */
/*
  Draw the SIT Zine brand marks from one vector source (scripts/brand-icon.mjs):
  Android launcher icons at every density, adaptive foreground, splash screens,
  and the web icons (SVG, 512 PNG, 180 apple-touch, 32 PNG and ICO).

    node scripts/make-android-assets.mjs

  Run it after `npx cap add android`, or whenever the brand changes, then
  rebuild the APK. Requires the `sharp` package.
  Made By Aditya Singh
*/
import { access, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { iconSvg, markGroup, tornBackground } from './brand-icon.mjs'

const RES = 'android/app/src/main/res'
const SPLASH_BG = '#0a0a0a'
const SPLASH_RED = '#e03131'
const PAPER = '#f2efe8'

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

/** Transparent adaptive foreground: the mark sits in the middle 60% of the canvas. */
export function foregroundSvg(size = 432) {
  return iconSvg({ size, background: false, inset: 0.6, id: 'sit-zine-fg' }).replace(/viewBox="0 0 256 256"/, 'viewBox="0 0 256 256"')
}

function splash(width, height) {
  const unit = Math.min(width, height)
  const tile = unit * 0.34
  const text = unit * 0.06
  const cx = width / 2
  const cy = height / 2
  const markScale = tile / 512
  // Ink zine splash: near-black paper, the Zine calendar-clock mark, bone type, one red block.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${SPLASH_BG}"/>
  <g transform="translate(${cx - tile / 2} ${cy - tile * 0.86}) scale(${markScale})">
    ${tornBackground()}
    ${markGroup()}
  </g>
  <text x="${cx}" y="${cy + tile * 0.48}" text-anchor="middle"
        font-family="${FONT}" font-size="${text * 1.55}" letter-spacing="${text * 0.04}"
        fill="${PAPER}">SIT ZINE</text>
  <text x="${cx}" y="${cy + tile * 0.48 + text * 1.5}" text-anchor="middle"
        font-family="${BODY}" font-size="${text * 0.58}" letter-spacing="${text * 0.08}" fill="${SPLASH_RED}">INK EDITION / V2.3</text>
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

/** Minimal ICO container with PNG payloads (valid since Windows Vista). */
function icoFromPngs(entries) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(entries.length, 4)
  const dir = Buffer.alloc(16 * entries.length)
  let offset = 6 + dir.length
  entries.forEach((entry, i) => {
    const base = i * 16
    dir.writeUInt8(entry.size >= 256 ? 0 : entry.size, base)
    dir.writeUInt8(entry.size >= 256 ? 0 : entry.size, base + 1)
    dir.writeUInt8(0, base + 2)
    dir.writeUInt8(0, base + 3)
    dir.writeUInt16LE(1, base + 4)
    dir.writeUInt16LE(32, base + 6)
    dir.writeUInt32LE(entry.png.length, base + 8)
    dir.writeUInt32LE(offset, base + 12)
    offset += entry.png.length
  })
  return Buffer.concat([header, dir, ...entries.map((entry) => entry.png)])
}

async function main() {
  // 1. Web icons + the vector source. The header mark uses /icon.svg.
  const iconSource = iconSvg({ size: 512 })
  await writeFile('public/icon.svg', iconSource)
  await writeFile('public/favicon.svg', iconSource)
  await writeSvg(iconSource, 'public/icon-512.png')
  await writeSvg(iconSvg({ size: 192, id: 'fav192' }), 'public/icon-192.png')
  await writeSvg(iconSvg({ size: 512, id: 'fav512' }), 'public/favicon-512.png')
  await writeSvg(iconSvg({ size: 180, id: 'apple' }), 'public/apple-touch-icon.png')
  await writeSvg(iconSvg({ size: 32, id: 'fav32' }), 'public/favicon-32.png')

  const icoSizes = [16, 32, 48]
  const icoEntries = []
  for (const size of icoSizes) {
    const png = await sharp(Buffer.from(iconSvg({ size, id: `ico${size}` }))).png().toBuffer()
    icoEntries.push({ size, png })
  }
  await writeFile('public/favicon.ico', icoFromPngs(icoEntries))

  // 2. Android launcher icons at all densities: legacy square, round, adaptive foreground.
  for (const [density, factor] of Object.entries(densities)) {
    const legacy = Math.round(48 * factor)
    const fg = Math.round(108 * factor)
    await writeSvg(iconSvg({ size: legacy, id: `launch-${density}` }), `${RES}/mipmap-${density}/ic_launcher.png`)
    await writeSvg(
      iconSvg({ size: legacy, round: true, id: `round-${density}` }),
      `${RES}/mipmap-${density}/ic_launcher_round.png`,
    )
    await writeSvg(foregroundSvg(fg), `${RES}/mipmap-${density}/ic_launcher_foreground.png`)
  }

  // 3. Splash screens, portrait and landscape, for every density.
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

  // 4. Adaptive icon background colour and launch theme colour.
  await writeFile(
    `${RES}/values/ic_launcher_background.xml`,
    `<?xml version="1.0" encoding="utf-8"?>
<!-- Made By Aditya Singh -->
<resources>
    <color name="ic_launcher_background">${SPLASH_BG}</color>
</resources>
`,
  )
  console.log('SIT Zine icons, favicons, Android launcher icons and splash assets written.')
}

await main()
