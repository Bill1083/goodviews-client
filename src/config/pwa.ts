/**
 * The files that make the site installable as a home-screen app. The brand
 * plugin in vite.config.ts writes them into dist/, so (like brand.ts) keep
 * this free of browser-only code.
 */
import { BRAND } from './brand'

/** site.webmanifest: the installed app's name, icon and how it opens. */
export function webManifest(): string {
  return `${JSON.stringify(
    {
      // Fixed, so the installed app keeps its identity if start_url changes.
      id: '/',
      name: BRAND.name,
      short_name: BRAND.name,
      description: BRAND.description,
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: BRAND.backgroundColor,
      theme_color: BRAND.themeColor,
      categories: ['entertainment'],
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2,
  )}\n`
}

/** The name as HTML text: one like "This & That" needs its & escaped. */
const NAME_HTML = BRAND.name.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** offline.html: what opens when there's no connection. An installed app has
 *  no browser around it, so without this the screen would just be blank.
 *  Self-contained, because nothing else can be fetched at that point. */
export function offlineHtml(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex" />
    <meta name="theme-color" content="${BRAND.themeColor}" />
    <title>You're offline | ${NAME_HTML}</title>
    <style>
      body { margin: 0; min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 24px; box-sizing: border-box; background: ${BRAND.backgroundColor}; color: #d5d8e0; font-family: "Source Sans 3", system-ui, sans-serif; text-align: center; }
      h1 { margin: 0; font-size: 28px; color: #fff; }
      p { margin: 0; max-width: 22rem; line-height: 1.5; }
      a { margin-top: 12px; padding: 12px 28px; border-radius: 999px; background: #0070bb; color: #fff; font-weight: 600; text-decoration: none; }
    </style>
  </head>
  <body>
    <h1>You're offline</h1>
    <p>${NAME_HTML} needs an internet connection. Check yours, then try again.</p>
    <a href="">Try again</a>
  </body>
</html>
`
}

/** A short fingerprint of a string (djb2), for naming a cache after its contents. */
function fingerprint(text: string): string {
  let hash = 5381
  for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0
  return hash.toString(36)
}

/**
 * sw.js: the service worker. It does one thing, which is to show the offline
 * page when a page can't be loaded.
 *
 * It deliberately never caches the app itself. Pages always come from the
 * network, so an installed app opens on the newest deploy instead of being
 * stuck on an old one. API responses are private to the member and are never
 * stored either.
 */
export function serviceWorkerJs(): string {
  return `const PREFIX = 'offline-'
const CACHE = PREFIX + '${fingerprint(offlineHtml())}'
const OFFLINE_URL = '/offline.html'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return
  event.respondWith(
    fetch(event.request).catch(async () => (await caches.match(OFFLINE_URL)) ?? Response.error()),
  )
})
`
}
