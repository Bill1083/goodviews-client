import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import RetryImage from '../RetryImage'
import { BUILT_IN_BANNER } from '../../config/banner'
import { getMonthlyBanner } from '../../services/apiClient'
import { tmdbImage } from '../../utils/tmdbImage'

/** "January 2027". Read as UTC, or the 1st is still last month west of London. */
function monthName(month: string): string {
  return new Date(`${month}T00:00:00Z`).toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

/** A film still with a joke for a subtitle, a new one each month. The lines
 * come up one after the other, once the picture is on screen. */
export default function MonthlyBanner() {
  const picture = useRef<HTMLElement>(null)
  const [playing, setPlaying] = useState(false)
  const { data, isPending } = useQuery({
    queryKey: ['movies', 'monthly-banner'],
    queryFn: ({ signal }) => getMonthlyBanner(signal),
    staleTime: 1000 * 60 * 60,
    retry: false,
  })
  const banner = isPending ? null : data ?? BUILT_IN_BANNER

  useEffect(() => {
    if (!picture.current) return
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setPlaying(true)
        seen.disconnect()
      },
      { threshold: 0.5 },
    )
    seen.observe(picture.current)
    return () => seen.disconnect()
  }, [])

  return (
    <section aria-label="Film of the month" className="pt-12 sm:pt-14">
      <figure ref={picture} className="film-reel">
        <div className="relative aspect-[5/4] max-h-[640px] w-full overflow-hidden sm:aspect-[2.39/1]">
          {banner && (
            <>
              <RetryImage
                src={tmdbImage(banner.backdrop_path, 'w1280') ?? ''}
                alt={`A scene from ${banner.title}`}
                className="h-full w-full object-cover object-[50%_38%]"
                fallback={null}
              />
              <div aria-hidden className="absolute inset-x-0 bottom-0 top-[45%] bg-gradient-to-b from-transparent to-black/70" />
              <figcaption className={`film-subtitle ${playing ? 'film-subtitle-play' : ''}`}>
                <span>{'\u2013'} {banner.line_one}</span>
                <span>{'\u2013'} {banner.line_two}</span>
              </figcaption>
            </>
          )}
        </div>
        {banner && (
          <>
            <span className="film-edge bottom-[13px] left-[3%] max-w-[55%] truncate text-[11px] uppercase leading-[18px] sm:left-[5%] sm:text-[13px]">{banner.title}</span>
            <span className="film-edge bottom-[13px] right-[3%] text-[11px] uppercase leading-[18px] sm:right-[5%] sm:text-[13px]">{monthName(banner.month)}</span>
          </>
        )}
      </figure>
      <div className="px-4 pb-10 pt-8 text-center">
        <Link
          to="/signup"
          className="inline-block rounded-pill bg-magenta-dark px-7 py-3 text-base font-semibold text-white transition-all hover:brightness-110"
        >
          Create a free account
        </Link>
      </div>
    </section>
  )
}
