import { useEffect, useRef, useState, type ReactNode } from 'react'
import RetryImage from '../RetryImage'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import type { Movie } from '../../types'
import { tmdbImage } from '../../utils/tmdbImage'

type Mark = 'loved' | 'not' | 'send' | 'next'

const MARKS: Record<Mark, { label: string; says: string; color: string; drawing: ReactNode }> = {
  loved: {
    label: 'Loved it',
    says: "Into your diary. You'll see more films like it.",
    color: '#dd3ee3',
    drawing: <path d="M52 12C28 8 8 20 9 42c1 20 24 31 48 29s37-16 34-35C88 17 68 8 44 13" />,
  },
  not: {
    label: 'Not for me',
    says: 'Gone from your suggestions. No hard feelings.',
    color: '#f4f0f8',
    drawing: (
      <>
        <path d="M14 15C34 33 62 54 87 72" />
        <path d="M85 13C62 32 36 55 13 74" />
      </>
    ),
  },
  send: {
    label: 'Send to a friend',
    says: "Lands on your friend's Discover page, from you.",
    color: '#14ceca',
    drawing: (
      <>
        <path d="M10 62C28 66 54 60 78 26" />
        <path d="M57 25c8 1 15 0 23-3-2 8-1 16 1 24" />
      </>
    ),
  },
  next: {
    label: 'Watch next',
    says: 'On your watchlist for the next free night.',
    color: '#14ceca',
    drawing: (
      <>
        <path d="M25 11C14 10 10 12 10 20c1 14 0 30 0 44 0 8 4 9 15 8" />
        <path d="M75 11c11-1 15 1 15 9-1 14 0 30 0 44 0 8-4 9-15 8" />
      </>
    ),
  },
}

const PER_STRIP = 10

/** `tilt` in degrees; `start` and `travel` in pixels: where the strip sits when
 * it's halfway up the screen, and which way it slides as you scroll. */
const STRIPS = [
  { firstFrame: 14, tilt: -1.6, start: -70, travel: -220 },
  { firstFrame: 31, tilt: 1.1, start: -330, travel: 220 },
]

// A few frames arrive already marked, to show what the pencils do. Never with
// the cross: these are real films, and the site has no opinion of them.
const ALREADY_MARKED: Record<number, Mark> = { 1: 'loved', 3: 'send', [PER_STRIP + 1]: 'next' }

/** Roughens the marks so they look like wax pencil on film. */
function WaxTexture() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <filter id="wax" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" result="d" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 3.9" result="g" />
        <feComposite in="d" in2="g" operator="in" />
      </filter>
    </svg>
  )
}

function Frame({ film, mark, edge, tabbable, onMark }: {
  film: Movie | undefined
  mark: Mark | undefined
  edge: string
  tabbable: boolean
  onMark: () => void
}) {
  return (
    <button
      type="button"
      onClick={onMark}
      disabled={!film}
      tabIndex={tabbable ? 0 : -1}
      aria-label={film && (mark ? `${film.title}: ${MARKS[mark].label}` : film.title)}
      className="film-frame"
    >
      {film && (
        <RetryImage
          src={tmdbImage(film.backdrop_path, 'w500') ?? ''}
          alt=""
          draggable={false}
          className={`h-full w-full rounded-[5px] object-cover transition duration-300 ${mark === 'not' ? 'opacity-45 grayscale' : ''}`}
          fallback={null}
        />
      )}
      {film && mark && (
        // Keyed so that changing the mark draws the new one from the start.
        <svg key={mark} viewBox="0 0 100 84" preserveAspectRatio="none" aria-hidden className="film-mark" style={{ stroke: MARKS[mark].color, filter: 'url(#wax)' }}>
          {MARKS[mark].drawing}
        </svg>
      )}
      <span aria-hidden className="film-edge bottom-[-29px] left-2 text-[11px] leading-[22px]">{edge}</span>
    </button>
  )
}

/** The landing page's tour of what the app does: pick a wax pencil and mark up
 * this week's trending films, the way an editor marks a strip of film. */
