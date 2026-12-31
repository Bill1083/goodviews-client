import { useNavigate } from 'react-router-dom'
import type { WrappedHistoryYear } from '../types/stats'
import { plural } from '../utils/formatStats'

/** Settings → Past Wrapped: every finished year that produced one, to replay
 *  at any time. The profile only ever shows the current year's, in December. */
export default function PastWrapped({ years }: { years: WrappedHistoryYear[] }) {
  const navigate = useNavigate()
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-muted">Replay your past years in film.</p>
      <ul className="flex flex-wrap gap-2">
        {years.map((y) => (
          <li key={y.year}>
            <button
              type="button"
              onClick={() => navigate(`/wrapped/${y.year}`)}
              aria-label={`Play your ${y.year} Wrapped`}
              className="flex min-w-[104px] flex-col items-start rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition-colors hover:border-teal/50 hover:bg-teal/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal/60"
            >
              <span className="text-xl font-bold leading-none text-gray-lighter">{y.year}</span>
              <span className="mt-1 text-[11px] text-gray-muted">
                {y.films} {plural(y.films, 'film')}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
