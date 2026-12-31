// Renders the home-screen icons from public/app-icon.svg.
// sharp isn't a dependency (nothing in the build needs it), so install it for the run:
//   npm install --no-save sharp && npm run icons
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const publicFile = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url))
const svg = await readFile(publicFile('app-icon.svg'))
const render = (size) => sharp(svg, { density: 288 }).resize(size, size)

// Shown as-is by desktop browsers, so these get their own rounded corners.
for (const size of [192, 512]) {
  const corners = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * 0.22}"/></svg>`)
  const icon = await render(size).ensureAlpha().composite([{ input: corners, blend: 'dest-in' }]).png().toBuffer()
  await sharp(icon).toFile(publicFile(`icons/icon-${size}.png`))
}

// Android and iOS cut these to their own shape, so they fill the whole square.
await render(512).flatten({ background: '#081538' }).png().toFile(publicFile('icons/icon-maskable-512.png'))
await render(180).flatten({ background: '#081538' }).png().toFile(publicFile('apple-touch-icon.png'))

console.log('Icons written to public/.')
