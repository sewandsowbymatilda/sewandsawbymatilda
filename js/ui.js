// Shared helpers: formatting, WhatsApp links, sheets, toasts, calendar.
import { STUDIO } from './config.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ── dates ── appointments store start as local "YYYY-MM-DDTHH:mm"
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export function parseLocal(s) {
  const [d, t = '00:00'] = String(s).split('T');
  const [y, m, da] = d.split('-').map(Number);
  const [h, mi] = t.split(':').map(Number);
  return new Date(y, m - 1, da, h || 0, mi || 0);
}
export const fmtDate = s => parseLocal(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtLongDate = s => parseLocal(s).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtTime = s => parseLocal(s).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
export function relDay(s) {
  const d = String(s).slice(0, 10), t = new Date();
  if (d === ymd(t)) return 'Today';
  t.setDate(t.getDate() + 1); if (d === ymd(t)) return 'Tomorrow';
  return fmtDate(s);
}

// ── vocab ──
export const APPT_TYPES = {
  fitting:      { label: 'Fitting',      ico: 'scissors' },
  pickup:       { label: 'Pickup',       ico: 'bag' },
  measuring:    { label: 'Measuring',    ico: 'ruler' },
  consultation: { label: 'Consultation', ico: 'cup' },
  shopping:     { label: 'Fabric shopping', ico: 'cart' }
};

// ── rush jobs ── fewer than STUDIO.rushDays days between the consultation and pickup
const dayNum = s => Math.round(Date.UTC(...String(s).slice(0, 10).split('-').map((x, i) => i === 1 ? x - 1 : +x)) / 864e5);
export const daysBetween = (a, b) => dayNum(b) - dayNum(a);
export const rushFeeText = () => STUDIO.rushFee !== '' && STUDIO.rushFee != null && Number(STUDIO.rushFee) > 0 ? money(STUDIO.rushFee) : 'a rush fee';
// Work out whether an appointment makes a rush job.
// - Consultation / measuring / shopping / fitting with a "needed by" date: needed-by minus this date.
// - Pickup: pickup date minus the customer's most recent consultation, measuring or shopping visit before it.
export function rushInfo(appt, customerAppts = []) {
  const limit = Number(STUDIO.rushDays) || 14;
  let from = null, to = null;
  if (appt.type === 'pickup') {
    const starts = customerAppts
      .filter(a => a.id !== appt.id && a.status !== 'cancelled' && ['consultation', 'measuring', 'shopping'].includes(a.type) && a.start < appt.start)
      .map(a => a.start).sort();
    from = starts.pop(); to = appt.start;
  } else if (appt.neededBy) { from = appt.start; to = appt.neededBy; }
  if (!from || !to) return null;
  const days = daysBetween(from, to);
  return days >= 0 && days < limit ? { days, limit } : null;
}

export { ico } from './icons.js';
import { ico } from './icons.js';
export const STATUS = { requested: 'Requested', confirmed: 'Confirmed', done: 'Done', cancelled: 'Cancelled' };

export const MEASURES = [
  ['bust', 'Bust / Chest'], ['underbust', 'Under-bust'], ['waist', 'Waist'], ['hips', 'Hips'],
  ['shoulder', 'Shoulder width'], ['neck', 'Neck'], ['sleeve', 'Sleeve length'], ['bicep', 'Upper arm'],
  ['wrist', 'Wrist'], ['napeToWaist', 'Nape to waist'], ['backLength', 'Back length'], ['frontLength', 'Front length'],
  ['dressLength', 'Dress length'], ['skirtLength', 'Skirt length'], ['trouserLength', 'Trouser length'],
  ['inseam', 'Inseam'], ['thigh', 'Thigh'], ['knee', 'Knee'], ['ankle', 'Hem / Ankle']
];
export const measureLabel = k => (MEASURES.find(m => m[0] === k) || [k, k])[1];

// ── customer codes (also used as the customer's database id) ──
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return [...b].map(x => ALPHA[x % ALPHA.length]).join('');
}
export const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const fmtCode = c => String(c).replace(/^(.{4})(.{4})$/, '$1-$2');

