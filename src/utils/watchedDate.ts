/**
 * When a film was watched, said the way people say it: "last Friday", "about
 * a month ago", "March 2019", "12/3/24". parseWatched turns that into a day
 * plus how exact it is, which is what the API stores (app/services/watched.py).
 */
export type WatchedPrecision = 'day' | 'week' | 'month' | 'year' | 'unknown'

export interface Watched {
  /** YYYY-MM-DD in the member's own time; null when they can't remember. */
  watched_on: string | null
  watched_precision: WatchedPrecision
}

export type ParseResult = Watched | { error: 'future' | 'unreadable' }

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const AMOUNTS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, couple: 2, three: 3, few: 3, four: 4, several: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30,
}
type Unit = 'day' | 'week' | 'month' | 'year'
/** What each word is worth, as a number of units. */
const UNITS: Record<string, [Unit, number]> = {
  day: ['day', 1], d: ['day', 1], fortnight: ['week', 2], week: ['week', 1], wk: ['week', 1], w: ['week', 1],
  month: ['month', 1], mth: ['month', 1], mo: ['month', 1], decade: ['year', 10], year: ['year', 1], yr: ['year', 1], y: ['year', 1],
}
const OCCASIONS: Record<string, [month: number, day: number]> = {
  'new years day': [0, 1], 'valentines day': [1, 14], valentines: [1, 14], halloween: [9, 31],
  'christmas eve': [11, 24], 'christmas day': [11, 25], christmas: [11, 25], xmas: [11, 25],
  'boxing day': [11, 26], 'new years eve': [11, 31], nye: [11, 31],
}

const CANT_REMEMBER = /^(ages|years|months|long time|way back|while|forever)( ago)?$|^(can'?t|don'?t) (remember|know)$|^(no idea|not sure|when i was .*|as a kid)$/
/** Words that only say it's a rough guess, which the precision already records. */
const LEAD_IN = /^(i )?((watched|saw|seen) (it )?)?((about|around|roughly|maybe|probably|circa|some ?time|early|mid|late|back|in|on|at) )*/
const RELATIVE = new RegExp(
  `^(?:a )?(\\d{1,3}|last|this|${Object.keys(AMOUNTS).join('|')})? ?(${Object.keys(UNITS).join('|')})(s?)(?: or (?:so|two))?(?: ago| back)?$`,
)
const OCCASION = new RegExp(`^(?:last )?(${Object.keys(OCCASIONS).join('|')})(?: (\\d{4}))?$`)

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** The start of a stored day, in local time (new Date('YYYY-MM-DD') would be UTC). */
function fromIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** A real calendar day, or null for the likes of 31 February. */
function makeDay(year: number, month: number, day: number): Date | null {
  const d = new Date(year, month, day)
  return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day ? d : null
}

function addMonths(from: Date, months: number): Date {
  const firstOfMonth = new Date(from.getFullYear(), from.getMonth() + months, 1)
  const lastDay = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth() + 1, 0).getDate()
  return new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), Math.min(from.getDate(), lastDay))
}

/** Which month or weekday a word is short for, or -1. */
function indexOfName(names: string[], word: string): number {
  const short = word === 'weds' ? 'wed' : word
  return short.length < 3 ? -1 : names.findIndex((name) => name.startsWith(short) || (name === 'september' && short === 'sept'))
}

/** Whether 3/4 means 3 April here (almost everywhere) or March 4th (the US). */
export function isDayFirst(locale?: string): boolean {
  const parts = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric' }).formatToParts(new Date(2020, 3, 3))
  return parts.findIndex((p) => p.type === 'day') < parts.findIndex((p) => p.type === 'month')
}

export function ago(amount: number, unit: Unit, now = new Date()): Watched {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (unit === 'day' || unit === 'week') {
    const d = new Date(today)
    d.setDate(d.getDate() - amount * (unit === 'week' ? 7 : 1))
    return { watched_on: toIso(d), watched_precision: unit }
  }
  const d = addMonths(today, -amount * (unit === 'year' ? 12 : 1))
  // "A year ago" still points at a month; "six years ago" really only at a year.
  return { watched_on: toIso(d), watched_precision: unit === 'year' && amount > 1 ? 'year' : 'month' }
}

export const LONG_AGO: Watched = { watched_on: null, watched_precision: 'unknown' }

