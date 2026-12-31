import type { ReactNode } from 'react'
import { BRAND } from '../config/brand'
import { promptInstall, type InstallMethod } from '../pwa/installPrompt'

function Strong({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-gray-lighter">{children}</strong>
}

/** The Share symbol as iOS draws it, so it can be matched by eye. */
function ShareIcon() {
  return (
    <svg className="inline h-4 w-4 align-[-2px] text-teal" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15V3m0 0L8 7m4-4l4 4M7 11H6a1 1 0 00-1 1v8a1 1 0 001 1h12a1 1 0 001-1v-8a1 1 0 00-1-1h-1" />
    </svg>
  )
}

/** Settings → Install the app: a button where the browser allows one, otherwise the steps. */
export default function InstallApp({ method }: { method: Exclude<InstallMethod, null> }) {
  return (
    <div className="flex flex-col items-start gap-4 text-sm text-gray-light">
      <p>Open {BRAND.name} straight from your {method === 'prompt' ? 'home screen or desktop' : 'home screen'}, like any other app.</p>

      {method === 'prompt' && (
        <button
          type="button"
          onClick={() => void promptInstall()}
          className="rounded-full bg-teal px-5 py-2 text-sm font-semibold text-navy transition-colors hover:bg-teal/80"
        >
          Install {BRAND.name}
        </button>
      )}

      {method === 'ios' && (
        <>
          <ol className="list-decimal space-y-2 pl-5 marker:text-teal">
            <li>Tap <Strong>Share</Strong> <ShareIcon /> in your browser. In newer versions of Safari it's under the <Strong>•••</Strong> button.</li>
            <li>Choose <Strong>Add to Home Screen</Strong>. You may need to scroll down.</li>
            <li>Tap <Strong>Add</Strong>.</li>
          </ol>
          <p className="text-xs text-gray-muted">You'll need to log in again the first time you open it.</p>
        </>
      )}

      {method === 'menu' && (
        <ol className="list-decimal space-y-2 pl-5 marker:text-teal">
          <li>Open your browser's menu, usually <Strong>⋮</Strong>.</li>
          <li>Choose <Strong>Install app</Strong> or <Strong>Add to Home screen</Strong>.</li>
        </ol>
      )}
    </div>
  )
}