// ── WhatsApp ──
export function waNumber(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = STUDIO.countryCode + d.slice(1);
  else if (d.length <= 8) d = STUDIO.countryCode + d;
  return d;
}
export const waLink = (phone, text = '') =>
  `https://wa.me/${waNumber(phone)}${text ? '?text=' + encodeURIComponent(text) : ''}`;
export const firstName = n => String(n || '').trim().split(/\s+/)[0] || '';
export const portalUrl = () => STUDIO.portalUrl || new URL('portal.html', location.href).href;

export function messageFor(kind, { customer = {}, appt = null } = {}) {
  const hi = `Hello ${firstName(customer.name)}`;
  const when = appt ? `${fmtLongDate(appt.start)} at ${fmtTime(appt.start)}` : '';
  const item = appt?.garment ? `your ${appt.garment}` : 'your garment';
  switch (kind) {
    case 'fitting':
      return `${hi}, it's Matilda from Sew & Sow 🌿 Just a gentle reminder of your fitting for ${item} on ${when}. Looking forward to seeing you!`;
    case 'pickup':
      return `${hi}, good news from Sew & Sow 🌸 ${item[0].toUpperCase() + item.slice(1)} is ready! Your pickup is set for ${when}. See you then.`;
    case 'measuring':
    case 'consultation':
      return `${hi}, it's Matilda from Sew & Sow 🌿 This is to confirm your ${APPT_TYPES[kind].label.toLowerCase()} on ${when}. See you soon!`;
    case 'confirm':
      return `${hi}, it's Matilda from Sew & Sow 🌿 I've confirmed your ${APPT_TYPES[appt.type]?.label.toLowerCase() || 'appointment'} for ${when}. See you then!`;
    case 'shopping':
      return `${hi}, it's Matilda from Sew & Sow 🌿 This is to confirm our fabric shopping trip for ${item} on ${when}. Please bring enough money for the fabric and notions. We'll buy them together so you can choose exactly what you like.`;
    case 'terms':
      return `${hi}, it's Matilda from Sew & Sow 🌿 Before I start on your order, please read my terms here: ${new URL('terms.html', location.href).href}\n\nReply "I agree" to accept them. Thank you!`;
    case 'invite':
      return `${hi}! 🌿 You can now see your measurements and appointments with Sew & Sow by Matilda online.\n\n1. Open ${portalUrl()}\n2. Create an account\n3. Enter your personal code: ${fmtCode(customer.id)}`;
    default:
      return `${hi}, it's Matilda from Sew & Sow 🌿 `;
  }
}

