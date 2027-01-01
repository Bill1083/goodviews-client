/**
 * Everything brand-specific, in one place. Nothing else in the app should
 * spell out the name, the domain or the contact details — read them from
 * here. (GitHub, package and storage-key names still say "goodviews", the
 * product's old name; nobody using the site sees those.)
 *
 * vite.config.ts imports this file too (index.html tokens, robots.txt,
 * sitemap, manifest, security.txt), so keep it free of browser-only code.
 */

/** Marks a value that must be filled in before launch. */
const TODO = 'TODO'

export const BRAND = {
  name: 'View&Me',
  /** The wordmark is drawn as "{before} [film strip] {after}". */
  wordmark: { before: 'View', after: 'Me' },
  /** Two letters inside the film-strip monogram. */
  monogram: ['V', 'M'] as const,
  tagline: 'Track the films you watch. Find the next one worth your time.',
  description:
    'Rate and review the films you watch, keep a watchlist, see what your friends loved, and get recommendations built from your own taste.',
  /** No trailing slash. Canonical URLs, the sitemap and share images all use it. */
  siteUrl: 'https://viewandme.com',
  locale: 'en_AU',
  themeColor: '#000a29',
  backgroundColor: '#000a29',
  /** The registered business that runs the site, as shown on the Privacy Policy and Terms. */
  operatorName: 'WillHarveyTech',
  /** Public contact address (support, privacy and security reports). */
  contactEmail: 'support@viewandme.com',
  /** The service that sends account emails and receives mail to contactEmail, named on the Privacy
   *  Policy. Change it if SMTP_HOST in Supabase's .env or the domain's MX record moves elsewhere. */
  emailProvider: 'Resend',
  /** Where the Terms say disputes are governed. Can name a state, e.g. "New South Wales, Australia". */
  governingLaw: 'Australia',
  /** 1200×630 share image under public/, e.g. '/og-image.png'. Left out until the new logo exists. */
  ogImage: null as string | null,
} as const

/** True while any launch detail above is still a placeholder. */
export const BRAND_HAS_PLACEHOLDERS = ([BRAND.operatorName, BRAND.contactEmail, BRAND.emailProvider, BRAND.governingLaw] as string[]).includes(TODO)

/** The bare host, e.g. "viewandme.com". */
export const BRAND_HOST = BRAND.siteUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '')

/** Lowercase, hyphenated name for file names, e.g. "viewandme". */
export const BRAND_SLUG = BRAND.name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Where "Contact" links go: the contact email once it's set, otherwise the
 *  contact section of the Privacy Policy. */
export const BRAND_CONTACT_HREF = BRAND.contactEmail.includes('@') ? `mailto:${BRAND.contactEmail}` : '/privacy#contact'

/** An absolute URL on the site for a path like "/privacy". */
export function siteUrl(path = '/'): string {
  return `${BRAND.siteUrl}${path.startsWith('/') ? path : `/${path}`}`
}
