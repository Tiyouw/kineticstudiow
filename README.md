# Kinetic Studiow — website

Portfolio + premade-mascot showcase for **Kinetic Studiow** (Fatwa, retro cartoon mascot illustrator, Jember).
Built by **tiyoouw** (Tiyo). **Showcase only:** no cart, no checkout and no prices anywhere (pages, JSON-LD, OG, CMS output).
A product page has "Ask via WhatsApp" (prefilled message naming the product) and "Email" (mailto with the subject filled in).
CMS texts that name a price fall back to the code's text (`hasPrice` in `src/sanity/copy.ts`).

- Live: https://www.kineticstudiow.com (the apex `kineticstudiow.com` redirects to `www`). The old
  `kineticstudiow.my.id` and `www.kineticstudiow.my.id` 308-redirect to `https://www.kineticstudiow.com`, keeping the path
- Editors: https://www.kineticstudiow.com/studio (Sanity Studio, Indonesian, with a "Panduan" guide pane)
- Repo: github.com/Tiyouw/kineticstudiow (public). A push to `main` deploys to production on Vercel.

## Stack

- Next.js 15.5 (App Router), React 19, TypeScript, plain CSS
- Sanity 4 as CMS (`next-sanity` 11). **Stay on Sanity 4 while on Next 15**: Sanity 5 needs a newer React than Next 15 bundles and the build breaks.
- Vercel hosting + Web Analytics
- Languages: English is the default with **no prefix** (`/`, `/work`, `/shop/x`); Indonesian lives under `/id`
  (`/id`, `/id/work`). `src/middleware.ts` rewrites unprefixed paths to the `[lang]="en"` route and 308-redirects
  old `/en/...` URLs to the unprefixed path. No language detection: without `/id` a visitor always gets English.
  Build links with `localePath()` / `href()` from `src/lib/i18n.ts`, never by hand.
- Old domain: `vercel.json` redirects `(www.)kineticstudiow.my.id/*` (and `/en/*`) to the final `.com` URL in one hop.

## Develop

```bash
npm install
vercel env pull .env.local   # or copy the Sanity vars from Vercel
npm run dev                  # http://localhost:3000 (English), /id (Indonesian)
```

The Sanity CLI needs Node 20.19+ / 22 (`npx -y node@22 node_modules/sanity/bin/sanity ...` on older machines).

## Where things are