// ── prices ──
export const money = n => `${STUDIO.currency}${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
export const PRICE_TYPES = { fixed: 'Fixed price', from: 'From (starting price)', quote: 'Price on request' };
export function priceLabel(item) {
  if (item.priceType === 'quote' || item.price === '' || item.price == null) return 'On request';
  return `${item.priceType === 'from' ? 'from ' : ''}${money(item.price)}${item.unit ? ` <small>${esc(item.unit)}</small>` : ''}`;
}
// ── services ── a switched-off service hides its price categories from customers
export const SERVICE_ICONS = ['scissors', 'ruler', 'leaf', 'users', 'calendar', 'heart', 'cart', 'tag', 'bag'];
export const services = () => Array.isArray(STUDIO.services) ? STUDIO.services : [];
export const serviceOn = id => { const s = services().find(x => x.id === id); return !s || s.on !== false; };
export function hiddenCategories() {
  const out = new Set();
  services().filter(s => s.on === false).forEach(s => (s.categories || []).forEach(c => out.add(String(c).trim().toLowerCase())));
  return out;
}
export const offServiceFor = category => services().find(s => s.on === false &&
  (s.categories || []).some(c => String(c).trim().toLowerCase() === String(category || '').trim().toLowerCase()));
export const publicCatalog = items => { const h = hiddenCategories(); return items.filter(it => !h.has(String(it.category || '').trim().toLowerCase())); };
export function servicesSentence() {
  const parts = services().filter(s => s.on !== false && s.short).map(s => s.short);
  if (!parts.length) return '';
  const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
  return list[0].toUpperCase() + list.slice(1);
}

// ── orders, quotes and payments ──
export const ORDER_STATUS = {
  quote:     { label: 'Quote',             hint: 'Waiting for the client to agree' },
  accepted:  { label: 'Order confirmed',   hint: 'Agreed, in the queue' },
  fabric:    { label: 'Fabric ready',      hint: 'Fabric bought or received' },
  cutting:   { label: 'Cutting',           hint: 'Pattern and fabric being cut' },
  sewing:    { label: 'Sewing',            hint: 'Being sewn together' },
  fitting:   { label: 'Fitting',           hint: 'Ready to try on' },
  finishing: { label: 'Finishing touches', hint: 'Hems, buttons and pressing' },
  ready:     { label: 'Ready to collect',  hint: 'Done and waiting for the client' },
  collected: { label: 'Collected',         hint: 'Done and collected' },
  cancelled: { label: 'Cancelled',         hint: 'Not going ahead' }
};

// ── order tracking ── the steps a garment goes through, in order
export const STAGES = ['accepted', 'fabric', 'cutting', 'sewing', 'fitting', 'finishing', 'ready', 'collected'];
export const stageIndex = s => STAGES.indexOf(s);
export const nextStage = s => s === 'quote' ? 'accepted' : (stageIndex(s) >= 0 ? STAGES[stageIndex(s) + 1] || null : null);
export const STAGE_MSG = {
  accepted: 'Your order is confirmed and in the queue.',
  fabric: 'The fabric is ready to go.',
  cutting: 'Matilda is cutting your fabric.',
  sewing: 'Your garment is being sewn.',
  fitting: "It's ready for a fitting. Matilda will arrange a time with you.",
  finishing: 'Almost there: finishing touches.',
  ready: "It's ready to collect!",
  collected: 'Collected. Enjoy wearing it!'
};
const ALPHA_T = 'abcdefghjkmnpqrstuvwxyz23456789';
export const newTrackToken = () => [...crypto.getRandomValues(new Uint8Array(14))].map(x => ALPHA_T[x % ALPHA_T.length]).join('');
export const trackUrl = token => new URL(`track.html?t=${encodeURIComponent(token)}`, location.href).href;
const fmtWhen = ms => { const d = new Date(ms); return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`; };
// The step-by-step tracker (vertical, like a parcel tracker).
export function trackerHtml(o) {
  const st = o.status;
  if (st === 'quote') return `<div class="track-note">${ico('clock')}<span>Not started yet. Work begins once the quote is agreed and the deposit is paid.</span></div>`;
  if (st === 'cancelled') return `<div class="track-note">${ico('alert')}<span>This order was cancelled.</span></div>`;
  const cur = stageIndex(st);
  const reached = {};
  (o.updates || []).forEach(u => { if (u.stage && (!reached[u.stage] || u.at > reached[u.stage])) reached[u.stage] = u.at; });
  return `<ol class="tracker">${STAGES.map((k, i) => {
    const cls = i < cur ? 'done' : i === cur ? 'current' : 'todo';
    return `<li class="${cls}"><span class="t-dot">${i < cur || (i === cur && k === 'collected') ? ico('check') : ''}</span>
      <span class="t-body"><b>${esc(ORDER_STATUS[k].label)}</b>${reached[k] && i <= cur ? `<small>${esc(fmtWhen(reached[k]))}</small>` : i === cur ? '<small>Now</small>' : ''}</span></li>`;
  }).join('')}</ol>`;
}
export function progressPct(status) { const i = stageIndex(status); return i < 0 ? 0 : Math.round((i + 1) / STAGES.length * 100); }
// Updates, newest first.
export function timelineHtml(updates = [], { canDelete = false } = {}) {
  const list = updates.map((u, i) => ({ ...u, i })).sort((a, b) => b.at - a.at);
  if (!list.length) return '<p class="empty">No updates yet.</p>';
  return `<ul class="timeline">${list.map(u => `
    <li><span class="tl-when">${esc(fmtWhen(u.at))}</span>
      <span class="tl-body">${u.stage ? `<b>${esc(ORDER_STATUS[u.stage]?.label || u.stage)}</b>` : ''}${u.note ? `<span>${esc(u.note)}</span>` : ''}</span>
      ${canDelete ? `<button class="icon-btn" data-delupd="${u.i}" aria-label="Delete update">${ico('trash')}</button>` : ''}</li>`).join('')}</ul>`;
}
// What the public tracking page may show: no prices, no phone numbers, first name only.
export const trackingPublic = (o, name) => ({
  title: o.title || 'Your order', firstName: firstName(name), status: o.status, dueDate: o.dueDate || '',
  updates: (o.updates || []).map(u => ({ at: u.at, stage: u.stage || '', note: u.note || '' })), updatedAt: Date.now()
});
export const PAY_METHODS = ['Cash', 'MoMo', 'Bank transfer', 'Card', 'Other'];
export const discountsList = () => Array.isArray(STUDIO.discounts) ? STUDIO.discounts : [];
const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
export const discountText = d => !d || !Number(d.value) ? '' :
  `${d.name ? d.name + ': ' : ''}${d.type === 'percent' ? `${Number(d.value)}% off` : `${money(d.value)} off`}`;
