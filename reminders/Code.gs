/**
 * Sew & Sow by Matilda: daily email reminders (Google Apps Script, free).
 *
 * Runs once every morning from the studio's Google account and:
 *   1. emails each customer the day before their appointment (if they have an email),
 *   2. emails customers whose finished garment hasn't been collected
 *      (7 and 30 days after the pickup date, and 2 weeks before the "may be sold" deadline),
 *   3. emails customers the progress updates Matilda posted in the last 24 hours
 *      ("Your dress is now at: Sewing"), with their tracking link,
 *   4. sends Matilda a short summary: tomorrow's visits, requests waiting, rush jobs,
 *      and garments past the collection deadline.
 *
 * Setup: see reminders/README.md. In short: use the SAME Google account that owns the
 * Firebase project, paste this file + appsscript.json into a new Apps Script project,
 * set PROJECT_ID and SITE_URL, run `setup` once and allow the permissions.
 */

const PROJECT_ID = 'sewandsaw';                  // Firebase console → Project settings
const SITE_URL   = 'https://sewandsowbymatilda.github.io/sewandsawbymatilda/';   // where the website lives
const TZ         = 'Africa/Mbabane';
const SEND_HOUR  = 7;                                            // send at about 7am

const STUDIO_NAME = 'Sew & Sow by Matilda';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const TYPES = { fitting: 'fitting', pickup: 'pickup', measuring: 'measuring appointment',
                consultation: 'consultation', shopping: 'fabric shopping trip' };

/** Run this once by hand: it creates the daily trigger (and sends today's emails as a test). */
function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendDailyReminders').timeBased().everyDays(1).atHour(SEND_HOUR).inTimezone(TZ).create();
  sendDailyReminders();
}