| Path | What |
|---|---|
| `src/app/[lang]/` | pages: home, work, shop, shop/[slug], custom-order, about, not-found, catch-all 404 |
| `public/assets/zine/spin-it-loud/` | the Spin It Loud zine AR page (`/zine/spin-it-loud`, `/id/zine/spin-it-loud`): static `en.html`/`id.html` + assets, no site chrome; `src/middleware.ts` rewrites the two URLs to them. Built by `ar/build.py` in the kinetic-spin-it-loud repo. Credit: Motion & AR by tiyoouw.com |
| `src/app/studio/` | the Sanity Studio route (`/studio`, noindex) |
| `src/app/api/revalidate/` | Sanity webhook target: clears the `sanity` cache tag |
| `src/app/sitemap.ts`, `robots.ts` | SEO endpoints (all pages × both languages, hreflang) |
| `src/app/[lang]/**/opengraph-image.tsx` | share cards (site + one per product) |
| `src/content/index.ts` | data layer: GROQ queries, `getCopy`, `getWa`, price formatting |
| `src/content/data.ts` | the original placeholder content, now only the seed source |
| `src/i18n/` | page copy in EN and ID; the code defaults for the CMS "Teks halaman" docs |
| `src/sanity/` | schemas, Studio structure, the editors' guide (`Guide.tsx`), copy merge helpers |
| `sanity.config.ts`, `sanity.cli.ts` | Studio and CLI config (project `yqf1n0yb`, dataset `production`) |
| `src/lib/site.ts` | `SITE_URL`, social links, contact email, canonical/hreflang helper |
| `src/lib/whatsapp.ts` | default WhatsApp number and templates (the CMS overrides them) |
| `src/lib/img.ts` | srcset helper for the WebP brand art in `public/assets/` |
| `scripts/seed-sanity.ts` | one-time seed of the CMS from `data.ts` (uses `createIfNotExists`) |
| `scripts/instagram/import_ig.py` | imports Instagram product posts as unpublished drafts (`fetch`, `list`, `import`; re-runnable, skips imported posts). Which posts are products, their names (from the artwork) and sold state: `picks.json`. All 62 posts were read on 2026-12-08 (12 logged out, 50 in the owner's logged-in browser) |
| `scripts/instagram/import_clients.py` | puts the clients named in Kinetic's Instagram posts (`clients.json`: name, source posts, where the name was read) into Sanity as name-only 'Logo klien' drafts marked *Belum dikonfirmasi*. Fatwa publishes the right ones and deletes the rest; drafts show on previews only |
| `scripts/flatten-halftone.py` | removes the halftone dots from the flat brand PNGs (no redraw); then regenerate the WebP twins |
| `scripts/qa-fatwa.py` | Playwright QA: no price, WA + email links, no halftone, credit once, no placeholders, no console errors (390/1440, EN + ID) |
| `.github/workflows/sanity-backup.yml` | weekly CMS backup |
| `.github/workflows/schedule.yml` | every 15 min: scheduled Journal posts go live + to Threads (calls `/api/schedule`) |
| `src/sanity/stats/Stats.tsx`, `src/app/api/stats/` | Studio "Statistik" tool: visitors (Cloudflare Web Analytics), WhatsApp/email clicks, Threads insights |
| `src/components/TrackClicks.tsx`, `src/app/api/track/` | counts WhatsApp/email CTA clicks (kind via `data-track`, mascot via `data-slug`) into private `secrets.stats.<day>` docs |
| `src/sanity/agenda/` | Studio "Agenda" tool: list, calendar and kanban, quick add, slots and queue |

## How content flows

1. Fatwa edits in `/studio` and clicks **Publish**.
2. A Sanity webhook calls `POST /api/revalidate` (secret `SANITY_REVALIDATE_SECRET`), which runs `revalidateTag("sanity")`.
3. The site shows the change in a few seconds. Without the webhook, pages still refresh every hour.
4. **Vercel preview deployments show drafts as well** (`VERCEL_ENV=preview` in `src/sanity/client.ts`), so content that needs new code can be reviewed before both go live. Production shows published documents only.

Page copy: each `copy_<page>` document in the CMS mirrors a dictionary in `src/i18n/`. A filled CMS field wins;
an empty one falls back to the code. **So after editing a string in code, also change (or clear) it in the CMS**,
or the old CMS value keeps showing. New keys added in code appear in the Studio automatically, empty.

Images uploaded to Sanity are served through its CDN with `auto=format` (AVIF/WebP) and a width cap, so editors
can upload JPG/PNG as they are.

## Accounts and services

Credentials live in Tiyo's enowX vault (by name) or in Vercel env vars, never in the repo.

| Service | What for | Access |
|---|---|---|
| Vercel (project `kineticstudiow`) | hosting, env vars, analytics | vault `vercel` |
| GitHub `Tiyouw/kineticstudiow` | code, Actions backup (secret `SANITY_READ_TOKEN`) | vault `github` |
| Sanity `kineticstudiow-cms` (`yqf1n0yb`) | CMS. Members: Tiyo, Kinetic's Google account | sanity.io/manage |
| Cloudflare (zones `kineticstudiow.com`, `kineticstudiow.my.id`) | DNS + Email Routing (both zones) | vault `cloudflare-tiyo` |
| Google Search Console | indexing (verified by DNS TXT) | Tiyo's Google account |

Env vars (Vercel, production + preview): `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET`,
`SANITY_API_READ_TOKEN`, `SANITY_API_WRITE_TOKEN`, `SANITY_REVALIDATE_SECRET`, `SANITY_STUDIO_*`, `SANITY_API_*`.
Threads/scheduling: `THREADS_APP_ID`, `THREADS_APP_SECRET`, `CRON_SECRET` (Vercel daily cron), `SCHEDULE_SECRET`
(also a GitHub Actions secret: the 15-minute schedule workflow; Vercel Hobby crons run only daily).
Statistik (visitors): `CLOUDFLARE_ANALYTICS_TOKEN` (Account Analytics: Read), `CLOUDFLARE_ACCOUNT_ID`, `CF_SITE_TAG`
(server, for the GraphQL query) and `NEXT_PUBLIC_CF_BEACON_TOKEN` (the public beacon token from Cloudflare → Web Analytics;
the beacon script loads only when it is set). Without them the Statistik tool shows clicks and Threads only.
Optional: `NEXT_PUBLIC_SITE_URL` (overrides the canonical domain), `NEXT_PUBLIC_GSC_VERIFICATION`.

DNS (Cloudflare, **DNS only**, not proxied), the same on both zones:
`A @ 216.198.79.1` and `CNAME www → 428269f923c29648.vercel-dns-017.com`. `kineticstudiow.com` was bought at Spaceship
(nameservers moved to Cloudflare, 2026-11-19). Both zones have Cloudflare Email Routing MX/SPF/DKIM; `.my.id` also keeps
Mailgun (`mail.` subdomain) and the Google verification TXT: never delete them.

Email: `hello@kineticstudiow.com` (shown on the site) and the old `hello@kineticstudiow.my.id` are Cloudflare Email
Routing rules forwarding to Kinetic's Gmail inbox; `admin@` on both zones forwards to Tiyo's. Catch-all is off. Keep the
`.my.id` rules: old mail still arrives there. The site itself sends no email (orders go to WhatsApp).
(Forward only; replying *as* hello@ needs Gmail "Send mail as" with an SMTP service.)

## Backup and restore

Every Monday 03:00 WIB (and on demand: Actions → "Sanity backup" → Run workflow) the CMS is exported
(published documents + images) as a workflow artifact kept 90 days.

Restore: download the artifact, unzip it, then

```bash
SANITY_AUTH_TOKEN=<a write/admin token> npx sanity dataset import kinetic-sanity-<date>.tar.gz production --replace
```

## Moving to a new domain

Done for `kineticstudiow.com` on 2026-11-19 (steps 1–3 and 5 except the email; 4 and 6 are manual). Email moved to
`hello@kineticstudiow.com` the same day (Email Routing on the `.com` zone).

1. Add the domain to the Vercel project; point its DNS at Vercel (DNS only).
2. Set `NEXT_PUBLIC_SITE_URL=https://www.<new>` in Vercel and redeploy (or change the fallback in `src/lib/site.ts`).
3. Make the old `.my.id` domain 301-redirect to the new one (Vercel → Domains → Redirect).
4. Sanity → API → CORS origins: add `https://www.<new>`. Update the Studio URL in sanity.io/manage.
5. Update the hard-coded domain in the share cards (the `opengraph-image.tsx` files), the Studio guide link (`src/sanity/Guide.tsx`) and the email domain in `src/lib/site.ts`, Footer and About, plus Cloudflare Email Routing.
6. Search Console: add the new property and use **Change of address**; submit the new sitemap. Same in Bing Webmaster Tools.

## Gotchas

- Don't call `headers()`/`cookies()` in `src/app/[lang]/not-found.tsx`: Next renders it into every page, so the whole site would turn dynamic. It renders both languages and picks one on the client.
- The 404 for unknown paths is drawn by JavaScript after load (Next 15 sends the layout in the RSC payload only). Status is still 404 and it is noindex. Revisit when upgrading to Next 16.
- Vercel Web Analytics ignores headless/bot visits, so automated checks don't show up there.
- `mix-b` branch / `Kinetic-b` worktree holds the alternative design (Mix B). Keep it.

## Content: Kinetic's own CMS (no Sanity)

- **Admin:** `/admin` (one admin, Fatwa: password only, like the Jagad and FOBA admins; noindex). Shop, Work, Klien (with "Cek klien"), Kontak, Journal & Agenda, Akun Threads, Statistik, Teks halaman, Testimoni, Panduan. Every change is a draft until **Terbitkan**, which updates the site within seconds (`revalidateTag("cms")`).
- **Data:** Cloudflare D1 `kinetic-db` + R2 `kinetic-media` (images: original kept, WebP 480/960/1600, a share JPEG) behind the Worker `cloudflare/kinetic-api` (`kinetic-api.tio-rmx.workers.dev`). Env: `KINETIC_API_URL`, `KINETIC_API_KEY`, `NEXT_PUBLIC_MEDIA_URL`.
- **Migration:** `python scripts/cms/migrate_sanity.py --fetch DIR` (or `--export FILE`): repeatable, with a count check per type.
- **Admin password:** only in the vault entry `kinetic-admin` ("Username and password"; only `PASSWORD` is read). Set or change it with `enowx creds use kinetic-admin -- python scripts/cms/set_admin_password.py`: uploads the PBKDF2 hash, signs every device out. Rate limit: 5 wrong passwords from one IP lock that IP for 15 minutes; 20 from anywhere lock the login for 15 minutes. Sessions: HttpOnly cookie, 30 days, CSRF header on writes.
- **QA:** a separate `kinetic-db-qa` behind `kinetic-api-qa` (`KINETIC_ENV_FILE=.env.qa.local`); `scripts/qa-parity.py OLD NEW`, `scripts/qa-admin.py BASE`.