// Everything about an order's money, worked out in one place.
export function orderTotals(o = {}) {
  const items = (o.items || []).filter(i => i && (i.name || Number(i.price)));
  const subtotal = r2(items.reduce((t, i) => t + (Number(i.qty) || 1) * (Number(i.price) || 0), 0));
  const d = o.discount;
  const discount = !d || !Number(d.value) ? 0 :
    r2(Math.min(subtotal, d.type === 'percent' ? subtotal * Number(d.value) / 100 : Number(d.value)));
  const rush = r2(o.rushFee || 0);
  const total = r2(Math.max(0, subtotal - discount + rush));
  const paid = r2((o.payments || []).reduce((t, p) => t + (Number(p.amount) || 0), 0));
  const balance = r2(total - paid);
  const depositPct = Number(o.depositPct ?? STUDIO.depositPct) || 0;
  const depositDue = r2(Math.ceil(total * depositPct / 100));
  const payState = o.status === 'cancelled' ? (paid ? 'Cancelled' : 'Cancelled')
    : paid <= 0 ? (total > 0 ? 'Not paid yet' : 'No charge')
    : balance <= 0 ? (balance < 0 ? 'Overpaid' : 'Paid in full')
    : paid >= depositDue ? 'Deposit paid' : 'Part paid';
  const payKey = { 'Not paid yet': 'unpaid', 'Paid in full': 'paid', 'Deposit paid': 'deposit', 'Part paid': 'part', 'Overpaid': 'paid', 'No charge': 'paid', 'Cancelled': 'cancelled' }[payState];
  return { items, subtotal, discount, rush, total, paid, balance, depositPct, depositDue, payState, payKey,
           depositLeft: r2(Math.max(0, depositDue - paid)) };
}
// What a customer (or Matilda) reads: items, discount, rush fee, total, payments, balance.
export function orderBreakdownHtml(o) {
  const t = orderTotals(o);
  const row = (l, v, cls = '') => `<div class="ob-row ${cls}"><span>${l}</span><b>${v}</b></div>`;
  return `<div class="ob">
    ${t.items.map(i => row(`${esc(i.name || 'Item')}${(Number(i.qty) || 1) > 1 ? ` × ${Number(i.qty)}` : ''}`, money((Number(i.qty) || 1) * (Number(i.price) || 0)))).join('')}
    ${t.discount ? row(`Discount${o.discount?.name ? ` (${esc(o.discount.name)})` : ''}${o.discount?.type === 'percent' ? ` ${Number(o.discount.value)}%` : ''}`, '−' + money(t.discount), 'minus') : ''}
    ${t.rush ? row('Rush fee', money(t.rush)) : ''}
    ${row('Total', money(t.total), 'total')}
    ${(o.payments || []).map(p => row(`Paid ${esc(fmtDate(p.date || today()))}${p.method ? ` · ${esc(p.method)}` : ''}`, '−' + money(p.amount), 'minus paid')).join('')}
    ${row(t.balance < 0 ? 'In credit' : 'Balance owing', money(Math.abs(t.balance)), 'balance')}
  </div>`;
}

