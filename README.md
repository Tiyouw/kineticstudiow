# Kinetic Studiow — website

Portfolio + premade illustration showcase for **Kinetic Studiow** (Fatwa, retro cartoon mascot illustrator, Jember).
Built by **tiyoouw** (Tiyo). **Showcase only:** no cart, no checkout and no prices anywhere (pages, JSON-LD, OG, CMS output).
A product page has "Ask via WhatsApp" (prefilled message naming the product) and "Email" (mailto with the subject filled in).
CMS texts that name a price fall back to the code's text (`hasPrice` in `src/cms/copy.ts`).

- Live: https://www.kineticstudiow.com (the apex `kineticstudiow.com` redirects to `www`). The old
  `kineticstudiow.my.id` and `www.kineticstudiow.my.id` 308-redirect to `https://www.kineticstudiow.com`, keeping the path
- Editors use https://www.kineticstudiow.com/admin.
- Repo: github.com/Tiyouw/kineticstudiow (public). A push to `main` deploys to production on Vercel.

## Stack

- Next.js 15.5 (App Router), React 19, TypeScript, plain CSS
- Custom CMS on Cloudflare D1 and R2
- Vercel hosting + Web Analytics
- Languages: English is the default with **no prefix** (`/`, `/work`, `/shop/x`); Indonesian lives under `/id`
  (`/id`, `/id/work`). `src/middleware.ts` rewrites unprefixed paths to the `[lang]="en"` route and 308-redirects
  old `/en/...` URLs to the unprefixed path. No language detection: without `/id` a visitor always gets English.
  Build links with `localePath()` / `href()` from `src/lib/i18n.ts`, never by hand.
- Old domain: `vercel.json` redirects `(www.)kineticstudiow.my.id/*` (and `/en/*`) to the final `.com` URL in one hop.

## Develop

```bash
npm install
vercel env pull .env.local
npm run dev                  # http://localhost:3000 (English), /id (Indonesian)
```


## Where things are

| Path | What |
|---|---|
| `src/app/[lang]/` | pages: home, work, shop, shop/[slug], custom-order, about, not-found, catch-all 404 |
| `public/assets/zine/spin-it-loud/` | the Spin It Loud zine AR page (`/zine/spin-it-loud`, `/id/zine/spin-it-loud`): static `en.html`/`id.html` + assets, no site chrome; `src/middleware.ts` rewrites the two URLs to them. Built by `ar/build.py` in the kinetic-spin-it-loud repo. Credit: Motion & AR by tiyoouw.com |
| `src/app/admin/` | CMS editor |
| `src/cms/` | storage, authentication and publication |
| `src/app/sitemap.ts`, `robots.ts` | SEO endpoints (all pages × both languages, hreflang) |
| `src/app/[lang]/**/opengraph-image.tsx` | share cards (site + one per product) |
| `src/content/index.ts` | public content getters |
| `src/i18n/` | page copy in EN and ID; the code defaults for the CMS "Teks halaman" docs |
| `src/lib/site.ts` | `SITE_URL`, social links, contact email, canonical/hreflang helper |
| `src/lib/whatsapp.ts` | default WhatsApp number and templates (the CMS overrides them) |
| `src/lib/img.ts` | srcset helper for the WebP brand art in `public/assets/` |
| `scripts/instagram/import_ig.py` | read and classify public posts locally (fetch, list) |
| `scripts/flatten-halftone.py` | removes the halftone dots from the flat brand PNGs (no redraw); then regenerate the WebP twins |
| `scripts/qa-fatwa.py` | Playwright QA: no price, WA + email links, no halftone, credit once, no placeholders, no console errors (390/1440, EN + ID) |
| `.github/workflows/d1-backup.yml` | nightly D1 snapshot |
| `.github/workflows/schedule.yml` | every 15 min: scheduled Journal posts go live + to Threads (calls `/api/schedule`) |
| `src/components/TrackClicks.tsx`, `src/app/api/track/` | counts WhatsApp/email CTA clicks (kind via `data-track`, mascot via `data-slug`) into private `secrets.stats.<day>` docs |

## Content updates

