import type { MonthlyBanner } from '../types'

/** The banner the landing page shows until the backend has one of its own, or
 * whenever it can't be reached. Each month's comes from
 * app/services/monthly_banner.py in the backend repo. */
export const BUILT_IN_BANNER: MonthlyBanner = {
  month: '2027-01-01',
  movie_id: 1170608,
  title: 'Dune: Part Three',
  backdrop_path: '/i5E9H7Ik0u61ylDDTbmUpTL3Yw.jpg',
  line_one: 'You stayed for the credits.',
  line_two: 'I always stay for the credits.',
}