export const priceText = it => priceLabel(it).replace(/<[^>]+>/g, '');
// Customer-facing price list; each item opens WhatsApp to ask Matilda about it.
export function priceListHtml(items, { from = '' } = {}) {
  const groups = groupCatalog(publicCatalog(items));
  if (!groups.length) return '<p class="empty">Prices coming soon — message Matilda for a quote.</p>';
  return groups.map(([cat, list], i) => `
    <details class="price-group" ${i < 1 ? 'open' : ''}>
      <summary><span class="pm"></span>${esc(cat)} <small>${list.length}</small></summary>
      <div class="price-list card">
        ${list.map(it => `
        <a class="price-row" target="_blank" rel="noopener"
           href="${waLink(STUDIO.whatsapp, `Hello Matilda 🌿${from ? ` It's ${from}.` : ''} I'm interested in the ${it.name} (${priceText(it)}). `)}">
          <span class="price-name"><b>${esc(it.name)}</b>${it.description ? `<small>${esc(it.description)}</small>` : ''}</span>
          <span class="price">${priceLabel(it)}</span>${ico('chevron', 'row-chev')}
        </a>`).join('')}
      </div>
    </details>`).join('') + '<p class="muted small center">Tap an item to ask Matilda about it on WhatsApp. Final prices depend on fabric and design.</p>';
}
const sortPrice = it => (it.priceType === 'quote' || it.price === '' ? Infinity : Number(it.price) || 0);
export function groupCatalog(items) {
  const groups = {};
  for (const it of items) (groups[it.category || 'Other'] ||= []).push(it);
  return Object.entries(groups)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([cat, list]) => [cat, list.sort((x, y) => sortPrice(x) - sortPrice(y) || x.name.localeCompare(y.name))]);
}

// ── toast ──
export function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600);
}

// ── bottom sheet / modal ──
export function openSheet(html) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-grip"></div>${html}</div>`;
  document.body.append(wrap);
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => wrap.classList.add('open'));
  const close = () => {
    wrap.classList.remove('open');
    document.body.classList.remove('no-scroll');
    setTimeout(() => wrap.remove(), 200);
  };
  wrap.addEventListener('click', e => {
    if (e.target === wrap || e.target.closest('[data-close]')) close();
  });
  const first = wrap.querySelector('input:not([type=hidden]), select, textarea');
  if (first && !matchMedia('(pointer: coarse)').matches) setTimeout(() => first.focus(), 220);
  return { el: wrap.querySelector('.sheet'), close };
}

export function confirmSheet(message, okLabel = 'Yes, delete') {
  return new Promise(resolve => {
    const { el, close } = openSheet(`
      <p class="confirm-msg">${esc(message)}</p>
      <div class="row-btns">
        <button class="btn ghost" data-ans="no">Keep it</button>
        <button class="btn danger" data-ans="yes">${esc(okLabel)}</button>
      </div>`);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-ans]');
      if (b) { close(); resolve(b.dataset.ans === 'yes'); }
    });
    el.parentElement.addEventListener('click', e => { if (e.target === el.parentElement) resolve(false); });
  });
}

export function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn._t = btn.innerHTML; btn.disabled = true; btn.innerHTML = label || 'Saving…'; }
  else { btn.disabled = false; if (btn._t) btn.innerHTML = btn._t; }
}

export const formData = form => Object.fromEntries(new FormData(form).entries());

// ── month calendar ──
export function monthGrid(year, month, countsByDay, selected) {
  const first = new Date(year, month, 1);
  const startDow = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(year, month + 1, 0).getDate();
  const t = today();
  let cells = '';
  for (let i = 0; i < startDow; i++) cells += '<span class="cal-cell empty"></span>';
  for (let d = 1; d <= days; d++) {
    const key = `${year}-${pad(month + 1)}-${pad(d)}`;
    const n = countsByDay[key] || 0;
    const cls = ['cal-cell', key === t && 'is-today', key === selected && 'is-selected', n && 'has'].filter(Boolean).join(' ');
    cells += `<button class="${cls}" data-day="${key}" aria-label="${key}${n ? `, ${n} appointments` : ''}">
      <span>${d}</span>${n ? `<i class="dots">${'•'.repeat(Math.min(n, 3))}</i>` : ''}</button>`;
  }
  const dow = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span class="cal-dow">${x}</span>`).join('');
  return `<div class="cal-grid">${dow}${cells}</div>`;
}

export const waIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" class="wa-ico"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>`;
