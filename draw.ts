import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const SITE = process.cwd()

if (!existsSync(join(SITE, 'lib/brand-art.ts'))) throw new Error('run it from the site/ of a ttheme checkout')

const { bannerSvg, notchSvg, socialSvg } = await import(`${SITE}/lib/brand-art.ts`)
const { fallback, themes } = await import(`${SITE}/lib/builtin.ts`)
const { raster } = await import(`${SITE}/lib/raster.ts`)
const { inMode } = await import(`${SITE}/lib/themes.ts`)
const { INK, WORDMARK, wordmarkSvg } = await import(`${SITE}/lib/wordmark.ts`)
const { mixOk } = await import(`${SITE}/../src/core/oklab.ts`)

const { APP, CENTER, GLYPH, glyphSvg, marksOf, pathOf, STROKES, tileBody } = await import(
  `${SITE}/../src/core/mark.ts`
)

type Theme = typeof fallback

type Raster = Awaited<ReturnType<typeof raster>>

const xml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const TAGLINE = 'Character terminal palettes'

const SLOPE = 0.7

const BACK = STROKES.find((stroke) => stroke.tone !== 0)

const WORD_TOP = -714

const WORD_BOTTOM = 11

const MARK_EM = 0.75

const GAP_EM = 0.3

function inksOf(theme: Theme): string[] {
  return marksOf(theme.background, theme.foreground, theme.cursor, theme.selectionBackground)
}

function svgOf(body: string, box: string, size?: { width: number; height: number }): string {
  const sized = size ? ` width="${size.width}" height="${size.height}"` : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${sized}>${body}</svg>`
}

function glyphOf(inks: readonly string[], back: number, transform = ''): string {
  const paths = STROKES.map((stroke) => {
    const faded = stroke === BACK && back < 1 ? ` stroke-opacity="${back}"` : ''

    return `<path d="${pathOf(stroke)}" stroke="${inks[stroke.tone]}" stroke-width="${stroke.width}"${faded}/>`
  })

  const placed = transform ? ` transform="${transform}"` : ''

  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"${placed}>${paths.join('')}</g>`
}

const MARK_BOX = `${GLYPH.x} ${GLYPH.y} ${GLYPH.width} ${GLYPH.height}`

function markBody(inks: readonly string[], back = 1): string {
  return glyphOf(inks, back)
}

const MARK_SCALE = (MARK_EM * 1000) / GLYPH.height

const WORD_LEFT = GLYPH.width * MARK_SCALE + GAP_EM * 1000

const MARK_TOP = -GAP_EM * 1000 - (MARK_EM * 1000) / 2

const LOCKUP_BOTTOM = Math.max(WORD_BOTTOM, MARK_TOP + MARK_EM * 1000)

const LOCKUP_BOX = `0 ${WORD_TOP} ${WORD_LEFT + INK.width} ${LOCKUP_BOTTOM - WORD_TOP}`

function lockupBody(inks: readonly string[], word: string, back = 1): string {
  const mark = glyphOf(inks, back, `translate(0 ${MARK_TOP}) scale(${MARK_SCALE}) translate(${-GLYPH.x} ${-GLYPH.y})`)

  return `${mark}<path transform="translate(${WORD_LEFT - INK.x} 0)" d="${WORDMARK}" fill="${word}"/>`
}

const WORDMARK_BOX = `${INK.x} ${WORD_TOP} ${INK.width} ${WORD_BOTTOM - WORD_TOP}`

function wordmarkBody(word: string): string {
  return `<path d="${WORDMARK}" fill="${word}"/>`
}

const TILE_BOX = '0 0 64 64'

function tileOf(theme: Theme): string {
  return tileBody(theme.background, mixOk(theme.background, theme.foreground, 0.22), inksOf(theme))
}

function avatarOf(ground: string, inks: readonly string[]): string {
  const placed = `translate(32 32) scale(${APP}) translate(${-CENTER[0]} ${-CENTER[1]})`

  return `<rect width="64" height="64" fill="${ground}"/>${glyphSvg(inks, placed)}`
}

function onCursor(theme: Theme): string {
  const ink = theme.background

  return avatarOf(theme.cursor, [ink, mixOk(ink, theme.cursor, 0.4), ink])
}

function fieldOf(theme: Theme, width: number, height: number, ground: number): string {
  const apex = ground + (SLOPE * height) / 2

  return `<rect width="${width}" height="${height}" fill="${theme.cursor}"/><path d="M0 0H${ground}L${apex} ${height / 2}L${ground} ${height}H0Z" fill="${theme.background}"/>`
}

function markIn(theme: Theme, size: number, x: number, y: number): string {
  const scale = size / GLYPH.height
  const placed = `translate(${x - (GLYPH.width * scale) / 2} ${y - size / 2}) scale(${scale}) translate(${-GLYPH.x} ${-GLYPH.y})`

  return glyphSvg(inksOf(theme), placed)
}

function xBannerSvg(kit: Raster, theme: Theme): string {
  const field = `<rect width="1500" height="500" fill="${theme.cursor}"/><path d="M0 0H560L735 250L560 500H0Z" fill="${theme.background}"/>`
  const mark = glyphSvg(inksOf(theme), 'translate(82.1 49.1) scale(5.41)')
  const word = wordmarkSvg(840, 300, 172, theme.background)
  const line = `<text x="846" y="370" font-family="${kit.family.ui}" font-size="30" font-weight="500" fill="${mixOk(theme.cursor, theme.background, 0.75)}">in your terminal</text>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="500" viewBox="0 0 1500 500">${field}${mark}${word}${line}</svg>`
}

