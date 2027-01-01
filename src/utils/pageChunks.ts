/** The signed-in pages, each in its own file that loads when it's first needed. */
export const loadDiscoverPage = () => import('../features/discover/DiscoverPage')
export const loadMyMoviesPage = () => import('../pages/MyMoviesPage')
export const loadProfilePage = () => import('../features/profile/ProfilePage')

const MAIN_TABS: Record<string, () => Promise<unknown>> = {
  '/': loadDiscoverPage,
  '/my-movies': loadMyMoviesPage,
  '/profile': loadProfilePage,
}

/** Whether this browser has a saved sign-in. It may have expired: this only
 *  decides what's worth downloading early, never what someone may see. */
function hasSavedSignIn(): boolean {
  try {
    return Object.keys(localStorage).some((key) => /^sb-.+-auth-token$/.test(key))
  } catch {
    return false
  }
}

/** Starts downloading the page a returning member is opening straight away,
 *  rather than once their sign-in and profile have been checked. */
export function preloadCurrentPage(): void {
  if (hasSavedSignIn()) void MAIN_TABS[window.location.pathname]?.().catch(() => {})
}

/** Fetches the other main tabs while nothing else is going on, so switching
 *  between them doesn't wait on the network. */
export function preloadOtherTabs(): void {
  const load = () => {
    for (const loadPage of Object.values(MAIN_TABS)) void loadPage().catch(() => {})
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 10_000 })
  else setTimeout(load, 3_000)
}
