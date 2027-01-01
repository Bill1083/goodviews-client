import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import CuttingRoom from '../components/public/CuttingRoom'
import MonthlyBanner from '../components/public/MonthlyBanner'
import PublicHeader from '../components/public/PublicHeader'
import PublicFooter from '../components/public/PublicFooter'
import RetryImage from '../components/RetryImage'
import { getTrendingMovies } from '../services/apiClient'
import { BRAND } from '../config/brand'
import { PUBLIC_PAGES } from '../config/seo'
import { usePageMeta } from '../hooks/usePageMeta'
import { filmPath } from '../utils/filmUrl'
import { tmdbImage } from '../utils/tmdbImage'

const ENTRANCE = 'animate-[fadeInUp_0.6s_ease-out_both] motion-reduce:animate-none'

function PosterCard({ id, title, posterPath }: { id: number; title: string; posterPath: string }) {
  const src = tmdbImage(posterPath, 'w342') ?? ''
  return (
    <Link to={filmPath({ id, title })} className="group w-28 shrink-0 sm:w-36" title={title}>
      <div className="aspect-[2/3] overflow-hidden rounded-card border border-white/10 bg-navy-card transition-transform duration-200 group-hover:-translate-y-1 group-hover:border-teal/40">
        <RetryImage src={src} alt={`${title} poster`} className="h-full w-full object-cover" fallback={<div className="h-full w-full bg-navy-card" />} />
      </div>
      <p className="mt-2 truncate text-xs text-gray-light group-hover:text-teal sm:text-sm">{title}</p>
    </Link>
  )
}

export default function LandingPage() {
  usePageMeta(PUBLIC_PAGES['/'])

  // Same query (and cache entry) as Discover's trending carousel.
  const { data: trending, isLoading } = useQuery({
    queryKey: ['movies', 'trending'],
    queryFn: () => getTrendingMovies(1),
    staleTime: 1000 * 60 * 30,
  })
  const films = (trending?.results ?? []).filter((m) => m.poster_path)

  return (
    <div className="flex min-h-full flex-col">
      <PublicHeader />

      <main className="flex flex-col">
        {/* ── Hero ── */}
        <section className="relative isolate overflow-hidden">
          {/* Faded out at the bottom so the hero melts into the page background. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,black_55%,transparent)]">
            <div className="absolute left-1/2 top-1/2 grid w-[140%] -translate-x-1/2 -translate-y-1/2 -rotate-6 grid-cols-6 gap-3 opacity-25 sm:grid-cols-8">
              {films.slice(0, 24).map((m) => (
                <img key={m.id} src={tmdbImage(m.poster_path, 'w185') ?? ''} alt="" className="aspect-[2/3] w-full rounded-md object-cover" />
              ))}
            </div>
            <div className="absolute inset-0 bg-gradient-to-b from-navy/70 to-navy/85" />
          </div>

          <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-6 px-4 pb-20 pt-16 text-center sm:px-6 sm:pb-28 sm:pt-24">
            <p className={`text-sm font-semibold uppercase tracking-[0.25em] text-teal ${ENTRANCE}`}>{BRAND.name}</p>
            <h1
              style={{ fontFamily: '"Source Sans 3", sans-serif', animationDelay: '80ms' }}
              className={`text-4xl font-bold leading-tight text-white sm:text-6xl ${ENTRANCE}`}
            >
              {BRAND.tagline}
            </h1>
            <p style={{ animationDelay: '160ms' }} className={`max-w-2xl text-base text-gray-light sm:text-lg ${ENTRANCE}`}>
              {BRAND.description}
            </p>
            <div style={{ animationDelay: '240ms' }} className={`flex flex-col items-center gap-3 sm:flex-row ${ENTRANCE}`}>
              <Link
                to="/signup"
                className="rounded-pill bg-magenta-dark px-7 py-3 text-base font-semibold text-white shadow-lg shadow-magenta/20 transition-all hover:brightness-110"
              >
                Create a free account
              </Link>
              <Link
                to="/login"
                className="rounded-pill border border-white/20 px-7 py-3 text-base font-semibold text-gray-lighter transition-colors hover:bg-white/5"
              >
                Log in
              </Link>
            </div>
            <p style={{ animationDelay: '320ms' }} className={`text-sm text-gray-medium ${ENTRANCE}`}>Free to use. No ads.</p>
          </div>
        </section>

        <CuttingRoom films={trending?.results ?? []} />
        <MonthlyBanner />

        {/* ── Trending ── */}
        <section aria-labelledby="trending-heading" className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
          <h2 id="trending-heading" className="text-2xl font-bold text-gray-lighter">Trending this week</h2>
          <p className="mt-1 text-sm text-gray-medium">What people are watching right now.</p>
          <div data-no-swipe className="mt-5 flex gap-3 overflow-x-auto pb-3 sm:gap-4">
            {isLoading
              ? Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="w-28 shrink-0 sm:w-36">
                    <div className="aspect-[2/3] animate-pulse rounded-card bg-navy-card" />
                    <div className="mt-2 h-3 w-3/4 animate-pulse rounded bg-navy-card" />
                  </div>
                ))
              : films.slice(0, 20).map((m) => <PosterCard key={m.id} id={m.id} title={m.title} posterPath={m.poster_path!} />)}
          </div>
        </section>

        {/* ── Closing call to action ── */}
        <section className="mx-auto w-full max-w-4xl px-4 pb-16 pt-6 sm:px-6">
          <div className="panel-card flex flex-col items-center gap-4 px-6 py-10 text-center">
            <h2 className="text-2xl font-bold text-gray-lighter sm:text-3xl">Start your film diary</h2>
            <p className="max-w-lg text-sm text-gray-light/90 sm:text-base">
              Rate a few films you love and {BRAND.name} starts finding the next ones for you.
            </p>
            <Link
              to="/signup"
              className="rounded-pill bg-magenta-dark px-7 py-3 text-base font-semibold text-white transition-all hover:brightness-110"
            >
              Create a free account
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  )
}
