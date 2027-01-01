import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { LONG_AGO, ago, formatWatched, parseWatched, type Watched } from '../utils/watchedDate'

const QUICK: { label: string; make: () => Watched }[] = [
  { label: 'Today', make: () => ago(0, 'day') },
  { label: 'Yesterday', make: () => ago(1, 'day') },
  { label: 'About a week ago', make: () => ago(1, 'week') },
  { label: 'About a month ago', make: () => ago(1, 'month') },
  { label: 'About a year ago', make: () => ago(1, 'year') },
  { label: 'Ages ago', make: () => LONG_AGO },
]

const same = (a: Watched, b: Watched) => a.watched_on === b.watched_on && a.watched_precision === b.watched_precision

const chip = (selected: boolean) =>
  [
    'min-h-9 rounded-pill border px-3 py-1.5 text-xs font-medium transition-colors',
    selected ? 'border-teal bg-teal/20 text-teal' : 'border-white/15 text-gray-light hover:border-white/35 hover:text-white',
  ].join(' ')

interface Props {
  value: Watched | null
  onChange: (watched: Watched) => void
  /** They picked or confirmed an answer, so the picker can be put away. */
  onDone?: () => void
}

// Pressing a button here shouldn't first count as leaving the text box.
const keepFocus = (e: MouseEvent) => e.preventDefault()

/** "When did you watch it?" — one tap for the usual answers, or typed the way
 *  you'd say it. Deliberately not a calendar: nobody scrolls back to 2019. */
export default function WatchedPicker({ value, onChange, onDone }: Props) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')

  const quickChoice = value && QUICK.find((q) => same(q.make(), value))
  const read = text.trim() ? parseWatched(text) : null
  const understood = read && !('error' in read) ? read : null
  const problem = !read || !('error' in read) ? '' : read.error === 'future' ? "That hasn't happened yet." : 'Not sure what you mean yet. A month, a year or a date all work.'

  // In a form, don't let Save quietly ignore a date we couldn't read.
  useEffect(() => inputRef.current?.setCustomValidity(problem), [problem, typing])

  const answer = (watched: Watched) => {
    setTyping(false)
    setText('')
    onChange(watched)
    onDone?.()
  }

  // Keeps the box where it is: folding it away here would move whatever they
  // were about to press (Save, usually) out from under their finger.
  const keepTyped = () => {
    if (understood && !(value && same(understood, value))) onChange(understood)
  }

  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault() // it sits inside the review form
      if (understood) answer(understood)
    } else if (e.key === 'Escape') {
      e.stopPropagation() // Escape also closes the pop-up this is in
      setTyping(false)
      setText('')
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="When did you watch it?">
        {QUICK.map((q) => (
          <button
            key={q.label}
            type="button"
            aria-pressed={!typing && q === quickChoice}
            onMouseDown={keepFocus}
            onClick={() => answer(q.make())}
            className={chip(!typing && q === quickChoice)}
          >
            {q.label}
          </button>
        ))}
        <button
          type="button"
          aria-expanded={typing}
          onClick={() => setTyping(true)}
          className={chip(typing || Boolean(value && !quickChoice))}
        >
          {value && !quickChoice && !typing ? formatWatched(value) : 'Another date'}
        </button>
      </div>

      {typing && (
        <div className="flex flex-col gap-1.5">
          <div className="flex gap-2">
            <input
              ref={inputRef}
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKey}
              onBlur={keepTyped}
              aria-label="Type when you watched it"
              aria-describedby={`${inputId}-read`}
              placeholder="March 2019, last Friday, 3 years ago…"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={40}
              className="input-base min-w-0 flex-1 !py-2 !text-base sm:!text-sm"
            />
            <button
              type="button"
              disabled={!understood}
              onMouseDown={keepFocus}
              onClick={() => understood && answer(understood)}
              className="shrink-0 rounded-md bg-teal px-4 text-sm font-semibold text-navy transition-opacity disabled:opacity-30"
            >
              Set
            </button>
          </div>
          <p id={`${inputId}-read`} aria-live="polite" className="min-h-4 text-xs text-gray-medium">
            {understood ? (
              <span className="text-teal">{formatWatched(understood)}</span>
            ) : (
              (text.trim().length > 3 && problem) || "Say it however you'd say it."
            )}
          </p>
        </div>
      )}
    </div>
  )
}
