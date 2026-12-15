# Standard Studios

Website for **Standard Studios** — podcast, newsroom, ad-stage and rehearsal studios in Mumbai, plus the music academy. Domain: `standardstudios.in`.

A single-page site with a Node.js backend: slot booking, a booking database and an admin console.

## What's here

```
server.js          the Node app: serves the site, /api booking endpoints, /admin console (no dependencies)
package.json       start script, no dependencies
public/            the site, deployed as-is
  index.html       the whole site: styles, markup and app logic inline
  brand/           logo SVGs and PNGs (plectrum mark, lockup, favicons)
data/              bookings.json and settings.json live here at runtime (not in git)
docs/hostinger.md  how to deploy on Hostinger
```

## Running it

```
npm start                  # http://localhost:3000
ADMIN_PASSCODE=secret npm start
```

Environment: `PORT` (default 3000), `ADMIN_PASSCODE` (default `standard2026` — change it), `DATA_DIR` (default `./data`).

## How booking works

The page posts to `/api` on the same host:

| action | what it does |
| --- | --- |
| `availability` | busy intervals for a room and date |
| `hold` / `book` | creates the booking, refuses a slot already taken, returns a 4-digit PIN |
| `confirm` | marks a held booking confirmed |
| `release` | cancels an unconfirmed hold |
| `lookup` | a customer's bookings by email |
| `enrol` | music academy enrolment |
| `config` | the YouTube video ids used by the site |
| `adminList`, `adminUpdate`, `adminSaveConfig` | console operations, need the passcode |

Payment is optional and defaults to pay at the studio; the confirmation shows the amount due.

If `/api` is unreachable the page falls back to the hosted Base44 function, so an older deployment keeps working.

## Admin console

`/admin` on whatever domain serves the app — bookings with name, phone, email, room, date, hours, amount, status and PIN, with Confirm / Mark done / Cancel, the YouTube panel for the hero and the four studio films, and the passcode change. It is protected by `ADMIN_PASSCODE` and excluded from search engines.

## Deploying

See `docs/hostinger.md`. Push to `main` and pull on the server, or upload and restart the Node app.

The old Cloudflare Pages workflow still exists at `.github/workflows/deploy.yml`. Delete it in GitHub if you no longer want pushes publishing there.
