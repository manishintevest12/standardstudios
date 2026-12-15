#!/usr/bin/env node
/**
 * Standard Studios — Node.js app.
 *
 * Serves the site (public/index.html), the slot-booking API (/api) and the
 * admin console (/admin). No dependencies: plain node:http, so it runs on
 * Hostinger's Node.js setup without a build step.
 *
 *   PORT            port to listen on (Hostinger/Passenger provides it)
 *   ADMIN_PASSCODE  passcode for /admin (default: standard2026)
 *   DATA_DIR        where bookings.json and settings.json live (default: ./data)
 */

'use strict';

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const STATIC_ROOT = __dirname;                 // index.html and brand/ live next to server.js
const ALLOW_EXACT = new Set(['index.html', 'robots.txt', 'favicon.ico']);
const BOOKINGS = path.join(DATA_DIR, 'bookings.json');
const SETTINGS = path.join(DATA_DIR, 'settings.json');

let PASSCODE = process.env.ADMIN_PASSCODE || 'standard2026';

/* ---------------------------------------------------------------- storage */

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fsp.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
}

async function writeJson(file, value) {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(value, null, 2));
  await fsp.rename(tmp, file);
}

const loadBookings = () => readJson(BOOKINGS, []);
const loadSettings = () => readJson(SETTINGS, {});

async function saveSettings(s) {
  await writeJson(SETTINGS, s);
  if (s.passcode) PASSCODE = String(s.passcode);
  return s;
}

async function saveBookings(list) {
  await writeJson(BOOKINGS, list);
}

const isLive = (b) =>
  b.status === 'CONFIRMED' ||
  (b.status === 'HELD' && (!b.holdExpiresAt || new Date(b.holdExpiresAt) > new Date()));

const overlaps = (list, start, dur) =>
  list.some(
    (b) =>
      isLive(b) &&
      start < Number(b.startHour) + Number(b.durationHours) &&
      Number(b.startHour) < start + dur
  );

const newId = () => crypto.randomBytes(9).toString('hex');
const newPin = () => String(1000 + crypto.randomInt(9000));

/* ----------------------------------------------------------------- helpers */

const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const money = (n) => '\u20B9' + Number(n || 0).toLocaleString('en-IN');

const hh = (h) => {
  const x = Math.floor(Number(h) || 0);
  const m = Math.round((Number(h) - x) * 60);
  const y = x % 12 === 0 ? 12 : x % 12;
  return `${y}:${m < 10 ? '0' : ''}${m} ${x < 12 ? 'AM' : 'PM'}`;
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function sendHtml(res, status, html, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    ...headers,
  });
  res.end(html);
}

async function readBody(req, limit = 1e6) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new Error('body too large');
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/* -------------------------------------------------------------- admin auth */

const sessions = new Set();

