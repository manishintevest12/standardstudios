# Standard Studios

Website for **Standard Studios** — podcast, newsroom, ad-stage and rehearsal studios in Mumbai, plus the music academy. Domain: `standardstudios.in`.

Live: https://standard-studios.pages.dev (and `standardstudios.in` once its DNS record is in place).

## What's here

```
public/            the site, deployed as-is (single page, no build step)
  index.html       the whole site: styles, markup and app logic inline
  brand/           logo SVGs and PNGs (plectrum mark, lockup, favicons)
backend/           studioAdmin.ts — the booking API and admin console
docs/              deploy-workflow.yml — the GitHub Actions recipe for auto-deploy
```

## How it works

The page is a single self-contained HTML file. Bookings are not stored in the browser: every slot check and every booking posts to the backend function `studioAdmin` on Base44, which stores records in the `StudioBooking` table and refuses a slot that is already taken. That is why a slot booked on one phone disappears for everyone else.

- Slot booking: room, date, start time and duration → customer details → confirmation with a 4-digit PIN.
- Payment is optional. The default is pay at the studio; the confirmation shows the amount due.
- Studio rental for ad shoots, reels, short ads and full-length films uses the dry-hire or full-production rate.

## Editing

**Site content** — edit `public/index.html` and push to `main`. The workflow deploys it in about a minute.

**Videos** — the hero film and the four studio films are YouTube videos. They can be changed without touching code, from the admin console (see below).

**Bookings** — the admin console lists every booking with the customer's name, phone, email, room, date, hours, amount, status and PIN, and lets you confirm, mark done or cancel. It also holds the YouTube panel and the passcode change.

Admin console: https://superagent-e61bf5c4.base44.app/functions/studioAdmin?page=admin

## Backend

`backend/studioAdmin.ts` is the source of the deployed function of the same name. It is kept here for version history; deploying it is done on Base44, not from this repo.

## Deploying

Automatic deploy on push needs one file that this account cannot commit (GitHub blocks workflow files from OAuth tokens without the `workflow` scope). The ready-made workflow is saved at `docs/deploy-workflow.yml` — copy it to `.github/workflows/deploy.yml` using GitHub's web editor ("Add file → Create new file", type that path, paste, commit). After that, every push to `main` publishes the site.

The workflow needs two repository secrets:

- `CLOUDFLARE_API_TOKEN` — a token with Cloudflare Pages edit rights
- `CLOUDFLARE_ACCOUNT_ID`

Both are already set. To deploy by hand instead:

```
npx wrangler pages deploy public --project-name=standard-studios --branch=main
```

## Domain

`standardstudios.in` is attached to the Cloudflare Pages project. It needs one DNS record at the registrar:

```
CNAME  standardstudios.in  ->  standard-studios.pages.dev
```
