# Deploying Standard Studios on Hostinger

The site is a Node.js app: `server.js` serves the page, the slot-booking API (`/api`) and the admin console (`/admin`). It has **no dependencies**, so there is nothing to compile and `npm install` finishes instantly.

## 1. Upload the files

Any of these works; Git is the one that makes future updates a single push.

**Git (recommended)** — hPanel → *Advanced* → *Git* → create a repository, clone
`https://github.com/manishintevest12/standardstudios.git` into a folder such as `~/standardstudios`, branch `main`. Hostinger can give you a webhook URL so a push re-deploys.

**File Manager** — upload `standard-studios-node.zip` into `~/standardstudios` and extract it.

Files that must be in the app folder: `server.js`, `package.json`, `index.html` + `brand/` at the root.

## 2. Create the Node.js app

hPanel → *Advanced* → *Node.js* (Business/Cloud plans; on a plan without Node.js support this step does not exist and you need to upgrade or use a VPS).

- Application root: `standardstudios`
- Application startup file: `server.js`
- Node.js version: 18 or newer
- Then *Run NPM install* (no dependencies, finishes in seconds) and *Restart*.

## 3. Environment

In the Node.js panel add:

```
ADMIN_PASSCODE=<pick a strong passcode>
DATA_DIR=./data
```

`PORT` is provided by the hosting panel — do not set it. The app binds to it automatically.

## 4. Domain

`standardstudios.in` already points at this Hostinger account, so once the Node.js app is running on the domain the site is live on it. No DNS change is needed, and the old Cloudflare Pages CNAME is no longer required.

## 5. After it is live

- Bookings are written to `data/bookings.json` inside the app folder. Back that file up (it is the booking database).
- The admin console is at `https://standardstudios.in/admin`, protected by `ADMIN_PASSCODE`. Change the passcode there whenever you like; it is stored in `data/settings.json`.
- The hero film and the four studio films are YouTube videos you can change from the console.

## Local run

```
npm start            # http://localhost:3000
ADMIN_PASSCODE=secret npm start
```

## Deploying by hand

Replace `index.html` + `brand/` at the root, `server.js` and `package.json` on the server, then press *Restart* in the Node.js panel. `data/` is never overwritten by a deploy, so bookings survive.
