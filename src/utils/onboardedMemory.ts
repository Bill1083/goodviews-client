/** Remembers that a member has finished onboarding, which never un-happens.
 *  Without it every visit opened on a spinner until their profile had loaded,
 *  just to learn the same thing again. */
const key = (userId: string) => `onboarded:${userId}`

export function isKnownOnboarded(userId: string): boolean {
  try {
    return localStorage.getItem(key(userId)) === '1'
  } catch {
    return false
  }
}

export function rememberOnboarded(userId: string, onboarded: boolean): void {
  try {
    if (onboarded) localStorage.setItem(key(userId), '1')
    else localStorage.removeItem(key(userId))
  } catch {
    // Storage is blocked: the next visit just asks the server again.
  }
}