function sendDailyReminders() {
  const settings = getDoc_('settings/studio') || {};
  const customers = {};
  listAll_('customers').forEach(c => customers[c.id] = c);
  const appts = allAppointments_();
  const orders = allOf_('orders');
  const owedBy = {};   // balance each customer still owes on accepted / in-progress / ready orders
  orders.filter(o => !['quote', 'cancelled', 'collected'].includes(o.status)).forEach(o => {
    owedBy[o.customerId] = (owedBy[o.customerId] || 0) + Math.max(0, balance_(o));
  });

  const today = fmt_(new Date(), 'yyyy-MM-dd');
  const tomorrow = fmt_(new Date(Date.now() + 864e5), 'yyyy-MM-dd');
  const collectDays = Number(settings.collectDays) || 90;
  const rushFee = settings.rushFee ? `E${settings.rushFee}` : 'a rush fee';
  const studioEmail = settings.email || Session.getEffectiveUser().getEmail();
  const wa = settings.whatsapp ? `https://wa.me/${settings.whatsapp}` : '';
  const sent = [];

  // 1. Tomorrow's appointments → customer reminder
  const tomorrows = appts.filter(a => a.status === 'confirmed' && (a.start || '').slice(0, 10) === tomorrow)
                         .sort((a, b) => a.start.localeCompare(b.start));
  tomorrows.forEach(a => {
    const c = customers[a.customerId] || {};
    if (!validEmail_(c.email)) return;
    const what = TYPES[a.type] || 'appointment';
    const lines = [
      `Hello ${first_(c.name)},`,
      `This is a gentle reminder of your <b>${what}</b> with Matilda tomorrow, <b>${longDate_(a.start)} at ${a.start.slice(11, 16)}</b>${a.garment ? ` (${esc_(a.garment)})` : ''}.`
    ];
    if (a.type === 'shopping') lines.push('Please bring enough money for the fabric and notions. You will buy them together at the shop.');
    if (a.type === 'pickup') lines.push(owedBy[a.customerId] > 0 ? `Please bring the balance of <b>E${money_(owedBy[a.customerId])}</b>.` : 'Please bring the balance owing for your garment.');
    if (a.rush) lines.push(`This is a rush job, so ${rushFee} is added to the price.`);
    lines.push(`Need to change the time? Please let Matilda know at least 24 hours before${wa ? `: <a href="${wa}">message her on WhatsApp</a>` : ''}.`);
    send_(c.email, `Reminder: your ${what} tomorrow at ${a.start.slice(11, 16)}`, lines, studioEmail);
    sent.push(`${c.name} (${what})`);
  });

  // 2. Uncollected garments: pickup date passed, not marked done
  const overdue = [];
  appts.filter(a => a.type === 'pickup' && a.status === 'confirmed' && (a.start || '').slice(0, 10) < today).forEach(a => {
    const c = customers[a.customerId] || {};
    const days = daysBetween_(a.start.slice(0, 10), today);
    const deadline = fmt_(new Date(dateOf_(a.start).getTime() + collectDays * 864e5), 'EEEE d MMMM yyyy');
    overdue.push({ a, c, days, deadline });
    if ([7, 30, collectDays - 14].includes(days) && validEmail_(c.email)) {
      send_(c.email, 'Your garment is ready for collection', [
        `Hello ${first_(c.name)},`,
        `Your ${a.garment ? esc_(a.garment) : 'garment'} has been ready since ${longDate_(a.start)} and is waiting for you.` +
          (owedBy[a.customerId] > 0 ? ` The balance owing is E${money_(owedBy[a.customerId])}.` : ''),
        `As agreed in our terms, garments not collected within ${collectDays} days may be sold to cover costs. Please collect yours before <b>${deadline}</b>.`,
        wa ? `<a href="${wa}">Message Matilda on WhatsApp</a> to arrange a time.` : 'Please contact Matilda to arrange a time.'
      ], studioEmail);
      sent.push(`${c.name} (collection reminder, day ${days})`);
    }
  });

  // 3. Progress updates Matilda posted since yesterday → one email per order
  const since = Date.now() - 864e5;
  const STAGE = { accepted: 'Order confirmed', fabric: 'Fabric ready', cutting: 'Cutting', sewing: 'Sewing', fitting: 'Fitting',
                  finishing: 'Finishing touches', ready: 'Ready to collect', collected: 'Collected', cancelled: 'Cancelled' };
  orders.filter(o => o.status !== 'quote').forEach(o => {
    const fresh = (o.updates || []).filter(u => Number(u.at) >= since).sort((a, b) => a.at - b.at);
    const c = customers[o.customerId] || {};
    if (!fresh.length || !validEmail_(c.email)) return;
    const latest = fresh[fresh.length - 1];
    send_(c.email, `Update on your ${o.title || 'order'}: ${STAGE[o.status] || ''}`, [
      `Hello ${first_(c.name)},`,
      `Here's what's new with your <b>${esc_(o.title || 'order')}</b>:`,
      `<ul>${fresh.map(u => `<li>${u.stage ? `<b>${STAGE[u.stage] || u.stage}</b>${u.note ? ': ' : ''}` : ''}${esc_(u.note || '')}</li>`).join('')}</ul>`,
      o.trackToken ? `<a href="${SITE_URL}track.html?t=${o.trackToken}">Follow its progress here</a>` : ''
    ].filter(Boolean), studioEmail);
    sent.push(`${c.name} (update: ${STAGE[latest.stage] || 'note'})`);
  });

  // 4. Matilda's morning summary
  const requests = appts.filter(a => a.status === 'requested');
  const rush = appts.filter(a => a.rush && a.status === 'confirmed' && (a.start || '').slice(0, 10) >= today);
  const pastDeadline = overdue.filter(o => o.days >= collectDays);
  const row = a => `<li>${a.start.slice(11, 16)}: <b>${esc_((customers[a.customerId] || {}).name || a.customerName || '')}</b>, ${TYPES[a.type] || a.type}${a.garment ? ` (${esc_(a.garment)})` : ''}${a.rush ? ' <b style="color:#B55A1E">RUSH</b>' : ''}</li>`;
  const body = [
    `Good morning Matilda 🌿`,
    `<b>Tomorrow (${longDate_(tomorrow)})</b>` + (tomorrows.length ? `<ul>${tomorrows.map(row).join('')}</ul>` : '<br>Nothing booked.'),
    (() => { const owed = Object.values(owedBy).reduce((t, x) => t + x, 0); return owed > 0 ? `<b>Owed to you:</b> E${money_(owed)} across ${Object.keys(owedBy).filter(k => owedBy[k] > 0).length} client(s).` : ''; })(),
    requests.length ? `<b>${requests.length} request${requests.length > 1 ? 's' : ''} waiting for you</b> in the studio.` : '',
    rush.length ? `<b>Rush jobs coming up:</b> ${rush.map(a => esc_((customers[a.customerId] || {}).name || '')).join(', ')}` : '',
    overdue.length ? `<b>Not yet collected:</b><ul>${overdue.map(o => `<li>${esc_(o.c.name || '')}: ${o.days} days${o.days >= collectDays ? ' <b>past the deadline, may be sold</b>' : ''}</li>`).join('')}</ul>` : '',
    sent.length ? `Reminders sent today: ${sent.map(esc_).join(', ')}.` : 'No customer reminders were needed today.',
    `<a href="${SITE_URL}studio.html">Open your studio</a>`
  ].filter(Boolean);
  if (tomorrows.length || requests.length || pastDeadline.length || sent.length) {
    send_(studioEmail, `Sew & Sow: ${tomorrows.length} visit${tomorrows.length === 1 ? '' : 's'} tomorrow`, body, null);
  }
}

