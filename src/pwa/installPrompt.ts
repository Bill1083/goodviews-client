import { create } from 'zustand'

/** Chromium's install event. Not in TypeScript's DOM types: Safari and Firefox don't have it. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
}

/**
 * How this browser can install the app:
 * - `prompt`: it offered an install dialog we can open (Chrome, Edge, Samsung Internet)
 * - `ios`: only by hand, from the Share menu
 * - `menu`: only by hand, from the browser's own menu (e.g. Firefox on Android)
 * - `null`: already installed, or not something this browser offers
 */
export type InstallMethod = 'prompt' | 'ios' | 'menu' | null

interface InstallState {
  promptEvent: BeforeInstallPromptEvent | null
  installed: boolean
}

const useInstallStore = create<InstallState>(() => ({ promptEvent: null, installed: false }))

/** True when opened from the home screen rather than in a browser tab. */
function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

function isIos(): boolean {
  // iPadOS calls itself a Mac, but no Mac has a touch screen.
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/** Call once at startup: the browser fires its event early, long before Settings is opened. */
export function watchInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    useInstallStore.setState({ promptEvent: event as BeforeInstallPromptEvent })
  })
  window.addEventListener('appinstalled', () => {
    useInstallStore.setState({ promptEvent: null, installed: true })
  })
}

export function useInstallMethod(): InstallMethod {
  const { promptEvent, installed } = useInstallStore()
  if (installed || isStandalone()) return null
  if (promptEvent) return 'prompt'
  if (isIos()) return 'ios'
  if (/Android/.test(navigator.userAgent)) return 'menu'
  return null
}

/** Opens the browser's install dialog. Each event works once; if it's
 *  dismissed, the browser sends a new one when it's willing to ask again. */
export async function promptInstall(): Promise<void> {
  const { promptEvent } = useInstallStore.getState()
  if (!promptEvent) return
  useInstallStore.setState({ promptEvent: null })
  await promptEvent.prompt()
}