Publishing in the admin invalidates the CMS cache. Protected Vercel previews include drafts.
Page copy: each `copy_<page>` document in the CMS mirrors a dictionary in `src/i18n/`. A filled CMS field wins;
an empty one falls back to the code. **So after editing a string in code, also change (or clear) it in the CMS**,
or the old CMS value keeps showing. New keys added in code appear in the admin automatically, empty.


## Accounts and services

Credentials live in Tiyo's enowX vault (by name) or in Vercel env vars, never in the repo.

| Service | What for | Access |
|---|---|---|
| Vercel (project `kineticstudiow`) | hosting, env vars, analytics | vault `vercel` |
| GitHub `Tiyouw/kineticstudiow` | code and Actions | vault `github` |
| Cloudflare (zones `kineticstudiow.com`, `kineticstudiow.my.id`) | DNS + Email Routing (both zones) | vault `cloudflare-tiyo` |
| Google Search Console | indexing (verified by DNS TXT) | Tiyo's Google account |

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

GitHub Actions calls `POST /api/backup` at 19:17 UTC (02:17 WIB) or on manual dispatch from main.
It uses the existing `SCHEDULE_SECRET`. The production server reads the schema and all five application tables
in one D1 batch and writes gzip JSON to private R2 via the Worker. No dump passes through GitHub.
Keep the 30-day expiry rule scoped to `kinetic-backups/d1/nightly/`. The archive includes private data,
sessions and authentication material. Media files stay in `kinetic-media`. Only image metadata is in D1.

Test restores offline in an empty SQLite database. Decompress the v1 JSON, execute each `schema[].sql` in order,
then parameterize inserts from `rows[table]` using the row keys as columns. Compare row counts and run
`PRAGMA integrity_check`. Invalidate sessions before bringing a restored database online.

## Moving to a new domain

Domain and email moved on 2026-11-19.

1. Add the domain to the Vercel project; point its DNS at Vercel (DNS only).
2. Set `NEXT_PUBLIC_SITE_URL=https://www.<new>` in Vercel and redeploy (or change the fallback in `src/lib/site.ts`).
3. Make the old `.my.id` domain 301-redirect to the new one (Vercel → Domains → Redirect).
4. Update share cards, site email and Cloudflare Email Routing.
5. Search Console: add the new property and use **Change of address**; submit the new sitemap. Same in Bing Webmaster Tools.

## Gotchas

- Don't call `headers()`/`cookies()` in `src/app/[lang]/not-found.tsx`: Next renders it into every page, so the whole site would turn dynamic. It renders both languages and picks one on the client.
- The 404 for unknown paths is drawn by JavaScript after load (Next 15 sends the layout in the RSC payload only). Status is still 404 and it is noindex. Revisit when upgrading to Next 16.
- Vercel Web Analytics ignores headless/bot visits, so automated checks don't show up there.
- `mix-b` branch / `Kinetic-b` worktree holds the alternative design (Mix B). Keep it.

## Content management

- **Admin:** `/admin` (one admin, Fatwa: password only, like the Jagad and FOBA admins; noindex). Shop, Work, Klien (with "Cek klien"), Kontak, Journal & Agenda, Akun Threads, Statistik, Teks halaman, Testimoni, Panduan. Every change is a draft until **Terbitkan**, which updates the site within seconds (`revalidateTag("cms")`).
- **Data:** Cloudflare D1 `kinetic-db` + R2 `kinetic-media` (images: original kept, WebP 480/960/1600, a share JPEG) behind the Worker `cloudflare/kinetic-api` (`kinetic-api.tio-rmx.workers.dev`). Env: `KINETIC_API_URL`, `KINETIC_API_KEY`, `NEXT_PUBLIC_MEDIA_URL`.
- **Admin password:** only in the vault entry `kinetic-admin` ("Username and password"; only `PASSWORD` is read). Set or change it with `enowx creds use kinetic-admin -- python scripts/cms/set_admin_password.py`: uploads the PBKDF2 hash, signs every device out. Rate limit: 5 wrong passwords from one IP lock that IP for 15 minutes; 20 from anywhere lock the login for 15 minutes. Sessions: HttpOnly cookie, 30 days, CSRF header on writes.
- **QA:** a separate `kinetic-db-qa` behind `kinetic-api-qa` (`KINETIC_ENV_FILE=.env.qa.local`); `scripts/qa-parity.py OLD NEW`, `scripts/qa-admin.py BASE`.