// ───────── helpers ─────────
function send_(to, subject, lines, replyTo) {
  const html = `<div style="font-family:Georgia,serif;color:#33290A;max-width:560px;line-height:1.55">
    ${lines.map(l => `<p>${l}</p>`).join('')}
    <p style="color:#A67917">Matilda<br>${STUDIO_NAME} · Tailored with a gentle hand</p></div>`;
  const opts = { to, subject, htmlBody: html, name: STUDIO_NAME };
  if (replyTo) opts.replyTo = replyTo;
  MailApp.sendEmail(opts);
}

function fetch_(path, method, body) {
  const res = UrlFetchApp.fetch(BASE + path, {
    method: method || 'get', contentType: 'application/json', muteHttpExceptions: true,
    payload: body ? JSON.stringify(body) : undefined,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Goog-User-Project': PROJECT_ID }
  });
  const code = res.getResponseCode();
  if (code === 404) return null;
  if (code >= 300) throw new Error(`Firestore ${code}: ${res.getContentText().slice(0, 400)}`);
  return JSON.parse(res.getContentText() || '{}');
}
function val_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) { const o = {}; Object.entries(v.mapValue.fields || {}).forEach(([k, x]) => o[k] = val_(x)); return o; }
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val_);
  return null;
}
function obj_(d) {
  const o = {}; Object.entries(d.fields || {}).forEach(([k, v]) => o[k] = val_(v));
  o.id = d.name.split('/').pop(); return o;
}
function getDoc_(path) { const d = fetch_('/' + path); return d ? obj_(d) : null; }
function listAll_(coll) {
  const out = []; let token = '';
  do {
    const r = fetch_(`/${coll}?pageSize=300${token ? '&pageToken=' + token : ''}`) || {};
    (r.documents || []).forEach(d => out.push(obj_(d)));
    token = r.nextPageToken || '';
  } while (token);
  return out;
}
function allAppointments_() { return allOf_('appointments'); }
// Same sums as orderTotals() in js/ui.js.
function balance_(o) {
  const sub = (o.items || []).reduce((t, i) => t + (Number(i.qty) || 1) * (Number(i.price) || 0), 0);
  const d = o.discount, disc = !d || !Number(d.value) ? 0 : Math.min(sub, d.type === 'percent' ? sub * Number(d.value) / 100 : Number(d.value));
  const total = Math.max(0, sub - disc + (Number(o.rushFee) || 0));
  const paid = (o.payments || []).reduce((t, p) => t + (Number(p.amount) || 0), 0);
  return Math.round((total - paid) * 100) / 100;
}
function money_(n) { return Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
function allOf_(collectionId) {
  const r = fetch_(':runQuery', 'post', { structuredQuery: { from: [{ collectionId, allDescendants: true }] } }) || [];
  return r.filter(x => x.document).map(x => {
    const o = obj_(x.document); o.customerId = x.document.name.split('/').slice(-3)[0]; return o;
  });
}
function fmt_(d, pattern) { return Utilities.formatDate(d, TZ, pattern); }
function dateOf_(s) { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); }
function longDate_(s) { return fmt_(dateOf_(s), 'EEEE d MMMM'); }
function daysBetween_(a, b) { return Math.round((dateOf_(b) - dateOf_(a)) / 864e5); }
function first_(n) { return esc_(String(n || '').trim().split(/\s+/)[0] || 'there'); }
function validEmail_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '')) && !/@demo$/.test(e); }
function esc_(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