function gravatarSvg(kit: Raster, theme: Theme): string {
  return notchSvg(kit, theme, {
    width: 1280,
    height: 288,
    ground: 440,
    word: 116,
    lines: [TAGLINE],
    line: 24,
    gap: 46,
  })
}

interface Named {
  height: number
  ground: number
  mark: number
  name: string
  line?: string
}

function namedSvg(kit: Raster, theme: Theme, { height, ground, mark, name, line }: Named): string {
  const width = 1280
  const apex = ground + (SLOPE * height) / 2
  const room = width - apex
  const { display, ui } = kit.family
  const size = kit.fit(name, display, 900, room - 96, 150)
  const small = line === undefined ? 0 : kit.fit(line, ui, 500, room - 96, 30)
  const middle = apex + room / 2 - 16

  const centered = (text: string, family: string, weight: number, em: number, y: number, fill: string) => {
    const ink = kit.ink(text, family, em, weight, 0)

    return `<text x="${middle - ink.width / 2 - ink.x}" y="${y}" font-family="${family}" font-size="${em}" font-weight="${weight}" fill="${fill}">${xml(text)}</text>`
  }

  const baseline = height / 2 + size * 0.36 - small
  const title = centered(name, display, 900, size, baseline, theme.background)

  const under =
    line === undefined
      ? ''
      : centered(line, ui, 500, small, baseline + small * 2.4, mixOk(theme.cursor, theme.background, 0.75))

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${fieldOf(theme, width, height, ground)}${markIn(theme, mark, (ground + (apex - ground) / 2) / 2, height / 2)}${title}${under}</svg>`
}

function linkSvg(kit: Raster, theme: Theme, name: string): string {
  return namedSvg(kit, theme, { height: 720, ground: 300, mark: 210, name })
}

function repoSvg(kit: Raster, theme: Theme, name: string, line: string): string {
  return namedSvg(kit, theme, { height: 640, ground: 300, mark: 196, name, line })
}

function paletteSvg(theme: Theme): string {
  const size = 1080

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${fieldOf(theme, size, size, 600)}${markIn(theme, 400, 420, size / 2)}</svg>`
}

const kit = await raster()
const dark = inMode(fallback, 'dark')
const light = inMode(fallback, 'light')
const FADED = 0.6

const VARIANTS = [
  { name: 'color-on-dark', inks: inksOf(dark), word: dark.foreground, back: 1 },
  { name: 'color-on-light', inks: inksOf(light), word: light.foreground, back: 1 },
  { name: 'black', inks: ['#000000', '#000000', '#000000'], word: '#000000', back: FADED },
  { name: 'white', inks: ['#ffffff', '#ffffff', '#ffffff'], word: '#ffffff', back: FADED },
]

function put(path: string, data: string | Buffer) {
  const file = join(import.meta.dir, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, data)
}

function both(path: string, body: string, box: string, height: number) {
  const [, , width = 0, tall = 1] = box.split(' ').map(Number)
  put(`${path}.svg`, `${svgOf(body, box)}\n`)
  put(`${path}.png`, kit.png(svgOf(body, box, { width: Math.round((height * width) / tall), height })))
}

for (const { name, inks, word, back } of VARIANTS) {
  both(`mark/${name}/ttheme-mark-${name}`, markBody(inks, back), MARK_BOX, 512)
  both(`lockup/${name}/ttheme-lockup-${name}`, lockupBody(inks, word, back), LOCKUP_BOX, 256)
  both(`wordmark/${name}/ttheme-wordmark-${name}`, wordmarkBody(word), WORDMARK_BOX, 256)
}

const SQUARES = [
  { path: 'tile/ttheme-tile-dark', body: tileOf(dark) },
  { path: 'tile/ttheme-tile-light', body: tileOf(light) },
  { path: 'avatar/ttheme-avatar-cursor', body: onCursor(dark) },
  { path: 'avatar/ttheme-avatar-dark', body: avatarOf(dark.background, inksOf(dark)) },
]

for (const { path, body } of SQUARES) both(path, body, TILE_BOX, 512)

const LINKS = [
  { path: 'site', name: 'Site' },
  { path: 'browse', name: 'Browse' },
  { path: 'github', name: 'GitHub' },
  { path: 'discord', name: 'Discord' },
  { path: 'x', name: 'X' },
]

const REPOS = [
  { name: 'marketplace', line: 'The palettes that come with ttheme' },
  { name: 'aninames', line: 'Anime names in every language' },
  { name: 'brand', line: 'Logos, colors and pictures' },
]

const WORN = ['hatsune-miku', 'megurine-luka', 'akemi-homura', 'kita-ikuyo'].map((name) => {
  const theme = themes.find((each) => each.subject?.endsWith(`/${name}`))

  if (!theme) throw new Error(`no built-in palette is called ${name}`)

  return { path: `palette/ttheme-palette-${name}.png`, svg: paletteSvg(inMode(theme, 'dark')) }
})

const PICTURES = [
  ...WORN,
  { path: 'social/ttheme-banner-dark.png', svg: bannerSvg(kit, dark) },
  { path: 'social/ttheme-banner-light.png', svg: bannerSvg(kit, light) },
  { path: 'social/ttheme-social.png', svg: socialSvg(kit, dark) },
  { path: 'social/ttheme-x-banner.png', svg: xBannerSvg(kit, dark) },
  { path: 'social/ttheme-gravatar-header.png', svg: gravatarSvg(kit, dark) },
  ...LINKS.map(({ path, name }) => ({ path: `link/ttheme-link-${path}.png`, svg: linkSvg(kit, dark, name) })),
  ...REPOS.map(({ name, line }) => ({ path: `social/ttheme-repo-${name}.png`, svg: repoSvg(kit, dark, name, line) })),
]

for (const { path, svg } of PICTURES) put(path, kit.png(svg))
