import { describeFetchError } from '../utils/describeFetchError'

interface Props {
  error: unknown
  onRetry: () => void
  retrying: boolean
  className?: string
}

/** Stands in for something that couldn't be loaded, with a way to try again. */
export default function LoadError({ error, onRetry, retrying, className = 'items-start' }: Props) {
  return (
    <div role="alert" className={`flex flex-col gap-2 ${className}`}>
      <p className="text-sm text-red-400">{describeFetchError(error)}</p>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="rounded-full border border-white/15 px-4 py-1.5 text-xs font-medium text-gray-lighter transition-colors hover:border-teal hover:text-teal disabled:opacity-50"
      >
        {retrying ? 'Trying…' : 'Try again'}
      </button>
    </div>
  )
}
