# View&Me — client

Formerly GoodViews; the repos and some internal names still use the old one.

Vite + React + TypeScript + Tailwind. Talks to the Flask API (`goodviews-backend`) and Supabase.

```bash
npm install
npm run dev     # http://localhost:5173 — copy .env.example to .env first
npm run build   # type-check + production build into dist/
```

## Brand, and renaming the product

Nothing outside two files spells out the product's name, domain or contact details:

- `src/config/brand.ts`: name, wordmark text, tagline, description, site URL, theme colour, the
  operator and contact email shown on the Privacy Policy and Terms, governing law, and the share
  image. The build warns while any of these are still `TODO`.
- `src/components/brand/BrandLogo.tsx`: every logo in the app (navbar, sign-in page, poster reel).

The home-screen icon is a separate drawing, `public/app-icon.svg` (see "Installing to a phone").

To rename:

1. Edit both files above, redraw `public/app-icon.svg` and `public/favicon.svg`, and drop the new
   1200×630 share image into `public/` (set `ogImage`).
2. Backend: set `PUBLIC_SITE_URL` and `CORS_ORIGINS` for the new domain.
3. Supabase is self-hosted, so its settings are in the `.env` next to its `docker-compose.yml`, not on
   a web page. Set `SITE_URL` to the new domain (sign-up and password emails only link back to that
   domain, plus anything in `ADDITIONAL_REDIRECT_URLS`), and `SMTP_SENDER_NAME` to the new name. If the
   database moves domain too, also `API_EXTERNAL_URL` and `SUPABASE_PUBLIC_URL`, and `VITE_SUPABASE_URL`
   here. Then run `docker compose up -d` in that folder.
4. nginx: a server block for the new domain (see below); optionally 301 the old domain to it.

Local-storage keys (e.g. `goodviews-preferences`) keep the old name on purpose: renaming them
would reset everyone's saved preferences.

## SEO and public pages

Signed-out visitors get public pages: the landing page (`/`), About, Privacy Policy, Terms of Use,
and a page for each popular film (`/film/:id-slug`; the API decides which, and the rest ask the
visitor to log in). `src/config/seo.ts` holds their titles and descriptions, and
`src/hooks/usePageMeta.ts` sets title, description, canonical URL, robots and share tags for every
page (signed-in pages are `noindex`).

At build time the `brand` plugin in `vite.config.ts` fills the `%BRAND_*%` tokens in `index.html`
and writes `robots.txt`, `sitemap.xml`, `site.webmanifest`, `.well-known/security.txt` and a
pre-titled copy of each static public page (`dist/about/index.html`, …) for crawlers that don't run
JavaScript. The film pages' sitemap comes from the API (`/api/sitemap/films.xml`).

## Installing to a phone

The site can be added to a home screen and then opens full screen like an app: Android and desktop
Chrome/Edge offer an install dialog, iPhones use Share → Add to Home Screen. Settings → "Install the
app" shows whichever applies and disappears once installed.

- `src/config/pwa.ts` generates the manifest, the offline page and the service worker (`sw.js`) at
  build time. The service worker only shows the offline page. It never caches the app or API data, so
  an installed app always opens on the latest deploy.
- Icons come from `public/app-icon.svg`. After changing it:
  `npm install --no-save sharp && npm run icons`, then commit the PNGs.
- `npm run dev` has none of this. To try it locally: `npm run build && npm run preview`.
- An installed app belongs to the domain it was installed from, and iPhones never refresh its name or
  icon. After moving to a new domain, everyone has to delete the old one and add it again.

## Deploying

`deploy/nginx-site.conf` has the website's security headers, the routing that serves the
pre-built pages, and caching rules. Merge it into the site's nginx `server` block on the VPS.

`deploy/email-templates/` holds the account emails (confirm sign-up, reset password, change email).
Supabase sends them, not this app: its `auth` service loads each one from the address in
`GOTRUE_MAILER_TEMPLATES_CONFIRMATION`, `_RECOVERY` and `_EMAIL_CHANGE`, with the subject lines in
`GOTRUE_MAILER_SUBJECTS_*`. If an address stops working, Supabase quietly sends its plain default email
instead. After editing one, copy it to the VPS and recreate `auth`. They spell out the name and domain
themselves, so a rename has to cover them too. Don't add HTML comments: Supabase strips them.
They are light by default, with a dark version for apps that support `prefers-color-scheme` (Apple
Mail does; Gmail doesn't, but its phone apps darken light emails themselves). Keep the light colours
inline, so they survive an app that drops the `<style>` block.