export function parseWatched(text: string, now = new Date(), dayFirst = isDayFirst()): ParseResult {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const thisYear = today.getFullYear()

  const give = (d: Date | null, watched_precision: WatchedPrecision): ParseResult => {
    if (!d || d.getFullYear() < 1900) return { error: 'unreadable' }
    return d > today ? { error: 'future' } : { watched_on: toIso(d), watched_precision }
  }
  /** For a date given without a year: the last time it came round. */
  const latest = (month: number, day: number): Date | null => {
    const d = makeDay(thisYear, month, day)
    return d && d <= today ? d : makeDay(thisYear - 1, month, day)
  }
  const day = (d: number, month: number, year?: string): ParseResult =>
    give(year ? makeDay(year.length === 4 ? Number(year) : century(Number(year)), month, d) : latest(month, d), 'day')
  const century = (yy: number): number => yy + (yy > thisYear % 100 ? 1900 : 2000)

  const s = text
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/(year|valentine)'s/g, '$1s')
    .replace(/'(\d\d)\b/g, (_, yy: string) => String(century(Number(yy))))
    .replace(/(\d)(st|nd|rd|th)\b/g, '$1')
    .replace(/,|\b(of|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(LEAD_IN, '')
  let m: RegExpExecArray | null

  if (CANT_REMEMBER.test(s.replace(/^a /, ''))) return LONG_AGO
  if (/^(today|tonight|now|just now|this (morning|arvo|afternoon|evening))$/.test(s)) return ago(0, 'day', now)
  if (/^(last night|yesterday( (morning|arvo|afternoon|evening|night))?)$/.test(s)) return ago(1, 'day', now)
  if ((m = /^(last |this )?weekend$/.exec(s))) {
    const sinceSaturday = (today.getDay() + 1) % 7
    return { ...ago(m[1] === 'last ' && sinceSaturday < 2 ? sinceSaturday + 7 : sinceSaturday, 'day', now), watched_precision: 'week' }
  }

  // "3 weeks ago", "a couple of months", "last year"
  if ((m = RELATIVE.exec(s))) {
    const [, amount, unitWord, plural] = m
    const [unit, worth] = UNITS[unitWord]
    if (!amount && plural) return { error: 'unreadable' }
    if (unit === 'year' && (amount === 'last' || amount === 'this')) return give(new Date(thisYear - (amount === 'last' ? 1 : 0), 0, 1), 'year')
    const n = amount === 'this' ? 0 : !amount || amount === 'last' ? 1 : (AMOUNTS[amount] ?? Number(amount))
    const said = ago(n * worth, unit, now)
    return Number(said.watched_on?.slice(0, 4)) < 1900 ? { error: 'unreadable' } : said
  }

  if ((m = OCCASION.exec(s))) {
    const [month, dayOfMonth] = OCCASIONS[m[1]]
    return day(dayOfMonth, month, m[2])
  }

  // "last friday", "saturday night", "march"
  if ((m = /^(?:last |this )?([a-z]+)(?: (?:night|morning|arvo|afternoon|evening))?$/.exec(s))) {
    const weekday = indexOfName(WEEKDAYS, m[1])
    if (weekday >= 0) return ago((today.getDay() - weekday + 7) % 7 || 7, 'day', now)
    const month = indexOfName(MONTHS, m[1])
    return month >= 0 ? give(latest(month, 1), 'month') : { error: 'unreadable' }
  }

  // All numbers: a year, a month and year, or a day
  if (/^\d{4}$/.test(s)) return give(makeDay(Number(s), 0, 1), 'year')
  if ((m = /^(\d{4})[-/.](\d{1,2})$/.exec(s))) return give(makeDay(Number(m[1]), Number(m[2]) - 1, 1), 'month')
  if ((m = /^(\d{1,2})[-/. ](\d{4})$/.exec(s))) return give(makeDay(Number(m[2]), Number(m[1]) - 1, 1), 'month')
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s))) return day(Number(m[3]), Number(m[2]) - 1, m[1])
  if ((m = /^(\d{1,2})[-/. ](\d{1,2})(?:[-/. ](\d{4}|\d{2}))?$/.exec(s))) {
    const first = Number(m[1]), second = Number(m[2])
    const firstIsDay = first > 12 || (dayFirst && second <= 12)
    return firstIsDay ? day(first, second - 1, m[3]) : day(second, first - 1, m[3])
  }

  // "12 march 2019", "fri march 12", "march 2019"
  const words = s.split(' ').filter((w) => indexOfName(WEEKDAYS, w) < 0)
  const month = Math.max(...words.map((w) => (/^[a-z]+$/.test(w) ? indexOfName(MONTHS, w) : -1)))
  const numbers = words.filter((w) => /^(\d{1,2}|\d{4})$/.test(w))
  if (month < 0 || words.length !== numbers.length + 1 || numbers.length > 2) {
    // "summer 2015", "uni holidays 2012": the year is the part we can use
    return (m = /^[a-z' ]+ (\d{4})$/.exec(s)) ? give(makeDay(Number(m[1]), 0, 1), 'year') : { error: 'unreadable' }
  }
  const [a, b] = numbers
  if (b === undefined) return a.length === 4 ? give(makeDay(Number(a), month, 1), 'month') : day(Number(a), month)
  return a.length === 4 ? day(Number(b), month, a) : day(Number(a), month, b)
}

/** "Today", "12 Mar 2024", "Around 12 Mar 2024", "March 2019", "2021" or "Ages ago". */
export function formatWatched(w: Watched, now = new Date()): string {
  if (!w.watched_on) return 'Ages ago'
  const d = fromIso(w.watched_on)
  if (w.watched_precision === 'year') return String(d.getFullYear())
  if (w.watched_precision === 'month') return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const date = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  if (w.watched_precision === 'week') return `Around ${date}`
  if (w.watched_on === toIso(now)) return 'Today'
  return w.watched_on === ago(1, 'day', now).watched_on ? 'Yesterday' : date
}

interface Dated {
  created_at: string
  watched_on?: string | null
  watched_precision?: WatchedPrecision | null
}

/** What the member said about a review, or null if they haven't. */
export function watchedOf(review: Dated): Watched | null {
  return review.watched_precision ? { watched_on: review.watched_on ?? null, watched_precision: review.watched_precision } : null
}

/** For sorting by when films were watched: ages ago sorts before everything. */
export function watchedTime(review: Dated): number {
  const logged = new Date(review.created_at)
  const said = watchedOf(review)
  if (!said) return logged.getTime()
  if (!said.watched_on) return 0
  // Same-day films keep the order they were logged in.
  return said.watched_on === toIso(logged) ? logged.getTime() : fromIso(said.watched_on).getTime()
}