export default function CuttingRoom({ films }: { films: Movie[] }) {
  const [pencil, setPencil] = useState<Mark>('loved')
  const [marks, setMarks] = useState<Record<number, Mark | undefined>>(ALREADY_MARKED)
  const table = useRef<HTMLDivElement>(null)
  const still = usePrefersReducedMotion()
  const stills = films.filter((f) => f.backdrop_path)

  // The strips slide past each other as the page scrolls. Set straight on the
  // elements: this runs on every scroll event, too often to re-render for.
  useEffect(() => {
    const slide = () => {
      const box = table.current
      if (!box) return
      const { top, height } = box.getBoundingClientRect()
      const progress = still ? 0.5 : Math.min(1, Math.max(0, (window.innerHeight - top) / (window.innerHeight + height)))
      const scale = window.innerWidth < 640 ? 0.45 : 1
      STRIPS.forEach((strip, i) => {
        const x = (strip.start + strip.travel * (progress - 0.5)) * scale
        ;(box.children[i] as HTMLElement).style.transform = `rotate(${strip.tilt}deg) translateX(${x}px)`
      })
    }
    slide()
    window.addEventListener('scroll', slide, { passive: true })
    window.addEventListener('resize', slide)
    return () => {
      window.removeEventListener('scroll', slide)
      window.removeEventListener('resize', slide)
    }
  }, [still])

  return (
    <section aria-labelledby="cutting-room-heading" className="pt-10 sm:pt-14">
      <WaxTexture />
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <h2
          id="cutting-room-heading"
          style={{ fontFamily: '"Source Sans 3", sans-serif' }}
          className="max-w-2xl text-[34px] font-bold leading-[1.08] tracking-[-0.01em] text-white sm:text-5xl lg:text-[56px]"
        >
          Mark up everything you watch.
        </h2>
        <p className="mt-3.5 max-w-[520px] text-lg text-gray-light">
          Editors used to choose their shots with a wax pencil. You get four marks. Pick one and try it on a frame.
        </p>
        <div role="group" aria-label="Pencils" className="mt-7 flex flex-wrap gap-2.5">
          {(Object.keys(MARKS) as Mark[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={pencil === key}
              onClick={() => setPencil(key)}
              style={pencil === key ? { borderColor: MARKS[key].color, backgroundColor: `${MARKS[key].color}29` } : undefined}
              className={`flex items-center gap-2.5 rounded-pill border py-2 pl-3 pr-4 text-sm transition-colors sm:text-[15px] ${
                pencil === key ? 'text-white' : 'border-white/15 text-gray-light hover:bg-white/5'
              }`}
            >
              <svg
                width="26" height="22" viewBox="0 0 100 84" fill="none" stroke={MARKS[key].color} strokeWidth="9"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden
              >
                {MARKS[key].drawing}
              </svg>
              {MARKS[key].label}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="mt-4 min-h-7 text-base text-gray-light">{MARKS[pencil].says}</p>
      </div>

      <div className="film-table mt-4 py-8">
        <div ref={table} className="grid gap-12 2xl:gap-16">
          {STRIPS.map((strip, s) => (
            <div key={strip.firstFrame} className="film-strip">
              {Array.from({ length: PER_STRIP }, (_, i) => {
                const n = s * PER_STRIP + i
                return (
                  <Frame
                    key={n}
                    film={stills[n]}
                    mark={marks[n]}
                    edge={`${strip.firstFrame + i} \u25B8 ${strip.firstFrame + i}A`}
                    // Only the frames that are on screen whichever way the
                    // strip has slid; the rest are reachable by mouse or touch.
                    tabbable={i >= 1 && i <= 3}
                    onMark={() => setMarks((m) => ({ ...m, [n]: m[n] === pencil ? undefined : pencil }))}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 pt-4 text-[17px] leading-normal text-gray-light/80 sm:grid-cols-3 sm:gap-10 sm:px-6 sm:pt-5 sm:text-lg">
        <p><b className="font-semibold text-white">Three new films every day,</b> picked for you and gone tomorrow.</p>
        <p><b className="font-semibold text-white">What's worth watching</b> on the services you already pay for.</p>
        <p><b className="font-semibold text-white">Your year in one Wrapped,</b> cut together every December.</p>
      </div>
    </section>
  )
}
