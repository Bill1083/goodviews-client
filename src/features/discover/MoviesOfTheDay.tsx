import type { ReactNode } from 'react'
import RetryImage from '../../components/RetryImage'
import type { Movie } from '../../types'

const TMDB_BACKDROP = 'https://image.tmdb.org/t/p/w780'
const TMDB_BACKDROP_LARGE = 'https://image.tmdb.org/t/p/w1280'
const TMDB_POSTER = 'https://image.tmdb.org/t/p/w342'
const TMDB_POSTER_LARGE = 'https://image.tmdb.org/t/p/w780'

interface Props {
  movies: Movie[]
  /** Slots emptied by a "not interested" (or a rating) that the refill hasn't landed in yet. */
  pendingSlots?: number
  isLoading: boolean
  /** Shown in place of the picks when they couldn't be loaded. */
  failure?: ReactNode
  onSelect: (movie: Movie) => void
}

const HEIGHTS = {
  hero: 'h-64 sm:h-80 md:h-full xl:h-auto',
  small: 'h-40 sm:h-48 md:h-full xl:h-auto',
} as const

// Grid placement for the hero slot, shared by the tile and its skeleton so a
// refilling hero keeps its shape.
const HERO_PLACEMENT = 'md:col-span-2 md:row-span-2 xl:min-h-0 xl:flex-[2]'

// Each day's films rise in one after another, the hero first.
const ENTRANCE = 'animate-[fadeInUp_0.5s_ease-out_both] motion-reduce:animate-none'
const ENTRANCE_STAGGER_MS = 90

/** What fills the tile behind the title. The backdrop when there is one; if a
 *  film has none (or it fails to load), the upper part of its poster, sharp:
 *  blurring it read as an image that hadn't finished loading. The picks sit at
 *  the top of the page, so they load eagerly. */
function TileArt({ movie, size }: { movie: Movie; size: 'hero' | 'small' }) {
  // The large one is more than twice the download, and only the hero on a big
  // screen is wide enough to show the difference.
  const wide = size === 'hero' && window.matchMedia('(min-width: 768px)').matches
  const backdropUrl = movie.backdrop_path ? `${wide ? TMDB_BACKDROP_LARGE : TMDB_BACKDROP}${movie.backdrop_path}` : null
  const posterUrl = movie.poster_path ? `${TMDB_POSTER_LARGE}${movie.poster_path}` : null

  const posterArt = posterUrl ? (
    <RetryImage
      src={posterUrl}
      alt=""
      loading="eager"
      className="absolute inset-0 h-full w-full object-cover object-[50%_25%] transition-transform duration-700 group-hover:scale-105"
      fallback={<></>}
    />
  ) : (
    <></>
  )

  if (!backdropUrl) return posterArt
  return (
    <RetryImage
      src={backdropUrl}
      alt=""
      loading="eager"
      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
      fallback={posterArt}
    />
  )
}

function Tile({
  movie,
  onSelect,
  size,
  order,
  className = '',
}: {
  movie: Movie
  onSelect: (movie: Movie) => void
  size: 'hero' | 'small'
  order: number
  className?: string
}) {
  const posterUrl = movie.poster_path ? `${TMDB_POSTER}${movie.poster_path}` : null
  const isHero = size === 'hero'

  return (
    <div
      onClick={() => onSelect(movie)}
      style={{ animationDelay: `${order * ENTRANCE_STAGGER_MS}ms` }}
      className={`group relative w-full cursor-pointer overflow-hidden rounded-card border border-white/10 bg-navy-card ${ENTRANCE} ${HEIGHTS[size]} ${className}`}
    >
      <TileArt movie={movie} size={size} />
      <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/60 to-transparent" />

      <div className={`absolute inset-x-0 bottom-0 flex items-end gap-3 ${isHero ? 'p-5 sm:p-8' : 'p-3 sm:p-4'}`}>
        {isHero && posterUrl && (
          <div className="hidden w-20 shrink-0 overflow-hidden rounded-lg border-2 border-white/10 bg-navy-card shadow-xl sm:block md:w-24">
            <div className="aspect-[2/3] w-full">
              <RetryImage src={posterUrl} alt="" loading="eager" className="h-full w-full object-cover" fallback={<div className="h-full w-full bg-navy-card" />} />
            </div>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className={`font-semibold uppercase tracking-wider text-teal ${isHero ? 'text-xs sm:text-sm' : 'text-[10px] sm:text-xs'}`}>
            {isHero ? 'Movie of the Day' : 'Also today'}
          </p>
          <h3
            style={{ fontFamily: '"Source Sans 3", sans-serif' }}
            className={`mt-1 truncate font-bold text-white drop-shadow-md ${
              isHero ? 'text-2xl sm:text-4xl md:text-5xl' : 'text-base sm:text-xl'
            }`}
          >
            {movie.title}
          </h3>
        </div>
      </div>
    </div>
  )
}

function TileSkeleton({ size, className = '' }: { size: 'hero' | 'small'; className?: string }) {
  return <div className={`animate-pulse rounded-card border border-white/10 bg-navy-card ${HEIGHTS[size]} ${className}`} />
}

export default function MoviesOfTheDay({ movies, pendingSlots = 0, isLoading, failure, onSelect }: Props) {
  if (!failure && !isLoading && movies.length === 0 && pendingSlots === 0) return null

  // After a dismissal the remaining picks shift up (the second becomes the
  // hero) and the freed slot shows a skeleton until the refill lands, which
  // then rises in like the rest (tiles are keyed by film).
  const filled = Math.min(3, movies.length + pendingSlots)
  const slot = (i: number, size: 'hero' | 'small', className = '') => {
    if (movies[i]) {
      return <Tile key={movies[i].id} movie={movies[i]} onSelect={onSelect} size={size} order={i} className={className} />
    }
    if (isLoading || i < filled) return <TileSkeleton size={size} className={className} />
    return null
  }

  return (
    <section className="flex w-full flex-col gap-3 xl:h-full xl:min-h-0">
      <div className="xl:shrink-0">
        <h2 style={{ fontFamily: '"Source Sans 3", sans-serif' }} className="text-lg font-bold text-gray-lighter sm:text-xl">
          Movies of the Day
        </h2>
        <p className="text-sm text-gray-muted">Fresh picks, every day</p>
      </div>

      {/* Three tiers, purely by viewport width (later breakpoints override
          earlier ones for the same property, so these just stack in the
          Tailwind-generated stylesheet):
           - phone (default): hero on top, the pair below it — stacked
             because there's no room for anything else.
           - md–lg: pair moves beside the hero (the classic 2/3 + 1/3 grid)
             now that a single full-width page column has room to spare.
           - xl+: DiscoverPage splits into two page-level columns and
             height-caps the whole row to the viewport here, so this section
             gets a fixed height to fill — stacked again (bigger), with the
             hero/pair sized by flex fraction (2:1) instead of a fixed rem
             value, so they always exactly fill it with no overflow. */}
      {failure || (
        <div className="flex flex-col gap-4 md:grid md:h-[26rem] md:grid-cols-3 md:grid-rows-2 xl:flex xl:h-auto xl:min-h-0 xl:flex-1 xl:flex-col">
          {slot(0, 'hero', HERO_PLACEMENT)}
          <div className="grid grid-cols-2 gap-4 md:contents xl:grid xl:min-h-0 xl:flex-1">
            {slot(1, 'small')}
            {slot(2, 'small')}
          </div>
        </div>
      )}
    </section>
  )
}
