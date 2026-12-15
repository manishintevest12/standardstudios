import { createClientFromRequest } from 'npm:@base44/sdk@0.8.65';

/**
 * Standard Studios — booking backend + admin console.
 *   GET  ?page=admin  -> admin console (server rendered, no JS needed)
 *   POST JSON {action}-> public: availability | hold | confirm | release | lookup | enrol | config
 *                       admin: adminList | adminUpdate | adminSaveConfig (need pass)
 *   POST form        -> console actions: login | setStatus | saveVideos
 * Bookings live in StudioBooking so the owner sees every slot from any device.
 */

const ENV_PASS = Deno.env.get('STUDIO_ADMIN_PASSCODE') || '';

/** Passcode lives in SiteSetting key 'admin' so it can be changed from the console.
 *  Until one is stored, the env secret (or the default) is accepted. */
async function resolvePass(E: any): Promise<string> {
  const rec = rows(await E.SiteSetting.filter({ key: 'admin' }))[0];
  const stored = rec?.data?.passcode;
  if (stored) return String(stored);
  return ENV_PASS || 'standard2026';
}
const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const html = (body: string) =>
  new Response(body, { status: 200, headers: { ...CORS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

const rows = (r: any): any[] => (Array.isArray(r) ? r : (r?.items ?? []));
const isLive = (b: any) =>
  b.status === 'CONFIRMED' ||
  (b.status === 'HELD' && (!b.holdExpiresAt || new Date(b.holdExpiresAt).getTime() > Date.now()));
const overlaps = (list: any[], start: number, dur: number) =>
  list.some((b) => isLive(b) && start < Number(b.startHour) + Number(b.durationHours) && Number(b.startHour) < start + dur);

const esc = (s: any) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const money = (n: any) => '\u20B9' + Number(n || 0).toLocaleString('en-IN');
const hh = (h: number) => {
  const x = Math.floor(h), m = Math.round((h - x) * 60), y = x % 12 === 0 ? 12 : x % 12;
  return `${y}:${m < 10 ? '0' : ''}${m} ${x < 12 ? 'AM' : 'PM'}`;
};

const KEYS = ['hero', 'podcast', 'news', 'ads', 'music'];
const NAMES: Record<string, string> = {
  hero: 'Hero film', podcast: 'Podcast studio', news: 'Newsroom', ads: 'Ad stage', music: 'Music class',
};

const MARK = `<svg viewBox="0 0 64 64" width="40" height="40" aria-hidden="true"><defs><linearGradient id="ag" x1="14" y1="8" x2="52" y2="58" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#8FF9FF"/><stop offset=".5" stop-color="#00D8FF"/><stop offset="1" stop-color="#0094B4"/></linearGradient></defs><rect x="1" y="1" width="62" height="62" rx="15" fill="#0A0B0E" stroke="#00D8FF" stroke-opacity=".4" stroke-width="1.5"/><path d="M32 8.5c9.5 6.5 20 17.5 16.8 29.5C46 49 39.5 56 32 56s-14-7-16.8-18C12 26 22.5 15 32 8.5Z" fill="url(#ag)"/><path d="M39.6 24.2c0-4-3.4-5.9-7.6-5.9-4.6 0-7.4 2.4-7.4 6 0 4.2 3.9 5.3 7.4 6.2 3.4.9 6.2 1.9 6.2 5.4 0 3.6-3.1 5.1-7.2 5.1-4 0-6.9-1.6-7.2-4.9" fill="none" stroke="#0A0B0E" stroke-width="5.2" stroke-linecap="round"/></svg>`;

const SHELL = (body: string) => `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Standard Studios · Admin</title>
<style>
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
</style><div class="wrap">${body}</div></html>`;

function loginPage(msg?: string) {
  return SHELL(`<div class="login">${MARK}
  <h1 style="margin-top:14px">Standard Studios<em>ADMIN CONSOLE</em></h1>
  ${msg ? `<div class="err">${esc(msg)}</div>` : ''}
  <form method="post"><input type="hidden" name="action" value="login">
  <label style="text-align:left">PASSCODE</label>
  <input type="password" name="pass" placeholder="••••••" autofocus required>
  <button class="pri" style="width:100%">Open console</button></form>
  <p class="mut" style="margin-top:16px">Bookings, slots and YouTube settings.</p></div>`);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url);
  const base44 = createClientFromRequest(req);
  const E = base44.asServiceRole.entities;

  if (req.method === 'GET') {
    if (url.searchParams.get('page') === 'admin') return html(loginPage());
    return json({ ok: true, service: 'standard-studios', admin: url.origin + url.pathname + '?page=admin' });
  }

  const ct = (req.headers.get('content-type') || '').toLowerCase();

  // ---- console form posts (no JS required) ----
  if (ct.includes('application/x-www-form-urlencoded')) {
    const fd = await req.formData();
    const f: Record<string, string> = {};
    fd.forEach((v, k) => { f[k] = String(v); });
    const PASS = await resolvePass(E);
    if (f.pass !== PASS) return html(loginPage('Wrong passcode.'));
    try {
      if (f.action === 'setStatus' && f.id && f.status) {
        const rec = rows(await E.StudioBooking.filter({ id: f.id }))[0];
        if (rec) await E.StudioBooking.update(rec.id, { status: f.status });
        return html(await dashboard(E, f.pass, `Booking marked ${f.status.toLowerCase()}.`));
      }
      if (f.action === 'changePass' && (f.newpass || '').length >= 4) {
        const existing = rows(await E.SiteSetting.filter({ key: 'admin' }))[0];
        if (existing) await E.SiteSetting.update(existing.id, { data: { passcode: f.newpass }, updatedNote: new Date().toISOString() });
        else await E.SiteSetting.create({ key: 'admin', data: { passcode: f.newpass }, updatedNote: new Date().toISOString() });
        return html(await dashboard(E, f.newpass, 'Passcode changed. Use the new one next time.'));
      }
      if (f.action === 'saveVideos') {
        const data: any = {};
        KEYS.forEach((k) => {
          let id = (f['v_' + k] || '').trim();
          const m = id.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
          if (m) id = m[1];
          data[k] = { id, title: (f['t_' + k] || '').trim(), by: (f['b_' + k] || '').trim() };
        });
        const existing = rows(await E.SiteSetting.filter({ key: 'videos' }))[0];
        if (existing) await E.SiteSetting.update(existing.id, { data, updatedNote: new Date().toISOString() });
        else await E.SiteSetting.create({ key: 'videos', data, updatedNote: new Date().toISOString() });
        return html(await dashboard(E, f.pass, 'YouTube videos saved. The site uses them on next load.'));
      }
      return html(await dashboard(E, f.pass));
    } catch (err: any) {
      return html(await dashboard(E, f.pass, undefined, String(err?.message || err)));
    }
  }

  const b: any = await req.json().catch(() => ({}));
  const a = String(b.action || '');
  const admin = b.pass === (await resolvePass(E));

  try {
    if (a === 'availability') {
      const list = rows(await E.StudioBooking.filter({ zone: b.zone, date: b.date }));
      return json({ ok: true, busy: list.filter(isLive).map((x: any) => [Number(x.startHour), Number(x.startHour) + Number(x.durationHours)]) });
    }

    if (a === 'hold' || a === 'book') {
      const list = rows(await E.StudioBooking.filter({ zone: b.zone, date: b.date }));
      if (overlaps(list, Number(b.startHour), Number(b.durationHours)))
        return json({ ok: false, conflict: true, error: 'Sorry, that slot was just taken. Pick another time.' });
      const rec = await E.StudioBooking.create({
        zone: b.zone,
        packageName: b.pkg || b.packageName || '',
        date: b.date,
        startHour: Number(b.startHour),
        durationHours: Number(b.durationHours),
        addons: Array.isArray(b.addons) ? b.addons : [],
        customerName: b.name || '',
        customerEmail: b.email || '',
        customerPhone: b.phone || '',
        totalInr: Number(b.totalInr || b.total || 0),
        status: 'CONFIRMED',
        accessPin: String(1000 + Math.floor(Math.random() * 9000)),
        scriptNote: b.note || '',
      });
      return json({ ok: true, booking: { ...rec, id: rec.id } });
    }

    if (a === 'confirm') {
      const rec = rows(await E.StudioBooking.filter({ id: b.id }))[0];
      if (!rec) return json({ ok: false, error: 'Hold not found. Please pick the slot again.' });
      const pin = String(1000 + Math.floor(Math.random() * 9000));
      await E.StudioBooking.update(rec.id, { status: 'CONFIRMED', accessPin: pin });
      return json({ ok: true, booking: { ...rec, status: 'CONFIRMED', accessPin: pin } });
    }

    if (a === 'release') {
      const rec = rows(await E.StudioBooking.filter({ id: b.id }))[0];
      if (rec && rec.status !== 'CONFIRMED') await E.StudioBooking.update(rec.id, { status: 'CANCELLED' });
      return json({ ok: true });
    }

    if (a === 'lookup') {
      const list = rows(await E.StudioBooking.filter({ customerEmail: String(b.email || '').toLowerCase() }));
      return json({
        ok: true,
        bookings: list.map((x: any) => ({
          id: x.id, zone: x.zone, pkg: x.packageName, date: x.date, startHour: x.startHour,
          durationHours: x.durationHours, status: x.status, accessPin: x.accessPin, totalInr: x.totalInr,
        })),
      });
    }

    if (a === 'enrol') {
      const rec = await E.AcademyEnrollment.create({
        track: b.track || '', mode: b.mode || '', plan: b.plan || '', studentName: b.name || '',
        studentEmail: b.email || '', studentPhone: b.phone || '', preferredDate: b.date || '',
        totalInr: Number(b.total || 0), status: 'NEW',
      });
      return json({ ok: true, enrollment: { id: rec.id } });
    }

    if (a === 'initPass') {
      const existing = rows(await E.SiteSetting.filter({ key: 'admin' }))[0];
      if (existing?.data?.passcode) return json({ ok: true, stored: true });
      if (!b.pass) return json({ ok: false, error: 'No passcode supplied.' }, 400);
      await E.SiteSetting.create({ key: 'admin', data: { passcode: String(b.pass) }, updatedNote: 'bootstrap' });
      return json({ ok: true, stored: true });
    }

    if (a === 'config') {
      const rec = rows(await E.SiteSetting.filter({ key: 'videos' }))[0];
      return json({ ok: true, config: rec?.data || null });
    }

    // ---- admin only ----
    if (!admin) return json({ ok: false, error: 'Wrong passcode.' }, 401);

    if (a === 'adminList') {
      const list = rows(await E.StudioBooking.list('-date', 500, 0));
      const live = list.filter((x: any) => x.status === 'CONFIRMED');
      return json({
        ok: true,
        bookings: list,
        summary: {
          total: list.length,
          confirmed: live.length,
          held: list.filter((x: any) => x.status === 'HELD' && isLive(x)).length,
          revenue: live.reduce((s: number, x: any) => s + Number(x.totalInr || 0), 0),
        },
      });
    }

    if (a === 'adminUpdate') {
      const rec = rows(await E.StudioBooking.filter({ id: b.id }))[0];
      if (!rec) return json({ ok: false, error: 'Booking not found.' });
      await E.StudioBooking.update(rec.id, { status: b.status });
      return json({ ok: true });
    }

    if (a === 'adminSaveConfig') {
      const existing = rows(await E.SiteSetting.filter({ key: 'videos' }))[0];
      const data = b.data || {};
      if (existing) await E.SiteSetting.update(existing.id, { data, updatedNote: new Date().toISOString() });
      else await E.SiteSetting.create({ key: 'videos', data, updatedNote: new Date().toISOString() });
      return json({ ok: true, config: data });
    }

    return json({ ok: false, error: 'Unknown action: ' + a }, 400);
  } catch (err: any) {
    return json({ ok: false, error: String(err?.message || err) }, 500);
  }
});

async function dashboard(E: any, pass: string, flash?: string, error?: string) {
  const list = rows(await E.StudioBooking.list('-date', 500, 0));
  const cfg = rows(await E.SiteSetting.filter({ key: 'videos' }))[0]?.data || {};
  const live = list.filter((x: any) => x.status === 'CONFIRMED');
  const held = list.filter((x: any) => x.status === 'HELD' && isLive(x));
  const revenue = live.reduce((s: number, x: any) => s + Number(x.totalInr || 0), 0);

  const rowHtml = list.map((b: any) => {
    const st = String(b.status || '');
    const acts = [
      st === 'HELD' ? `<form class="inline" method="post"><input type="hidden" name="pass" value="${esc(pass)}"><input type="hidden" name="action" value="setStatus"><input type="hidden" name="id" value="${esc(b.id)}"><input type="hidden" name="status" value="CONFIRMED"><button class="sm pri">Confirm</button></form>` : '',
      st === 'CONFIRMED' ? `<form class="inline" method="post"><input type="hidden" name="pass" value="${esc(pass)}"><input type="hidden" name="action" value="setStatus"><input type="hidden" name="id" value="${esc(b.id)}"><input type="hidden" name="status" value="COMPLETED"><button class="sm">Mark done</button></form>` : '',
      st !== 'CANCELLED' ? `<form class="inline" method="post"><input type="hidden" name="pass" value="${esc(pass)}"><input type="hidden" name="action" value="setStatus"><input type="hidden" name="id" value="${esc(b.id)}"><input type="hidden" name="status" value="CANCELLED"><button class="sm dan">Cancel</button></form>` : '',
    ].join(' ');
    return `<tr>
      <td><b>${esc(b.date)}</b><div class="mut">${hh(Number(b.startHour))} \u2013 ${hh(Number(b.startHour) + Number(b.durationHours))}</div></td>
      <td>${esc(b.zone)}<div class="mut">${esc(b.packageName || '')}</div></td>
      <td>${esc(b.customerName || '\u2014')}<div class="mut">${esc(b.customerPhone || '')}${b.customerEmail ? '<br>' + esc(b.customerEmail) : ''}</div></td>
      <td class="hide">${money(b.totalInr)}</td>
      <td><span class="tag ${esc(st)}">${esc(st)}</span>${b.accessPin ? `<div class="mut">PIN ${esc(b.accessPin)}</div>` : ''}</td>
      <td>${acts}</td></tr>`;
  }).join('');

  const videoRows = KEYS.map((k) => {
    const v = cfg[k] || {};
    return `<div class="vrow"><label style="margin:0">${NAMES[k].toUpperCase()}</label>
      <input name="v_${k}" value="${esc(v.id || '')}" placeholder="video id or link">
      <input name="t_${k}" value="${esc(v.title || '')}" placeholder="Title">
      <input name="b_${k}" value="${esc(v.by || '')}" placeholder="Credit / channel"></div>`;
  }).join('');

  return SHELL(`
  <header>${MARK}<h1>Standard Studios<em>BOOKINGS &amp; SLOTS</em></h1><div class="sp"></div>
    <a class="btn" href="?page=admin">Refresh</a>
    <form class="inline" method="post"><input type="hidden" name="pass" value=""><button class="sm">Lock</button></form>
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
  <tbody>${rowHtml || '<tr><td colspan="6" class="mut">No bookings yet. Every booking made on the site appears here instantly.</td></tr>'}</tbody></table></div>
  <h2>YOUTUBE VIDEOS</h2>
  <div class="card">
    <p class="mut" style="margin:0 0 14px">Paste a YouTube link or the 11-character id. The site picks it up on its next load.</p>
    <form method="post"><input type="hidden" name="pass" value="${esc(pass)}"><input type="hidden" name="action" value="saveVideos">
      ${videoRows}
      <button class="pri" style="margin-top:8px">Save videos</button>
    </form>
  </div>
  <h2>PASSCODE</h2>
  <div class="card">
    <p class="mut" style="margin:0 0 14px">Change the passcode you type to open this console.</p>
    <form method="post" class="vrow" style="grid-template-columns:1fr 1fr auto">
      <input type="hidden" name="pass" value="${esc(pass)}"><input type="hidden" name="action" value="changePass">
      <div><label>NEW PASSCODE</label><input name="newpass" type="password" minlength="4" required placeholder="at least 4 characters"></div>
      <div><label>CONFIRM</label><input name="newpass2" type="password" minlength="4" required placeholder="repeat it"></div>
      <button class="pri">Update</button>
    </form>
  </div>`);
}
