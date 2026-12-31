/** sw.js only exists in a production build (config/pwa.ts), so dev skips it. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    // Only the offline page depends on it, so a failure changes nothing else.
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

const RELOADED_AT_KEY = 'reloaded-for-update-at'

/**
 * An installed app can stay open for days. If a deploy happens meanwhile, the
 * page chunks it still expects no longer exist on the server, and the next
 * screen it opens would fail to load. Reload to pick up the new version.
 */
export function reloadWhenOutdated(): void {
  window.addEventListener('vite:preloadError', () => {
    if (!navigator.onLine) return
    // Once a minute at most, so a file that's really missing can't loop.
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT_KEY)) < 60_000) return
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()))
    window.location.reload()
  })
}