function cookieValue(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

function isAdmin(req) {
  const token = cookieValue(req, 'ss_admin');
  return Boolean(token && sessions.has(token));
}

function grant(res) {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.add(token);
  res.setHeader('Set-Cookie', `ss_admin=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=86400`);
}

function revoke(req, res) {
  const token = cookieValue(req, 'ss_admin');
  if (token) sessions.delete(token);
  res.setHeader('Set-Cookie', 'ss_admin=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
}

/* ------------------------------------------------------------ admin console */

const KEYS = ['hero', 'podcast', 'news', 'ads', 'music'];
const NAMES = {
  hero: 'Hero film',
  podcast: 'Podcast studio',
  news: 'Newsroom',
  ads: 'Ad stage',
  music: 'Music class',
};

const MARK = `<svg viewBox="0 0 64 64" width="40" height="40" aria-hidden="true"><defs><linearGradient id="ag" x1="14" y1="8" x2="52" y2="58" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#8FF9FF"/><stop offset=".5" stop-color="#00D8FF"/><stop offset="1" stop-color="#0094B4"/></linearGradient></defs><rect x="1" y="1" width="62" height="62" rx="15" fill="#0A0B0E" stroke="#00D8FF" stroke-opacity=".4" stroke-width="1.5"/><path d="M32 8.5c9.5 6.5 20 17.5 16.8 29.5C46 49 39.5 56 32 56s-14-7-16.8-18C12 26 22.5 15 32 8.5Z" fill="url(#ag)"/><path d="M39.6 24.2c0-4-3.4-5.9-7.6-5.9-4.6 0-7.4 2.4-7.4 6 0 4.2 3.9 5.3 7.4 6.2 3.4.9 6.2 1.9 6.2 5.4 0 3.6-3.1 5.1-7.2 5.1-4 0-6.9-1.6-7.2-4.9" fill="none" stroke="#0A0B0E" stroke-width="5.2" stroke-linecap="round"/></svg>`;

const STYLE = `
*{box-sizing:border-box}body{margin:0;background:#0A0B0E;color:#F2F4F8;font:15px/1.55 Inter,system-ui,sans-serif}
.wrap{max-width:1180px;margin:0 auto;padding:28px 18px 70px}
header{display:flex;align-items:center;gap:13px;padding-bottom:20px;border-bottom:1px solid rgba(255,255,255,.09);margin-bottom:24px;flex-wrap:wrap}
h1{font:700 19px 'Space Grotesk',system-ui,sans-serif;margin:0;letter-spacing:-.02em}
h1 em{display:block;font:600 8.5px ui-monospace,monospace;letter-spacing:.32em;color:#00D8FF;font-style:normal;margin-top:4px}
.sp{flex:1}
button,.btn{font:inherit;cursor:pointer;border-radius:8px;border:1px solid rgba(255,255,255,.16);background:#171A22;color:#F2F4F8;padding:8px 13px;text-decoration:none;display:inline-block}
button:hover{border-color:#00D8FF}button.pri{background:#00D8FF;color:#04141A;border-color:#00D8FF;font-weight:600}
button.sm{padding:4px 9px;font-size:12px}button.dan:hover{border-color:#FF4D4D;color:#FF4D4D}
input{font:inherit;background:#12151C;border:1px solid rgba(255,255,255,.14);color:#F2F4F8;border-radius:8px;padding:9px 11px;width:100%}
label{display:block;font:600 10px ui-monospace,monospace;letter-spacing:.14em;color:#8C93A3;margin-bottom:5px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:1px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.09);border-radius:10px;overflow:hidden;margin-bottom:26px}
.stats div{background:#0E1116;padding:16px}
.stats b{display:block;font:700 24px 'Space Grotesk',system-ui,sans-serif;color:#00D8FF}
.stats span{font:600 10px ui-monospace,monospace;letter-spacing:.14em;color:#8C93A3}
h2{font:600 11px ui-monospace,monospace;letter-spacing:.18em;color:#8C93A3;margin:26px 0 12px}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th{text-align:left;font:600 10px ui-monospace,monospace;letter-spacing:.12em;color:#8C93A3;padding:8px 10px;border-bottom:1px solid rgba(255,255,255,.12);white-space:nowrap}
td{padding:10px;border-bottom:1px solid rgba(255,255,255,.07);vertical-align:top}
tr:hover td{background:rgba(0,216,255,.04)}
.tag{font:600 9.5px ui-monospace,monospace;letter-spacing:.1em;padding:3px 7px;border-radius:99px;border:1px solid;white-space:nowrap}
.CONFIRMED{color:#00D8FF;border-color:rgba(0,216,255,.5)}
.HELD{color:#FFC24D;border-color:rgba(255,194,77,.5)}
.CANCELLED,.COMPLETED{color:#8C93A3;border-color:rgba(140,147,163,.5)}
.mut{color:#8C93A3;font-size:12px}
.card{border:1px solid rgba(255,255,255,.09);border-radius:10px;padding:18px;margin-bottom:22px;background:#0E1116}
.vrow{display:grid;grid-template-columns:120px 1fr 1fr 1fr;gap:10px;margin-bottom:10px;align-items:end}
.login{max-width:340px;margin:11vh auto;text-align:center}
.login input{text-align:center;letter-spacing:.2em;margin:16px 0 12px}
.flash{background:rgba(0,216,255,.1);border:1px solid rgba(0,216,255,.35);color:#00D8FF;padding:9px 13px;border-radius:8px;margin-bottom:18px;font-size:13px}
.err{background:rgba(255,77,77,.1);border:1px solid rgba(255,77,77,.4);color:#FF4D4D;padding:9px 13px;border-radius:8px;margin-bottom:18px;font-size:13px}
form.inline{display:inline}
@media(max-width:760px){.vrow{grid-template-columns:1fr}.hide{display:none}td,th{padding:8px 6px}}
`;

const shell = (body) =>
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Standard Studios \u00b7 Admin</title><style>${STYLE}</style><div class="wrap">${body}</div></html>`;

const loginPage = (msg) => shell(`<div class="login">${MARK}
  <h1 style="margin-top:14px">Standard Studios<em>ADMIN CONSOLE</em></h1>
  ${msg ? `<div class="err">${esc(msg)}</div>` : ''}
  <form method="post" action="/admin"><input type="hidden" name="action" value="login">
  <label style="text-align:left">PASSCODE</label>
  <input type="password" name="pass" placeholder="\u2022\u2022\u2022\u2022\u2022\u2022" autofocus required>
  <button class="pri" style="width:100%">Open console</button></form>
  <p class="mut" style="margin-top:16px">Bookings, slots and YouTube settings.</p></div>`);

async function dashboard(flash, error) {
  const list = (await loadBookings()).sort((a, b) => (a.date < b.date ? 1 : -1));
  const settings = await loadSettings();
  const cfg = settings.videos || {};
  const live = list.filter((b) => b.status === 'CONFIRMED');
  const held = list.filter((b) => b.status === 'HELD' && isLive(b));
  const revenue = live.reduce((s, b) => s + Number(b.totalInr || 0), 0);

  const rowsHtml = list
    .map((b) => {
      const st = String(b.status || '');
      const form = (action, status, label, cls) =>
        `<form class="inline" method="post" action="/admin"><input type="hidden" name="action" value="${action}"><input type="hidden" name="id" value="${esc(b.id)}"><input type="hidden" name="status" value="${status}"><button class="sm ${cls || ''}">${label}</button></form>`;
      const acts = [
        st === 'HELD' ? form('setStatus', 'CONFIRMED', 'Confirm', 'pri') : '',
        st === 'CONFIRMED' ? form('setStatus', 'COMPLETED', 'Mark done') : '',
        st !== 'CANCELLED' ? form('setStatus', 'CANCELLED', 'Cancel', 'dan') : '',
      ].join(' ');
      return `<tr>
      <td><b>${esc(b.date)}</b><div class="mut">${hh(b.startHour)} \u2013 ${hh(Number(b.startHour) + Number(b.durationHours))}</div></td>
      <td>${esc(b.zone)}<div class="mut">${esc(b.packageName || '')}</div></td>
      <td>${esc(b.customerName || '\u2014')}<div class="mut">${esc(b.customerPhone || '')}${b.customerEmail ? '<br>' + esc(b.customerEmail) : ''}</div></td>
      <td class="hide">${money(b.totalInr)}</td>
      <td><span class="tag ${esc(st)}">${esc(st)}</span>${b.accessPin ? `<div class="mut">PIN ${esc(b.accessPin)}</div>` : ''}</td>
      <td>${acts}</td></tr>`;
    })
    .join('');

  const videoRows = KEYS.map((k) => {
    const v = cfg[k] || {};
    return `<div class="vrow"><label style="margin:0">${NAMES[k].toUpperCase()}</label>
      <input name="v_${k}" value="${esc(v.id || '')}" placeholder="video id or link">
      <input name="t_${k}" value="${esc(v.title || '')}" placeholder="Title">
      <input name="b_${k}" value="${esc(v.by || '')}" placeholder="Credit / channel"></div>`;
  }).join('');

  return shell(`
  <header>${MARK}<h1>Standard Studios<em>BOOKINGS &amp; SLOTS</em></h1><div class="sp"></div>
    <a class="btn" href="/" target="_blank" rel="noopener">View site</a>
    <a class="btn" href="/admin">Refresh</a>
    <form class="inline" method="post" action="/admin"><input type="hidden" name="action" value="logout"><button class="sm">Lock</button></form>
  </header>
  ${flash ? `<div class="flash">${esc(flash)}</div>` : ''}
  ${error ? `<div class="err">${esc(error)}</div>` : ''}
  <div class="stats">
    <div><b>${money(revenue)}</b><span>CONFIRMED VALUE</span></div>
    <div><b>${live.length}</b><span>CONFIRMED</span></div>
    <div><b>${held.length}</b><span>ON HOLD</span></div>
    <div><b>${list.length}</b><span>ALL RECORDS</span></div>
  </div>
  <h2>BOOKINGS</h2>
  <div class="card"><table><thead><tr><th>Slot</th><th>Room</th><th>Who booked</th><th class="hide">Total</th><th>Status</th><th></th></tr></thead>
  <tbody>${rowsHtml || '<tr><td colspan="6" class="mut">No bookings yet. Every booking made on the site appears here instantly.</td></tr>'}</tbody></table></div>
  <h2>YOUTUBE VIDEOS</h2>
  <div class="card">
    <p class="mut" style="margin:0 0 14px">Paste a YouTube link or the 11-character id. The site picks it up on its next load.</p>
    <form method="post" action="/admin"><input type="hidden" name="action" value="saveVideos">
      ${videoRows}
      <button class="pri" style="margin-top:8px">Save videos</button>
    </form>
  </div>
  <h2>PASSCODE</h2>
  <div class="card">
    <p class="mut" style="margin:0 0 14px">Change the passcode you type to open this console.</p>
    <form method="post" action="/admin" class="vrow" style="grid-template-columns:1fr 1fr auto">
      <input type="hidden" name="action" value="changePass">
      <div><label>NEW PASSCODE</label><input name="newpass" type="password" minlength="4" required placeholder="at least 4 characters"></div>
      <div><label>CONFIRM</label><input name="newpass2" type="password" minlength="4" required placeholder="repeat it"></div>
      <button class="pri">Update</button>
    </form>
  </div>`);
}

/* -------------------------------------------------------------- API actions */

async function handleApi(body) {
  const a = String(body.action || '');
  const bookings = await loadBookings();
  const settings = await loadSettings();

  if (a === 'availability') {
    const busy = bookings
      .filter((b) => b.zone === body.zone && b.date === body.date && isLive(b))
      .map((b) => [Number(b.startHour), Number(b.startHour) + Number(b.durationHours)]);
    return { ok: true, busy };
  }

  if (a === 'hold' || a === 'book') {
    const start = Number(body.startHour);
    const dur = Number(body.durationHours);
    if (!body.zone || !body.date || !(dur > 0)) return { ok: false, error: 'Missing slot details.' };
    const sameDay = bookings.filter((b) => b.zone === body.zone && b.date === body.date);
    if (overlaps(sameDay, start, dur))
      return { ok: false, conflict: true, error: 'Sorry, that slot was just taken. Pick another time.' };
    const rec = {
      id: newId(),
      zone: body.zone,
      packageName: body.pkg || '',
      date: body.date,
      startHour: start,
      durationHours: dur,
      addons: Array.isArray(body.addons) ? body.addons : [],
      customerName: body.name || '',
      customerEmail: body.email || '',
      customerPhone: body.phone || '',
      totalInr: Number(body.totalInr || body.total || 0),
      status: 'CONFIRMED',
      accessPin: newPin(),
      scriptNote: body.note || '',
      createdAt: new Date().toISOString(),
    };
    bookings.push(rec);
    await saveBookings(bookings);
    return { ok: true, booking: rec };
  }

  if (a === 'confirm') {
    const rec = bookings.find((b) => b.id === body.id);
    if (!rec) return { ok: false, error: 'Hold not found. Please pick the slot again.' };
    rec.status = 'CONFIRMED';
    rec.accessPin = rec.accessPin || newPin();
    await saveBookings(bookings);
    return { ok: true, booking: rec };
  }

  if (a === 'release') {
    const rec = bookings.find((b) => b.id === body.id);
    if (rec && rec.status !== 'CONFIRMED') {
      rec.status = 'CANCELLED';
      await saveBookings(bookings);
    }
    return { ok: true };
  }

  if (a === 'lookup') {
    const email = String(body.email || '').toLowerCase();
    return {
      ok: true,
      bookings: bookings
        .filter((b) => String(b.customerEmail || '').toLowerCase() === email)
        .map((b) => ({
          id: b.id, zone: b.zone, pkg: b.packageName, date: b.date, startHour: b.startHour,
          durationHours: b.durationHours, status: b.status, accessPin: b.accessPin, totalInr: b.totalInr,
        })),
    };
  }

  if (a === 'enrol') {
    const enrolments = settings.enrolments || [];
    const rec = {
      id: newId(),
      track: body.track || '', mode: body.mode || '', plan: body.plan || '',
      studentName: body.name || '', studentEmail: body.email || '', studentPhone: body.phone || '',
      preferredDate: body.date || '', totalInr: Number(body.total || 0),
      status: 'NEW', createdAt: new Date().toISOString(),
    };
    enrolments.push(rec);
    settings.enrolments = enrolments;
    await saveSettings(settings);
    return { ok: true, enrollment: { id: rec.id } };
  }

  if (a === 'config') return { ok: true, config: settings.videos || null };

  if (body.pass !== PASSCODE) return { ok: false, error: 'Wrong passcode.' };

  if (a === 'adminList') {
    const live = bookings.filter((b) => b.status === 'CONFIRMED');
    return {
      ok: true,
      bookings,
      summary: {
        total: bookings.length,
        confirmed: live.length,
        held: bookings.filter((b) => b.status === 'HELD' && isLive(b)).length,
        revenue: live.reduce((s, b) => s + Number(b.totalInr || 0), 0),
      },
    };
  }

  if (a === 'adminUpdate') {
    const rec = bookings.find((b) => b.id === body.id);
    if (!rec) return { ok: false, error: 'Booking not found.' };
    rec.status = body.status;
    await saveBookings(bookings);
    return { ok: true };
  }

  if (a === 'adminSaveConfig') {
    settings.videos = body.data || {};
    await saveSettings(settings);
    return { ok: true, config: settings.videos };
  }

  return { ok: false, error: 'Unknown action: ' + a };
}

/* ------------------------------------------------------------------ routing */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

async function serveStatic(res, relPath) {
  const rel = String(relPath || '').replace(/^\/+/, '');
  const target = rel === '' ? 'index.html' : rel;
  // allowlist only: the site file, a couple of root files and brand assets.
  const allowed = ALLOW_EXACT.has(target) || /^brand\/[A-Za-z0-9._-]+$/.test(target);
  if (!allowed) return notFound(res);
  const file = path.join(STATIC_ROOT, target);
  if (!file.startsWith(STATIC_ROOT)) return notFound(res);
  try {
    const data = await fsp.readFile(file);
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=3600',
    });
    res.end(data);
  } catch {
    return notFound(res);
  }
}

function notFound(res) {
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><meta charset="utf-8"><title>Not found</title><p style="font:16px system-ui;padding:40px">Not found. <a href="/">Back to Standard Studios</a></p>');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;

  try {
    if (req.method === 'GET' && (p === '/' || p === '/index.html')) {
      return serveStatic(res, 'index.html');
    }

    if (p === '/health') return send(res, 200, { ok: true, service: 'standard-studios', uptime: process.uptime() });

    if (p === '/api' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req)) || '{}');
      const out = await handleApi(body);
      return send(res, 200, out);
    }

    if (p === '/admin') {
      if (req.method === 'GET') {
        if (!isAdmin(req)) return sendHtml(res, 200, loginPage());
        return sendHtml(res, 200, await dashboard());
      }
      if (req.method === 'POST') {
        const raw = await readBody(req);
        const form = Object.fromEntries(new URLSearchParams(raw));
        const action = form.action;

        if (action === 'logout') {
          revoke(req, res);
          return sendHtml(res, 200, loginPage());
        }
        if (action === 'login') {
          if (form.pass !== PASSCODE) return sendHtml(res, 200, loginPage('Wrong passcode.'));
          grant(res);
          return sendHtml(res, 200, await dashboard());
        }
        if (!isAdmin(req) && form.pass !== PASSCODE) return sendHtml(res, 200, loginPage('Wrong passcode.'));
        if (!isAdmin(req)) grant(res);

        const settings = await loadSettings();

        if (action === 'setStatus' && form.id && form.status) {
          const bookings = await loadBookings();
          const rec = bookings.find((b) => b.id === form.id);
          if (rec) {
            rec.status = form.status;
            await saveBookings(bookings);
          }
          return sendHtml(res, 200, await dashboard(`Booking marked ${form.status.toLowerCase()}.`));
        }

        if (action === 'saveVideos') {
          const data = {};
          for (const k of KEYS) {
            let id = (form['v_' + k] || '').trim();
            const m = id.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
            if (m) id = m[1];
            data[k] = { id, title: (form['t_' + k] || '').trim(), by: (form['b_' + k] || '').trim() };
          }
          settings.videos = data;
          await saveSettings(settings);
          return sendHtml(res, 200, await dashboard('YouTube videos saved. The site uses them on next load.'));
        }

        if (action === 'changePass') {
          const next = String(form.newpass || '');
          if (next.length < 4) return sendHtml(res, 200, await dashboard(undefined, 'Passcode must be at least 4 characters.'));
          if (next !== form.newpass2) return sendHtml(res, 200, await dashboard(undefined, 'The two passcodes do not match.'));
          settings.passcode = next;
          await saveSettings(settings);
          return sendHtml(res, 200, await dashboard('Passcode changed. Use the new one next time.'));
        }

        return sendHtml(res, 200, await dashboard());
      }
    }

    if (req.method === 'GET') return serveStatic(res, decodeURIComponent(p).replace(/^\/+/, ''));

    return send(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (err) {
    console.error('[standard-studios]', err && err.message);
    return send(res, 500, { ok: false, error: 'Server error' });
  }
});

if (require.main === module) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  loadSettings().then((s) => {
    if (s.passcode) PASSCODE = String(s.passcode);
    server.listen(PORT, () => {
      console.log(`Standard Studios running on http://localhost:${PORT}  (data: ${DATA_DIR})`);
    });
  });
}

module.exports = server;
