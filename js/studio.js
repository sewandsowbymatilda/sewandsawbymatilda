// Matilda's studio — today, calendar, clients, prices.
import { api, DEMO_MODE } from './data.js';
import { STUDIO } from './config.js';
import {
  $, esc, toast, openSheet, confirmSheet, busy, formData, monthGrid, ymd, today,
  fmtDate, fmtLongDate, fmtTime, relDay, APPT_TYPES, STATUS, MEASURES, measureLabel,
  waLink, waNumber, messageFor, fmtCode, waIcon, firstName, ico,
  priceLabel, groupCatalog, PRICE_TYPES, rushInfo, rushFeeText, services, SERVICE_ICONS, offServiceFor,
  ORDER_STATUS, PAY_METHODS, discountsList, discountText, orderTotals, orderBreakdownHtml, money, portalUrl,
  STAGES, stageIndex, nextStage, STAGE_MSG, trackerHtml, timelineHtml, progressPct, newTrackToken, trackUrl, trackingPublic
} from './ui.js';
import { TERMS_VERSION } from './terms.js';

const app = $('#app');
const state = {
  user: null, customers: [], appts: [], byId: {}, catalog: [], orders: [], orderFilter: 'open',
  view: 'home', customerId: null, q: '',
  calYear: new Date().getFullYear(), calMonth: new Date().getMonth(), selDay: today()
};

// ───────── auth ─────────
api.onAuth(async user => {
  state.user = user;
  if (!user) return renderLogin();
  if (!(await api.isAdmin(user))) return renderNotAdmin();
  await refresh();
  render();
});

function authShell(inner) {
  return `
  <main class="auth paper">
    <div class="auth-brand">
      <img src="assets/logo.svg" alt="" class="auth-logo">
      <h1>${esc(STUDIO.name)}</h1>
      <p class="script">by ${esc(STUDIO.owner)}</p>
      <p class="tagline">${esc(STUDIO.tagline)}</p>
    </div>
    ${inner}
  </main>`;
}

function renderLogin() {
  app.innerHTML = authShell(`
    <form class="card auth-card" id="login">
      <p class="eyebrow">(Studio)</p>
      <h2>Welcome back</h2>
      <label>Email<input name="email" type="email" autocomplete="username" required></label>
      <label>Password<input name="pw" type="password" autocomplete="current-password" required></label>
      <p class="err" hidden></p>
      <button class="btn primary block">Sign in ${ico('arrow')}</button>
      ${DEMO_MODE ? `<p class="hint">Demo: sign in as <b>matilda@demo</b> with any password.</p>`
                  : `<button type="button" class="link" id="forgot">Forgot password?</button>`}
    </form>
    <a class="link center" href="index.html">← Back to home</a>`);
  const f = $('#login');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const { email, pw } = formData(f), btn = f.querySelector('.btn');
    busy(btn, true, 'Signing in…');
    try { await api.signIn(email, pw); }
    catch (err) { busy(btn, false); showErr(f, friendly(err)); }
  });
  $('#forgot')?.addEventListener('click', async () => {
    const email = f.email.value.trim();
    if (!email) return showErr(f, 'Type your email above first.');
    try { await api.resetPassword(email); toast('Password reset email sent'); }
    catch (err) { showErr(f, friendly(err)); }
  });
}

function renderNotAdmin() {
  app.innerHTML = authShell(`
    <div class="card auth-card center">
      <h2>This space is for Matilda</h2>
      <p>If you're a customer, your measurements and appointments are in the customer portal.</p>
      <a class="btn primary block" href="portal.html">Go to customer portal</a>
      <button class="link" id="out">Sign out</button>
    </div>`);
  $('#out').onclick = () => api.signOut();
}

// ───────── data ─────────
async function refresh() {
  const [customers, appts, catalog, orders] = await Promise.all([
    api.listCustomers(), api.listAllAppointments(), api.listCatalog({ all: true }), api.listAllOrders()
  ]);
  state.catalog = catalog;
  state.customers = customers.sort((a, b) => a.name.localeCompare(b.name));
  state.byId = Object.fromEntries(customers.map(c => [c.id, c]));
  state.appts = appts
    .map(a => ({ ...a, customerName: state.byId[a.customerId]?.name || a.customerName || 'Unknown',
                       customerPhone: state.byId[a.customerId]?.phone || a.customerPhone || '' }))
    .sort((a, b) => a.start.localeCompare(b.start));
  state.orders = orders.map(o => ({ ...o, customerName: state.byId[o.customerId]?.name || 'Unknown' }))
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
}
const active = a => a.status !== 'cancelled';
// Contact Picker API: Android Chrome (and some other mobile browsers). Not on iPhone or computers.
const canPickContacts = 'contacts' in navigator && 'ContactsManager' in window;
const initials = n => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
const nowKey = () => { const d = new Date(); return `${ymd(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

// ───────── shell ─────────
function render() {
  const nav = [['home', 'Today', 'sun'], ['calendar', 'Calendar', 'calendar'], ['customers', 'Clients', 'users'], ['orders', 'Orders', 'receipt'], ['prices', 'Prices', 'tag']];
  const current = state.view === 'customer' ? 'customers' : state.view;
  app.innerHTML = `
    <header class="apphead">
      <div class="brand-tile">
        <img src="assets/logo.svg" alt="">
        <div><p class="eyebrow-caps">My studio</p><p class="brand-name">${esc(STUDIO.name)}</p></div>
      </div>
      <button class="status-chip ${DEMO_MODE ? 'demo' : ''}" id="acct">
        ${ico(DEMO_MODE ? 'clock' : 'check')} ${DEMO_MODE ? 'Demo data' : 'Saved online'}
      </button>
    </header>
    <main id="view" class="view"></main>
    <button class="fab" id="fab" aria-label="Add">${ico('plus')}</button>
    <nav class="bottom-nav">
      ${nav.map(([k, l, i]) => `<button data-nav="${k}" class="${current === k ? 'on' : ''}"><span class="nav-ico">${ico(i)}</span>${l}</button>`).join('')}
    </nav>`;
  $('#acct').onclick = accountSheet;
  $('#fab').onclick = addSheet;
  app.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => go(b.dataset.nav));
  ({ home: viewHome, calendar: viewCalendar, customers: viewCustomers, customer: viewCustomer, prices: viewPrices, orders: viewOrders })[state.view]();
}
function go(view, extra = {}) { Object.assign(state, { view }, extra); render(); window.scrollTo(0, 0); }

function accountSheet() {
  const { el, close } = openSheet(`
    <h2>Account</h2>
    <p class="muted">Signed in as <b>${esc(state.user?.email)}</b></p>
    ${DEMO_MODE ? `<p class="hint">You're looking at sample data saved only in this browser. Connect Firebase in <code>js/config.js</code> to go live.</p>
      <button class="btn ghost block" id="reset">Reset demo data</button>` : ''}
    <button class="btn ghost block" id="details">${ico('settings')} Studio details &amp; policies</button>
    <a class="btn ghost block" href="terms.html" target="_blank" rel="noopener">${ico('file')} View your terms page</a>
    <button class="btn primary block" id="out">${ico('logout')} Sign out</button>`);
  el.querySelector('#details').onclick = () => { close(); settingsSheet(); };
  el.querySelector('#out').onclick = () => { close(); api.signOut(); };
  el.querySelector('#reset')?.addEventListener('click', async () => { api.resetDemo(); close(); await refresh(); render(); toast('Demo data reset'); });
}

// Matilda's own contact details: used on the website, price list and every "Message Matilda" button.
function settingsSheet() {
  const { el, close } = openSheet(`
    <p class="eyebrow">(Settings)</p>
    <h2>Studio details</h2>
    <p class="muted small">Customers use these on your website, price list and customer portal.</p>
    <form id="sf">
      <label>Your WhatsApp number<input name="whatsapp" type="tel" inputmode="tel" required value="${esc(STUDIO.whatsapp)}" placeholder="76 123 456"></label>
      <button type="button" class="link small" id="test-wa">${waIcon} Test this number on WhatsApp</button>
      <label style="margin-top:14px">Email <small>(optional)</small><input name="email" type="email" value="${esc(STUDIO.email)}" placeholder="matilda@example.com"></label>
      <label>Area <small>(optional)</small><input name="area" value="${esc(STUDIO.area)}" placeholder="e.g. Manzini"></label>
      <label>Hours <small>(optional)</small><input name="hours" value="${esc(STUDIO.hours)}" placeholder="e.g. Mon–Sat, 8am–5pm"></label>
      <p class="eyebrow" style="margin-top:18px">(Policies)</p>
      <div class="two">
        <label>Rush job if under <small>(days)</small><input name="rushDays" type="number" inputmode="numeric" min="1" required value="${esc(STUDIO.rushDays)}"></label>
        <label>Rush fee (${esc(STUDIO.currency)})<input name="rushFee" type="number" inputmode="decimal" min="0" value="${esc(STUDIO.rushFee)}" placeholder="e.g. 200"></label>
      </div>
      <div class="two">
        <label>Deposit <small>(%)</small><input name="depositPct" type="number" inputmode="numeric" min="0" max="100" required value="${esc(STUDIO.depositPct)}"></label>
        <label>Sell uncollected after <small>(days)</small><input name="collectDays" type="number" inputmode="numeric" min="30" required value="${esc(STUDIO.collectDays)}"></label>
      </div>
      <p class="muted small">These numbers appear in your <a href="terms.html" target="_blank" rel="noopener">terms</a>, and rush jobs are flagged automatically when booking.</p>
      <p class="err" hidden></p>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save</button></div>
    </form>`);
  const f = el.querySelector('#sf');
  el.querySelector('#test-wa').onclick = () => {
    const a = document.createElement('a');
    a.href = waLink(f.whatsapp.value, 'Testing my Sew & Sow number 🌿'); a.target = '_blank'; a.rel = 'noopener'; a.click();
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const d = formData(f);
    const whatsapp = waNumber(d.whatsapp);
    if (whatsapp.length < 10) return showErr(f, 'Please enter a full phone number, e.g. 76 123 456.');
    const data = { whatsapp, email: d.email.trim(), area: d.area.trim(), hours: d.hours.trim(),
      rushDays: Number(d.rushDays) || 14, rushFee: d.rushFee === '' ? '' : Number(d.rushFee),
      depositPct: Number(d.depositPct) || 0, collectDays: Number(d.collectDays) || 90 };
    const btn = f.querySelector('.primary'); busy(btn, true);
    try {
      await api.saveSettings(data);
      Object.assign(STUDIO, data);
      close(); toast('Studio details saved');
    } catch (err) { busy(btn, false); showErr(f, friendly(err)); }
  };
}

function addSheet() {
  const { el, close } = openSheet(`
    <h2>Add something</h2>
    <div class="add-grid">
      <button data-add="appt"><span>${ico('calendar')}</span>Appointment</button>
      <button data-add="cust"><span>${ico('user')}</span>Client</button>
      <button data-add="order"><span>${ico('receipt')}</span>Quote</button>
      <button data-add="item"><span>${ico('tag')}</span>Price item</button>
    </div>`);
  el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
    close();
    ({ appt: () => apptFormSheet({ customerId: state.view === 'customer' ? state.customerId : null, date: state.view === 'calendar' ? state.selDay : null }),
       cust: () => customerSheet(), item: () => itemSheet(),
       order: () => orderFormSheet({ customerId: state.view === 'customer' ? state.customerId : null }) })[b.dataset.add]();
  });
}

// ───────── appointment cards ─────────
const typeOf = a => APPT_TYPES[a.type] || APPT_TYPES.fitting;
const isRush = a => a.rush || (a.type === 'pickup' && !!rushInfo(a, state.appts.filter(x => x.customerId === a.customerId)));
const msgFor = (a, c) => messageFor(a.status === 'requested' ? 'confirm' : a.type, { customer: c, appt: a }) +
  (isRush(a) && a.status !== 'done' ? `\n\nPlease note: this is a rush job (less than ${STUDIO.rushDays} days), so ${rushFeeText()} is added.` : '');
const custOf = a => state.byId[a.customerId] || { name: a.customerName, phone: a.customerPhone };

function contactBtns(phone, waText, cls = 'sq') {
  if (!phone) return '';
  return `<a class="${cls}" href="tel:${esc(phone)}" aria-label="Call">${ico('phone')}</a>
          <a class="${cls}" href="${waLink(phone, waText)}" target="_blank" rel="noopener" aria-label="WhatsApp">${ico('message')}</a>`;
}

function apptCard(a, { showDay = false } = {}) {
  const t = typeOf(a), c = custOf(a);
  return `
  <div class="appt-card ${esc(a.status)}" data-appt="${esc(a.customerId)}/${esc(a.id)}" role="button" tabindex="0">
    <div class="ac-time">${showDay ? `<small>${esc(relDay(a.start))}</small>` : ''}${esc(fmtTime(a.start))}</div>
    <span class="ac-bar t-${esc(a.type)}"></span>
    <div class="ac-main">
      <b>${esc(a.customerName)}</b>
      ${a.garment ? `<span class="muted">${esc(a.garment)}</span>` : ''}
      <span class="chips"><span class="tchip t-${esc(a.type)}">${ico(t.ico)} ${esc(t.label)}</span>
        ${a.status !== 'confirmed' ? `<span class="chip ${esc(a.status)}">${esc(STATUS[a.status])}</span>` : ''}
        ${isRush(a) ? `<span class="chip rush">${ico('alert')} Rush</span>` : ''}</span>
    </div>
    <div class="ac-actions">${contactBtns(c.phone, msgFor(a, c))}</div>
  </div>`;
}
function wireAppts(root) {
  root.querySelectorAll('[data-appt]').forEach(b => {
    const open = e => {
      if (e.target.closest('a')) return;
      const [cid, aid] = b.dataset.appt.split('/');
      const a = state.appts.find(x => x.customerId === cid && x.id === aid);
      if (a) apptSheet(a);
    };
    b.onclick = open;
    b.onkeydown = e => { if (e.key === 'Enter') open(e); };
  });
}

// ───────── today ─────────
function viewHome() {
  const v = $('#view');
  const h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const t = today(), now = nowKey();
  const weekEnd = new Date(); weekEnd.setDate(weekEnd.getDate() + 7);
  const requests = state.appts.filter(a => a.status === 'requested');
  const todays = state.appts.filter(a => a.start.startsWith(t) && a.status !== 'cancelled' && a.status !== 'requested');
  const upcoming = state.appts.filter(a => a.status === 'confirmed' && a.start >= now.slice(0, 13));
  const [next, then] = upcoming;
  const soon = state.appts.filter(a => a.start.slice(0, 10) > t && a.start.slice(0, 10) <= ymd(weekEnd) && a.status === 'confirmed');

  const hero = a => {
    const c = custOf(a), ty = typeOf(a);
    const isNow = a.start.slice(0, 10) === t && a.start.slice(11, 13) === now.slice(11, 13);
    return `
    <article class="hero-card" data-appt="${esc(a.customerId)}/${esc(a.id)}" role="button" tabindex="0">
      <div>
        <p class="eyebrow-caps">${isNow ? 'Now' : 'Next up'} · ${esc(relDay(a.start))}</p>
        <h2>${esc(c.name)}</h2>
        <p class="hero-time">${esc(fmtTime(a.start))}</p>
        <p>${esc(ty.label)}${a.garment ? ` · ${esc(a.garment)}` : ''}</p>
        ${c.phone ? `<p class="hero-phone">${ico('phone')} ${esc(c.phone)}</p>` : ''}
      </div>
      <div class="round-btns">${contactBtns(c.phone, msgFor(a, c), 'round')}</div>
    </article>`;
  };
  const thenCard = a => {
    const c = custOf(a);
    return `
    <article class="then-card" data-appt="${esc(a.customerId)}/${esc(a.id)}" role="button" tabindex="0">
      <div>
        <p class="eyebrow-caps">Then · ${esc(relDay(a.start))}</p>
        <h3>${esc(c.name)}</h3>
        <p class="then-time">${esc(fmtTime(a.start))}</p>
        <p class="muted">${esc(typeOf(a).label)}${a.garment ? ` · ${esc(a.garment)}` : ''}</p>
      </div>
      <div class="round-btns">${contactBtns(c.phone, msgFor(a, c), 'round light')}</div>
    </article>`;
  };

  v.innerHTML = `
    <section class="hello">
      <h1>${greet}</h1>
      <p class="muted">${esc(fmtLongDate(t))} · ${todays.length} appointment${todays.length === 1 ? '' : 's'}</p>
    </section>
    ${next ? hero(next) : `<article class="hero-card quiet"><div><p class="eyebrow-caps">All clear</p><h2>No fittings booked</h2><p>A good day for the garden.</p></div></article>`}
    ${then ? thenCard(then) : ''}
    ${(() => { const open = state.orders.filter(o => !['cancelled', 'quote'].includes(o.status));
       const owed = open.reduce((s, o) => s + Math.max(0, orderTotals(o).balance), 0);
       const ready = state.orders.filter(o => o.status === 'ready').length;
       return owed || ready ? `<button class="money-strip" id="to-orders">
         <span><small>Owed to you</small><b>${esc(money(owed))}</b></span>
         <span><small>Ready to collect</small><b>${ready}</b></span>${ico('chevron')}</button>` : ''; })()}
    ${requests.length ? `
    <section>
      <div class="sec-row"><h2 class="sec">Waiting for you</h2><span class="count">${requests.length}</span></div>
      <div class="list">${requests.map(a => apptCard(a, { showDay: true })).join('')}</div>
    </section>` : ''}
    <section>
      <div class="sec-row"><h2 class="sec">Today's schedule</h2><span class="muted strong">${todays.length} appointment${todays.length === 1 ? '' : 's'}</span></div>
      <div class="list">${todays.length ? todays.map(a => apptCard(a)).join('') : `<p class="empty">Nothing booked today.</p>`}</div>
    </section>
    <section>
      <div class="sec-row"><h2 class="sec">Coming up</h2><span class="muted strong">next 7 days</span></div>
      <div class="list">${soon.length ? soon.map(a => apptCard(a, { showDay: true })).join('') : `<p class="empty">No confirmed appointments this week.</p>`}</div>
    </section>`;
  wireAppts(v);
  $('#to-orders')?.addEventListener('click', () => go('orders'));
}

// ───────── calendar ─────────
function viewCalendar() {
  const v = $('#view');
  const counts = {};
  state.appts.filter(active).forEach(a => { const k = a.start.slice(0, 10); counts[k] = (counts[k] || 0) + 1; });
  const label = new Date(state.calYear, state.calMonth, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const dayAppts = state.appts.filter(a => a.start.startsWith(state.selDay) && active(a));
  v.innerHTML = `
    <section class="hello"><h1>Calendar</h1></section>
    <section class="card cal">
      <div class="cal-head">
        <button class="icon-btn" data-m="-1" aria-label="Previous month">${ico('back')}</button>
        <h2>${esc(label)}</h2>
        <button class="icon-btn" data-m="1" aria-label="Next month">${ico('chevron')}</button>
      </div>
      ${monthGrid(state.calYear, state.calMonth, counts, state.selDay)}
      <button class="link center" id="to-today">Today</button>
    </section>
    <section>
      <div class="sec-row"><h2 class="sec">${esc(fmtLongDate(state.selDay))}</h2><span class="muted strong">${dayAppts.length}</span></div>
      <div class="list">${dayAppts.length ? dayAppts.map(a => apptCard(a)).join('') : '<p class="empty">No appointments.</p>'}</div>
      <button class="btn ghost block" id="add-on-day">${ico('plus')} Add on this day</button>
    </section>`;
  v.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    const d = new Date(state.calYear, state.calMonth + Number(b.dataset.m), 1);
    state.calYear = d.getFullYear(); state.calMonth = d.getMonth(); viewCalendar();
  });
  v.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { state.selDay = b.dataset.day; viewCalendar(); });
  $('#to-today').onclick = () => {
    const d = new Date(); Object.assign(state, { calYear: d.getFullYear(), calMonth: d.getMonth(), selDay: today() }); viewCalendar();
  };
  $('#add-on-day').onclick = () => apptFormSheet({ date: state.selDay });
  wireAppts(v);
}

// ───────── clients ─────────
function viewCustomers() {
  const v = $('#view');
  v.innerHTML = `
    <section class="hello"><h1>Clients</h1><p class="muted">${state.customers.length} people</p></section>
    <label class="search">${ico('search')}<input id="q" type="search" placeholder="Search name or number…" value="${esc(state.q)}" aria-label="Search clients"></label>
    <div class="list" id="clist"></div>`;
  const draw = () => {
    const q = state.q.trim().toLowerCase();
    const list = state.customers.filter(c => !q || c.name.toLowerCase().includes(q) || String(c.phone).includes(q));
    $('#clist').innerHTML = list.length ? list.map(c => {
      const next = state.appts.find(a => a.customerId === c.id && a.start.slice(0, 10) >= today() && active(a));
      return `<div class="person" data-c="${esc(c.id)}" role="button" tabindex="0">
        <span class="avatar">${esc(initials(c.name))}</span>
        <span class="person-body"><b>${esc(c.name)}</b>
          <small>${next ? `${esc(APPT_TYPES[next.type]?.label)} ${esc(relDay(next.start))}` : esc(c.phone || 'No number')}</small></span>
        <span class="ac-actions">${contactBtns(c.phone, messageFor('hello', { customer: c }))}</span>
      </div>`;
    }).join('') : `<p class="empty">${state.customers.length ? 'No match.' : 'No clients yet. Tap + to add your first one.'}</p>`;
    $('#clist').querySelectorAll('[data-c]').forEach(b => b.onclick = e => {
      if (!e.target.closest('a')) go('customer', { customerId: b.dataset.c });
    });
  };
  $('#q').oninput = e => { state.q = e.target.value; draw(); };
  draw();
}

// ───────── client detail ─────────
async function viewCustomer() {
  const v = $('#view');
  const c = state.byId[state.customerId];
  if (!c) return go('customers');
  v.innerHTML = `<p class="empty">Loading…</p>`;
  const measures = await api.listMeasurements(c.id);
  const appts = state.appts.filter(a => a.customerId === c.id).sort((a, b) => b.start.localeCompare(a.start));
  const upcoming = appts.filter(a => a.start.slice(0, 10) >= today() && active(a)).reverse();
  const past = appts.filter(a => !upcoming.includes(a));
  const latest = measures[0];

  v.innerHTML = `
    <button class="link back" id="back">${ico('back')} Clients</button>
    <article class="hero-card client">
      <div>
        <p class="eyebrow-caps">Client${c.uid ? ' · online' : ''}</p>
        <h2>${esc(c.name)}</h2>
        ${c.phone ? `<p class="hero-phone">${ico('phone')} ${esc(c.phone)}</p>` : ''}
        ${c.email ? `<p class="hero-phone">${esc(c.email)}</p>` : ''}
      </div>
      <div class="round-btns">
        ${contactBtns(c.phone, messageFor('hello', { customer: c }), 'round')}
        <button class="round" id="edit" aria-label="Edit">${ico('edit')}</button>
      </div>
    </article>
    ${c.notes ? `<p class="note">${esc(c.notes)}</p>` : ''}

    <section class="card invite">
      ${c.uid
        ? `<p>${ico('check')} ${esc(firstName(c.name))} has a portal login and can see their measurements and appointments.</p>
           <button class="link" id="unlink">Disconnect login</button>`
        : `<p class="eyebrow-caps">Portal code</p>
           <p class="code-big">${esc(fmtCode(c.id))}</p>
           <p class="muted small">Send this so ${esc(firstName(c.name))} can see their details online.</p>
           ${c.phone ? `<a class="btn wa block" href="${waLink(c.phone, messageFor('invite', { customer: c }))}" target="_blank" rel="noopener">${waIcon} Send invite on WhatsApp</a>` : ''}`}
    </section>

    <section class="card terms-card ${c.termsVersion === TERMS_VERSION ? 'ok' : 'todo'}">
      ${c.termsVersion === TERMS_VERSION
        ? `<p>${ico('shield')}<span>Agreed to your terms on ${esc(fmtDate(ymd(new Date(c.termsAcceptedAt))))}${c.termsAcceptedVia === 'portal' ? ' in the portal' : ' (recorded by you)'}.</span></p>`
        : `<p>${ico('alert')}<span>${esc(firstName(c.name))} hasn't agreed to your terms yet${c.termsVersion ? ' (they agreed to an older version)' : ''}. Do this before buying fabric or starting work.</span></p>
           <div class="row-btns">
             ${c.phone ? `<a class="btn wa" href="${waLink(c.phone, messageFor('terms', { customer: c }))}" target="_blank" rel="noopener">${waIcon} Send terms</a>` : ''}
             <button class="btn ghost" id="mark-terms">Mark as agreed</button>
           </div>`}
    </section>

    <section>
      <div class="sec-row"><h2 class="sec">Measurements</h2><button class="btn small primary" id="add-m">${ico('plus')} New set</button></div>
      ${latest ? measureCard(latest, true) : '<p class="empty">No measurements yet.</p>'}
      ${measures.length > 1 ? `<details class="history"><summary>Earlier sets (${measures.length - 1})</summary>${measures.slice(1).map(m => measureCard(m)).join('')}</details>` : ''}
    </section>

    <section>
      <div class="sec-row"><h2 class="sec">Orders &amp; payments</h2><button class="btn small primary" id="add-o">${ico('plus')} Quote</button></div>
      <div class="list">${state.orders.filter(o => o.customerId === c.id).map(orderCard).join('') || '<p class="empty">No quotes yet.</p>'}</div>
    </section>

    <section>
      <div class="sec-row"><h2 class="sec">Appointments</h2><button class="btn small primary" id="add-a">${ico('plus')} Book</button></div>
      <div class="list">${upcoming.length ? upcoming.map(a => apptCard(a, { showDay: true })).join('') : '<p class="empty">Nothing upcoming.</p>'}</div>
      ${past.length ? `<details class="history"><summary>Past & cancelled (${past.length})</summary><div class="list">${past.map(a => apptCard(a, { showDay: true })).join('')}</div></details>` : ''}
    </section>

    <button class="link danger center" id="del">Delete client</button>`;

  $('#back').onclick = () => go('customers');
  $('#mark-terms')?.addEventListener('click', async () => {
    if (!(await confirmSheet(`Record that ${firstName(c.name)} has agreed to your terms (for example, they replied "I agree" on WhatsApp)?`, 'Yes, record it'))) return;
    await api.acceptTerms(c.id, TERMS_VERSION, 'studio'); await refresh(); toast('Agreement recorded'); viewCustomer();
  });
  $('#edit').onclick = () => customerSheet(c);
  $('#add-m').onclick = () => measureSheet(c, latest);
  $('#add-a').onclick = () => apptFormSheet({ customerId: c.id });
  $('#add-o').onclick = () => orderFormSheet({ customerId: c.id });
  wireOrders(v);
  $('#unlink')?.addEventListener('click', async () => {
    if (!(await confirmSheet(`Disconnect ${firstName(c.name)}'s portal login? You can send a new invite later.`, 'Disconnect'))) return;
    await api.unlinkCustomer(c.id); await refresh(); viewCustomer();
  });
  $('#del').onclick = async () => {
    if (!(await confirmSheet(`Delete ${c.name} and all their measurements and appointments? This can't be undone.`))) return;
    await api.deleteCustomer(c.id); await refresh(); toast('Client deleted'); go('customers');
  };
  v.querySelectorAll('[data-del-m]').forEach(b => b.onclick = async () => {
    if (!(await confirmSheet('Delete this measurement set?'))) return;
    await api.deleteMeasurement(c.id, b.dataset.delM); viewCustomer();
  });
  wireAppts(v);
}

function measureCard(m, isLatest = false) {
  const vals = Object.entries(m.values || {}).filter(([, x]) => x !== '' && x != null);
  return `
  <article class="card measure ${isLatest ? 'latest' : ''}">
    <header><b>${esc(m.garment || 'Measurements')}</b><small>${esc(fmtDate(m.date))}${isLatest ? ' · latest' : ''}</small></header>
    <dl>${vals.map(([k, x]) => `<div><dt>${esc(measureLabel(k))}</dt><dd>${esc(x)}<small>${esc(m.unit || 'cm')}</small></dd></div>`).join('')}</dl>
    ${m.notes ? `<p class="note">${esc(m.notes)}</p>` : ''}
    <button class="link danger small" data-del-m="${esc(m.id)}">Delete</button>
  </article>`;
}

// ───────── prices ─────────
function viewPrices() {
  const v = $('#view');
  const groups = groupCatalog(state.catalog);
  v.innerHTML = `
    <section class="hello">
      <h1>Prices</h1>
      <p class="muted">Clients see these in their portal and on your home page. Hidden items are only visible to you.</p>
    </section>
    <section class="card services-card">
      <div class="sec-row"><h2 class="sec">Services</h2><button class="btn small ghost" id="manage-svc">${ico('settings')} Manage</button></div>
      <div class="svc-chips">${services().map(s => `<button class="svc-chip ${s.on === false ? 'off' : ''}" data-svc="${esc(s.id)}" aria-pressed="${s.on !== false}">
        <span class="dot"></span>${esc(s.title)}</button>`).join('') || '<p class="muted small">No services yet.</p>'}</div>
      <p class="muted small">Tap a service to switch it on or off. When it's off, it disappears from your website and its prices are hidden from clients.</p>
    </section>
    <section class="card services-card">
      <div class="sec-row"><h2 class="sec">Discounts</h2><button class="btn small ghost" id="manage-disc">${ico('percent')} Manage</button></div>
      <div class="svc-chips">${discountsList().map(d => `<span class="svc-chip ${d.on === false ? 'off' : ''}"><span class="dot"></span>${esc(discountText(d))}</span>`).join('') || '<p class="muted small">No discounts yet.</p>'}</div>
      <p class="muted small">Pick these when you write a quote, or give a one-off discount.</p>
    </section>
    ${groups.length ? groups.map(([cat, items]) => `
      <section class="price-group-studio">
        <p class="eyebrow">(${esc(cat)})${offServiceFor(cat) ? ` <span class="chip cancelled">Hidden: ${esc(offServiceFor(cat).title)} is off</span>` : ''}</p>
        <div class="price-list card">
          ${items.map(it => `
          <button class="price-row ${it.visible ? '' : 'hidden-item'}" data-item="${esc(it.id)}">
            <span class="price-name"><b>${esc(it.name)}</b>${it.description ? `<small>${esc(it.description)}</small>` : ''}
              ${it.visible ? '' : '<span class="chip cancelled">Hidden</span>'}</span>
            <span class="price">${priceLabel(it)}</span>${ico('chevron', 'row-chev')}
          </button>`).join('')}
        </div>
      </section>`).join('') : '<p class="empty">No items yet. Tap + to add your first price.</p>'}`;
  v.querySelectorAll('[data-item]').forEach(b => b.onclick = () => itemSheet(state.catalog.find(x => x.id === b.dataset.item)));
  $('#manage-svc').onclick = servicesSheet;
  $('#manage-disc').onclick = discountsSheet;
  v.querySelectorAll('[data-svc]').forEach(b => b.onclick = async () => {
    const list = services().map(s => s.id === b.dataset.svc ? { ...s, on: s.on === false } : s);
    const s = list.find(x => x.id === b.dataset.svc);
    await saveServices(list);
    toast(`${s.title} is now ${s.on ? 'on' : 'off'}`); viewPrices();
  });
}

// ───────── services ─────────
async function saveServices(list) {
  await api.saveSettings({ services: list });
  STUDIO.services = list;
}

function servicesSheet() {
  const list = services();
  const { el, close } = openSheet(`
    <p class="eyebrow">(Services)</p>
    <h2>Your services</h2>
    <p class="muted small">Switch a service off when you're not taking that kind of work. You can switch it back on any time.</p>
    <div class="svc-list">
      ${list.map(s => `
      <div class="svc-row">
        <span class="svc-ico">${ico(s.ico || 'scissors')}</span>
        <span class="svc-body"><b>${esc(s.title)}</b><small>${esc((s.categories || []).length ? 'Prices: ' + s.categories.join(', ') : 'No price categories linked')}</small></span>
        <button class="icon-btn" data-edit="${esc(s.id)}" aria-label="Edit ${esc(s.title)}">${ico('edit')}</button>
        <label class="switch" aria-label="${esc(s.title)} on or off"><input type="checkbox" data-toggle="${esc(s.id)}" ${s.on !== false ? 'checked' : ''}><span></span></label>
      </div>`).join('')}
    </div>
    <button class="btn ghost block" id="add-svc">${ico('plus')} Add a service</button>
    <button class="btn primary block" data-close>Done</button>`);
  el.querySelectorAll('[data-toggle]').forEach(cb => cb.onchange = async () => {
    const next = services().map(s => s.id === cb.dataset.toggle ? { ...s, on: cb.checked } : s);
    await saveServices(next);
    toast(`${next.find(s => s.id === cb.dataset.toggle).title} is now ${cb.checked ? 'on' : 'off'}`);
    if (state.view === 'prices') viewPrices();
  });
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { close(); serviceSheet(services().find(s => s.id === b.dataset.edit)); });
  el.querySelector('#add-svc').onclick = () => { close(); serviceSheet(); };
}

function serviceSheet(svc = null) {
  const cats = [...new Set([...state.catalog.map(x => x.category).filter(Boolean), ...(svc?.categories || [])])].sort();
  const icon = svc?.ico || 'scissors';
  const { el, close } = openSheet(`
    <p class="eyebrow">(Service)</p>
    <h2>${svc ? 'Edit service' : 'New service'}</h2>
    <form id="svf">
      <label>Name<input name="title" required value="${esc(svc?.title)}" placeholder="e.g. Curtains & cushions"></label>
      <label>Short description <small>(shown on your website)</small><textarea name="desc" rows="2">${esc(svc?.desc)}</textarea></label>
      <p class="label-like">Icon</p>
      <fieldset class="types">${SERVICE_ICONS.map(i => `<label class="pill"><input type="radio" name="ico" value="${i}" ${i === icon ? 'checked' : ''}><span aria-label="${i}">${ico(i)}</span></label>`).join('')}</fieldset>
      <p class="label-like">Price categories for this service <small>(hidden from clients while it's off)</small></p>
      <fieldset class="types">${cats.map(c => `<label class="pill"><input type="checkbox" name="cat" value="${esc(c)}" ${(svc?.categories || []).includes(c) ? 'checked' : ''}><span>${esc(c)}</span></label>`).join('') || '<p class="muted small">Add prices first, then link their category here.</p>'}</fieldset>
      <label class="check"><input type="checkbox" name="on" ${svc?.on === false ? '' : 'checked'}> I'm offering this now</label>
      <p class="err" hidden></p>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save</button></div>
      ${svc ? '<button type="button" class="link danger center" id="del-svc">Delete service</button>' : ''}
    </form>`);
  const f = el.querySelector('#svf');
  f.onsubmit = async e => {
    e.preventDefault();
    const title = f.title.value.trim();
    const data = { id: svc?.id || 's' + Date.now().toString(36), title, short: svc?.short && svc.title === title ? svc.short : title.toLowerCase(),
      desc: f.desc.value.trim(), ico: f.ico.value, on: f.on.checked,
      categories: [...f.querySelectorAll('[name=cat]:checked')].map(x => x.value) };
    const list = svc ? services().map(s => s.id === svc.id ? data : s) : [...services(), data];
    busy(f.querySelector('.primary'), true);
    try { await saveServices(list); close(); toast('Service saved'); go('prices'); servicesSheet(); }
    catch (err) { busy(f.querySelector('.primary'), false); showErr(f, friendly(err)); }
  };
  el.querySelector('#del-svc')?.addEventListener('click', async () => {
    close();
    if (!(await confirmSheet(`Delete “${svc.title}”? Its prices stay in your price list.`))) return;
    await saveServices(services().filter(s => s.id !== svc.id)); toast('Service deleted'); go('prices');
  });
}

function itemSheet(it = null) {
  const cats = [...new Set(state.catalog.map(x => x.category).filter(Boolean))].sort();
  const type = it?.priceType || 'fixed';
  const { el, close } = openSheet(`
    <h2>${it ? 'Edit item' : 'New price item'}</h2>
    <form id="pf">
      <label>Item name<input name="name" required value="${esc(it?.name)}" placeholder="e.g. Bridesmaid dress"></label>
      <label>Category<input name="category" list="cats" required value="${esc(it?.category)}" placeholder="e.g. Dresses, Alterations"></label>
      <datalist id="cats">${cats.map(c => `<option>${esc(c)}</option>`).join('')}</datalist>
      <fieldset class="types">
        ${Object.entries(PRICE_TYPES).map(([k, l]) => `<label class="pill"><input type="radio" name="priceType" value="${k}" ${type === k ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}
      </fieldset>
      <div class="two price-fields">
        <label>Price (${esc(STUDIO.currency)})<input name="price" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(it?.price)}"></label>
        <label>Per… <small>(optional)</small><input name="unit" value="${esc(it?.unit)}" placeholder="each, per metre"></label>
      </div>
      <label>Description <small>(optional)</small><textarea name="description" rows="2">${esc(it?.description)}</textarea></label>
      <label class="check"><input type="checkbox" name="visible" ${it?.visible === false ? '' : 'checked'}> Show to clients</label>
      <p class="err" hidden></p>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save</button></div>
      ${it ? '<button type="button" class="link danger center" id="del-item">Delete item</button>' : ''}
    </form>`);
  const f = el.querySelector('#pf');
  const syncPrice = () => {
    const quote = f.priceType.value === 'quote';
    el.querySelector('.price-fields').hidden = quote;
    f.price.required = !quote;
  };
  f.querySelectorAll('[name=priceType]').forEach(r => r.onchange = syncPrice); syncPrice();
  f.onsubmit = async e => {
    e.preventDefault();
    const d = formData(f);
    const data = {
      name: d.name.trim(), category: d.category.trim(), priceType: d.priceType,
      price: d.priceType === 'quote' ? '' : Number(d.price), unit: d.priceType === 'quote' ? '' : d.unit.trim(),
      description: d.description.trim(), visible: f.visible.checked
    };
    const btn = f.querySelector('.primary'); busy(btn, true);
    try {
      if (it) await api.updateCatalogItem(it.id, data); else await api.addCatalogItem(data);
      await refresh(); close(); toast(it ? 'Price updated' : 'Item added');
      go('prices');
    } catch (err) { busy(btn, false); showErr(f, friendly(err)); }
  };
  el.querySelector('#del-item')?.addEventListener('click', async () => {
    close();
    if (!(await confirmSheet(`Delete “${it.name}” from the price list?`))) return;
    await api.deleteCatalogItem(it.id); await refresh(); toast('Item deleted'); go('prices');
  });
}

// ───────── orders: quotes, payments, balances ─────────
const payChip = t => `<span class="chip pay-${t.payKey}">${esc(t.payState)}</span>`;
const statusChip = o => `<span class="chip ost-${esc(o.status)}">${esc(ORDER_STATUS[o.status]?.label || o.status)}</span>`;

function orderCard(o) {
  const t = orderTotals(o);
  return `
  <div class="order-card ${esc(o.status)}" data-order="${esc(o.customerId)}/${esc(o.id)}" role="button" tabindex="0">
    <div class="oc-main">
      <b>${esc(o.title || 'Order')}</b>
      <small>${esc(o.customerName || state.byId[o.customerId]?.name || '')}</small>
      <span class="chips">${statusChip(o)}${o.status !== 'cancelled' ? payChip(t) : ''}</span>
      ${stageIndex(o.status) >= 0 ? `<span class="mini-track" aria-label="Step ${stageIndex(o.status) + 1} of ${STAGES.length}"><i style="width:${progressPct(o.status)}%"></i></span>` : ''}
    </div>
    <div class="oc-money">
      <b>${esc(money(t.total))}</b>
      ${o.status === 'quote' ? '<small class="q">Not agreed yet</small>' : o.status !== 'cancelled' && t.balance > 0 ? `<small>${esc(money(t.balance))} owing</small>` : o.status !== 'cancelled' && t.total ? '<small class="ok">Paid</small>' : ''}
    </div>
  </div>`;
}
function wireOrders(root) {
  root.querySelectorAll('[data-order]').forEach(b => {
    const open = () => {
      const [cid, oid] = b.dataset.order.split('/');
      const o = state.orders.find(x => x.customerId === cid && x.id === oid);
      if (o) orderSheet(o);
    };
    b.onclick = open; b.onkeydown = e => { if (e.key === 'Enter') open(); };
  });
}

function viewOrders() {
  const v = $('#view');
  const live = state.orders.filter(o => !['cancelled', 'collected'].includes(o.status));
  const owed = state.orders.filter(o => !['cancelled', 'quote'].includes(o.status)).reduce((s, o) => s + Math.max(0, orderTotals(o).balance), 0);
  const filters = {
    open: ['Open', o => !['cancelled', 'collected'].includes(o.status)],
    owing: ['Owing', o => !['cancelled', 'quote'].includes(o.status) && orderTotals(o).balance > 0],
    quotes: ['Quotes', o => o.status === 'quote'],
    all: ['All', () => true]
  };
  const list = state.orders.filter(filters[state.orderFilter][1]);
  v.innerHTML = `
    <section class="hello"><h1>Orders</h1><p class="muted">Quotes, deposits and what's still owed.</p></section>
    <section class="tiles">
      <div><small>Owed to you</small><b>${esc(money(owed))}</b></div>
      <div><small>Open orders</small><b>${live.length}</b></div>
      <div><small>Quotes waiting</small><b>${state.orders.filter(o => o.status === 'quote').length}</b></div>
    </section>
    <div class="types filter-pills">${Object.entries(filters).map(([k, [l]]) =>
      `<label class="pill"><input type="radio" name="of" value="${k}" ${state.orderFilter === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
    <div class="list">${list.map(orderCard).join('') || '<p class="empty">Nothing here. Tap + then Quote to write one.</p>'}</div>`;
  v.querySelectorAll('[name=of]').forEach(r => r.onchange = () => { state.orderFilter = r.value; viewOrders(); });
  wireOrders(v);
}

// The quote editor: items from the price list or typed, a discount, rush fee, deposit.
function orderFormSheet({ customerId = null, order = null }) {
  if (!state.customers.length) { toast('Add a client first'); return customerSheet(); }
  const cid = order?.customerId || customerId;
  const custAppts = id => state.appts.filter(a => a.customerId === id);
  const hasRush = id => custAppts(id).some(a => a.rush && a.status !== 'cancelled');
  const rushDefault = Number(STUDIO.rushFee) || 0;
  let items = (order?.items || []).map(i => ({ ...i }));
  if (!items.length) items = [{ name: '', qty: 1, price: '' }];
  const presets = discountsList().filter(d => d.on !== false);
  const d0 = order?.discount;
  const dSel = !d0 ? '' : (presets.find(p => p.name === d0.name && p.type === d0.type && Number(p.value) === Number(d0.value))?.id || 'custom');
  const catalogOpts = groupCatalog(state.catalog).map(([cat, list]) =>
    `<optgroup label="${esc(cat)}">${list.filter(i => i.priceType !== 'quote').map(i => `<option value="${esc(i.id)}">${esc(i.name)} · ${esc(money(i.price))}</option>`).join('')}</optgroup>`).join('');
  const { el, close } = openSheet(`
    <p class="eyebrow">(${order ? 'Edit quote' : 'New quote'})</p>
    <h2>${order ? esc(order.title || 'Quote') : 'Write a quote'}</h2>
    <form id="of">
      <label>Client
        <select name="customerId" required ${order ? 'disabled' : ''}>
          <option value="">Choose…</option>
          ${state.customers.map(c => `<option value="${esc(c.id)}" ${c.id === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
      </label>
      <label>What's it for?<input name="title" required value="${esc(order?.title)}" placeholder="e.g. Wedding guest dress"></label>
      <p class="label-like">Items</p>
      <div id="items"></div>
      <div class="row-btns tight">
        <select id="from-list" aria-label="Add from price list"><option value="">+ From price list…</option>${catalogOpts}</select>
        <button type="button" class="btn ghost small" id="add-item">${ico('plus')} Other item</button>
      </div>
      <label style="margin-top:14px">Discount
        <select name="discount">
          <option value="">No discount</option>
          ${presets.map(p => `<option value="${esc(p.id)}" ${dSel === p.id ? 'selected' : ''}>${esc(discountText(p))}</option>`).join('')}
          <option value="custom" ${dSel === 'custom' ? 'selected' : ''}>One-off discount…</option>
        </select>
      </label>
      <div class="two custom-disc" ${dSel === 'custom' ? '' : 'hidden'}>
        <label>Amount<input name="dValue" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(dSel === 'custom' ? d0.value : '')}"></label>
        <label>Type<select name="dType"><option value="amount" ${d0?.type !== 'percent' ? 'selected' : ''}>${esc(STUDIO.currency)} off</option><option value="percent" ${d0?.type === 'percent' ? 'selected' : ''}>% off</option></select></label>
      </div>
      <label class="custom-disc" ${dSel === 'custom' ? '' : 'hidden'}>Reason <small>(shown to the client)</small><input name="dName" value="${esc(dSel === 'custom' ? d0.name || '' : '')}" placeholder="e.g. Birthday"></label>
      <div class="two">
        <label class="check"><input type="checkbox" name="rushOn" ${order ? (order.rushFee ? 'checked' : '') : (cid && hasRush(cid) ? 'checked' : '')}> Rush fee</label>
        <label>Rush fee (${esc(STUDIO.currency)})<input name="rushFee" type="number" inputmode="decimal" min="0" value="${esc(order?.rushFee || rushDefault || '')}"></label>
      </div>
      <div class="two">
        <label>Deposit <small>(%)</small><input name="depositPct" type="number" min="0" max="100" value="${esc(order?.depositPct ?? STUDIO.depositPct)}"></label>
        <label>Needed by<input name="dueDate" type="date" value="${esc(order?.dueDate || '')}"></label>
      </div>
      <label>Status<select name="status">${Object.entries(ORDER_STATUS).map(([k, s]) => `<option value="${k}" ${(order?.status || 'quote') === k ? 'selected' : ''}>${esc(s.label)}: ${esc(s.hint)}</option>`).join('')}</select></label>
      <label>Notes <small>(the client can see these)</small><textarea name="notes" rows="2">${esc(order?.notes)}</textarea></label>
      <div class="quote-sum" id="qsum"></div>
      <p class="err" hidden></p>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">${order ? 'Save' : 'Save quote'}</button></div>
    </form>`);
  const f = el.querySelector('#of');
  const box = el.querySelector('#items');
  const syncItems = () => {
    box.querySelectorAll('.item-row').forEach((r, i) => {
      items[i] = { name: r.querySelector('[data-k=name]').value, qty: Number(r.querySelector('[data-k=qty]').value) || 1, price: r.querySelector('[data-k=price]').value };
    });
  };
  const drawItems = () => {
    box.innerHTML = items.map((it, i) => `
      <div class="item-row">
        <input data-k="name" value="${esc(it.name)}" placeholder="Item" aria-label="Item ${i + 1}">
        <input data-k="qty" type="number" inputmode="numeric" min="1" value="${esc(it.qty || 1)}" aria-label="Quantity">
        <input data-k="price" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(it.price)}" placeholder="${esc(STUDIO.currency)}" aria-label="Price each">
        <button type="button" class="icon-btn" data-rm="${i}" aria-label="Remove item">${ico('trash')}</button>
      </div>`).join('') + '<p class="muted small item-hint">Item · how many · price each</p>';
    box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { syncItems(); items.splice(Number(b.dataset.rm), 1); if (!items.length) items.push({ name: '', qty: 1, price: '' }); drawItems(); sum(); });
  };
  const read = () => {
    syncItems();
    const d = formData(f);
    let discount = null;
    if (d.discount === 'custom') { if (Number(d.dValue)) discount = { name: d.dName.trim(), type: d.dType, value: Number(d.dValue) }; }
    else if (d.discount) { const p = presets.find(x => x.id === d.discount); if (p) discount = { name: p.name, type: p.type, value: Number(p.value) }; }
    return {
      title: d.title.trim(), status: d.status, notes: d.notes.trim(), dueDate: d.dueDate || '',
      items: items.filter(i => i.name.trim() || Number(i.price)).map(i => ({ name: i.name.trim(), qty: Number(i.qty) || 1, price: Number(i.price) || 0 })),
      discount, rushFee: f.rushOn.checked ? Number(d.rushFee) || 0 : 0, depositPct: Number(d.depositPct) || 0,
      payments: order?.payments || []
    };
  };
  const sum = () => {
    const o = read(), t = orderTotals(o);
    el.querySelectorAll('.custom-disc').forEach(x => x.hidden = f.discount.value !== 'custom');
    el.querySelector('#qsum').innerHTML = `
      <div><span>Items</span><b>${esc(money(t.subtotal))}</b></div>
      ${t.discount ? `<div><span>Discount</span><b>−${esc(money(t.discount))}</b></div>` : ''}
      ${t.rush ? `<div><span>Rush fee</span><b>${esc(money(t.rush))}</b></div>` : ''}
      <div class="tot"><span>Total</span><b>${esc(money(t.total))}</b></div>
      <div><span>Deposit to start (${t.depositPct}%)</span><b>${esc(money(t.depositDue))}</b></div>`;
  };
  drawItems(); sum();
  f.addEventListener('input', sum); f.addEventListener('change', sum);
  el.querySelector('#add-item').onclick = () => { syncItems(); items.push({ name: '', qty: 1, price: '' }); drawItems(); sum(); box.querySelector('.item-row:last-of-type [data-k=name]').focus(); };
  el.querySelector('#from-list').onchange = e => {
    const it = state.catalog.find(x => x.id === e.target.value); e.target.value = '';
    if (!it) return;
    syncItems();
    const blank = items.findIndex(i => !i.name.trim() && !Number(i.price));
    const row = { name: it.name, qty: 1, price: Number(it.price) || 0 };
    if (blank >= 0) items[blank] = row; else items.push(row);
    if (!f.title.value.trim()) f.title.value = it.name;
    drawItems(); sum();
  };
  f.customerId.onchange = () => { if (!order) f.rushOn.checked = hasRush(f.customerId.value); sum(); };
  f.onsubmit = async e => {
    e.preventDefault();
    const theCid = order ? order.customerId : f.customerId.value;
    if (!state.byId[theCid]) return showErr(f, 'Choose a client.');
    const data = read();
    if (!data.items.length) return showErr(f, 'Add at least one item.');
    const btn = f.querySelector('.primary'); busy(btn, true);
    try {
      let id = order?.id;
      data.updates = order?.updates || [];
      if (!order || order.status !== data.status) data.updates = [...data.updates, ...(data.status === 'quote' ? [] : [{ id: 'u' + Date.now().toString(36), at: Date.now(), stage: data.status, note: '' }])];
      if (data.status !== 'quote') data.trackToken = order?.trackToken || newTrackToken();
      if (order) await api.updateOrder(theCid, order.id, data); else id = await api.addOrder(theCid, data);
      if (data.trackToken) await syncTracking({ ...(order || {}), ...data, customerId: theCid });
      await refresh(); close(); toast(order ? 'Quote updated' : 'Quote saved');
      render();
      const saved = state.orders.find(o => o.customerId === theCid && o.id === id);
      if (saved) orderSheet(saved, !order);
    } catch (err) { busy(btn, false); showErr(f, friendly(err)); }
  };
}

function quoteMessage(o, c) {
  const t = orderTotals(o);
  const lines = t.items.map(i => `• ${i.name}${(Number(i.qty) || 1) > 1 ? ` × ${i.qty}` : ''}: ${money((Number(i.qty) || 1) * Number(i.price))}`);
  return [`Hello ${firstName(c.name)}, it's Matilda from Sew & Sow 🌿 Here is your quote for ${o.title}:`, '', ...lines,
    t.discount ? `Discount${o.discount?.name ? ` (${o.discount.name})` : ''}: −${money(t.discount)}` : null,
    t.rush ? `Rush fee: ${money(t.rush)}` : null,
    `*Total: ${money(t.total)}*`, `Deposit to start: ${money(t.depositDue)} (${t.depositPct}%)`, '',
    `You can see this any time in your customer portal: ${portalUrl()}`].filter(l => l !== null).join('\n');
}
function balanceMessage(o, c) {
  const t = orderTotals(o), last = (o.payments || []).slice(-1)[0];
  return `Hello ${firstName(c.name)}, it's Matilda from Sew & Sow 🌿 ` +
    (last ? `Thank you for your payment of ${money(last.amount)}. ` : '') +
    `For your ${o.title}, you've paid ${money(t.paid)} of ${money(t.total)}. ` +
    (t.balance > 0 ? `The balance is ${money(t.balance)}.` : `You're all paid up, thank you!`);
}

function orderSheet(o, justSaved = false, justUpdated = null) {
  const c = state.byId[o.customerId] || { name: o.customerName };
  if (!o.trackToken && o.status !== 'quote') ensureTracking(o);
  const t = orderTotals(o);
  const { el, close } = openSheet(`
    ${justSaved ? `<p class="banner">Saved. Send it to ${esc(firstName(c.name))} on WhatsApp 👇</p>` : ''}
    <p class="eyebrow">(Order)</p>
    <h2>${esc(o.title || 'Order')}</h2>
    <p class="lead">${esc(c.name)}</p>
    <p class="chips">${statusChip(o)}${o.status !== 'cancelled' ? payChip(t) : ''}${o.dueDate ? `<span class="chip">Needed by ${esc(fmtDate(o.dueDate))}</span>` : ''}</p>
    ${justUpdated && c.phone ? `<a class="btn wa block" target="_blank" rel="noopener" href="${waLink(c.phone, updateMessage(o, c, justUpdated))}">${waIcon} Tell ${esc(firstName(c.name))} on WhatsApp</a>` : ''}
    <p class="label-like">Progress</p>
    ${trackerHtml(o)}
    <div class="row-btns">
      ${nextStage(o.status) && o.status !== 'cancelled' ? `<button class="btn primary" id="o-next">${ico('arrow')} ${o.status === 'quote' ? 'Confirm order' : `Move to: ${esc(ORDER_STATUS[nextStage(o.status)].label)}`}</button>` : ''}
      ${o.status !== 'quote' && o.status !== 'cancelled' ? `<button class="btn ghost" id="o-upd">${ico('bell')} Post an update</button>` : ''}
    </div>
    ${o.trackToken && o.status !== 'quote' ? `<div class="track-link"><span>${ico('share')}<span><b>Tracking link</b><small>Anyone with this link can see progress (no prices).</small></span></span>
      <span class="row-btns tight">${c.phone ? `<a class="btn small wa soft" target="_blank" rel="noopener" href="${waLink(c.phone, `Hello ${firstName(c.name)}, it's Matilda from Sew & Sow 🌿 You can follow your ${o.title || 'order'} here: ${trackUrl(o.trackToken)}`)}">${waIcon} Send</a>` : ''}
      <button class="btn small ghost" id="o-copy">${ico('copy')} Copy</button></span></div>` : ''}
    <p class="label-like" style="margin-top:14px">Money</p>
    ${orderBreakdownHtml(o)}
    ${o.status !== 'cancelled' && t.depositLeft > 0 ? `<p class="rush-warn">${ico('wallet')}<span><b>Deposit still due: ${esc(money(t.depositLeft))}</b>. Per your terms, don't buy or cut fabric until it's paid.</span></p>` : ''}
    ${o.notes ? `<p class="note">${esc(o.notes)}</p>` : ''}
    <button class="btn primary block" id="o-pay">${ico('wallet')} Record a payment</button>
    ${c.phone ? `<a class="btn wa block" target="_blank" rel="noopener" href="${waLink(c.phone, o.status === 'quote' ? quoteMessage(o, c) : balanceMessage(o, c))}">${waIcon} ${o.status === 'quote' ? 'Send quote' : 'Send balance'}</a>` : ''}
    ${(o.updates || []).length ? `<p class="label-like" style="margin-top:14px">Updates the client sees</p>${timelineHtml(o.updates, { canDelete: true })}` : ''}
    <label style="margin-top:14px">Jump to a step<select id="o-status">${Object.entries(ORDER_STATUS).map(([k, s]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${esc(s.label)}: ${esc(s.hint)}</option>`).join('')}</select></label>
    ${(o.payments || []).length ? `<p class="label-like">Payments</p><div class="pay-list">${o.payments.map((p, i) => `
      <div class="pay-row"><span><b>${esc(money(p.amount))}</b><small>${esc(fmtDate(p.date || today()))}${p.method ? ` · ${esc(p.method)}` : ''}${p.note ? ` · ${esc(p.note)}` : ''}</small></span>
      <button class="icon-btn" data-delpay="${i}" aria-label="Delete payment">${ico('trash')}</button></div>`).join('')}</div>` : ''}
    <div class="row-btns">
      <button class="btn ghost" id="o-edit">${ico('edit')} Edit</button>
      <button class="btn ghost" id="o-cust">Client</button>
      <button class="btn ghost danger" id="o-del">Delete</button>
    </div>`);
  el.querySelector('#o-pay').onclick = () => { close(); paymentSheet(o); };
  el.querySelector('#o-edit').onclick = () => { close(); orderFormSheet({ order: o }); };
  el.querySelector('#o-cust').onclick = () => { close(); go('customer', { customerId: o.customerId }); };
  el.querySelector('#o-status').onchange = e => { close(); updateSheet(o, e.target.value); };
  el.querySelector('#o-next')?.addEventListener('click', () => { close(); updateSheet(o, nextStage(o.status)); });
  el.querySelector('#o-upd')?.addEventListener('click', () => { close(); updateSheet(o, null); });
  el.querySelector('#o-copy')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(trackUrl(o.trackToken)); toast('Link copied'); } catch { toast(trackUrl(o.trackToken)); }
  });
  el.querySelectorAll('[data-delupd]').forEach(b => b.onclick = async () => {
    close();
    if (!(await confirmSheet('Delete this update? The client will no longer see it.'))) return;
    const updates = (o.updates || []).filter((_, i) => i !== Number(b.dataset.delupd));
    await api.updateOrder(o.customerId, o.id, { updates }); await syncTracking({ ...o, updates });
    await refresh(); render(); toast('Update deleted');
  });
  el.querySelectorAll('[data-delpay]').forEach(b => b.onclick = async () => {
    const p = o.payments[Number(b.dataset.delpay)];
    close();
    if (!(await confirmSheet(`Delete the payment of ${money(p.amount)} on ${fmtDate(p.date || today())}?`))) return;
    await api.updateOrder(o.customerId, o.id, { payments: o.payments.filter((_, i) => i !== Number(b.dataset.delpay)) });
    await refresh(); render(); toast('Payment deleted');
  });
  el.querySelector('#o-del').onclick = async () => {
    close();
    if (!(await confirmSheet(`Delete “${o.title}” and its payment history? This can't be undone.`))) return;
    await api.deleteOrder(o.customerId, o.id);
    if (o.trackToken) await api.deleteTracking(o.trackToken).catch(() => {});
    await refresh(); render(); toast('Order deleted');
  };
}

// ───────── tracking: steps + updates the client sees ─────────
async function syncTracking(o) {
  if (!o.trackToken) return;
  const c = state.byId[o.customerId] || {};
  try { await api.saveTracking(o.trackToken, trackingPublic(o, c.name)); } catch (e) { console.warn('tracking not saved', e); }
}
async function ensureTracking(o) {
  o.trackToken = newTrackToken();
  await api.updateOrder(o.customerId, o.id, { trackToken: o.trackToken });
  await syncTracking(o);
}
function updateMessage(o, c, u) {
  const i = stageIndex(o.status);
  return [`Hello ${firstName(c.name)}, an update on your ${o.title || 'order'} from Sew & Sow 🌿`, '',
    u.stage ? `*${ORDER_STATUS[u.stage]?.label || u.stage}*${i >= 0 ? ` (step ${i + 1} of ${STAGES.length})` : ''}` : null,
    u.note || (u.stage ? STAGE_MSG[u.stage] : '') || null, '',
    o.trackToken ? `Follow its progress here: ${trackUrl(o.trackToken)}` : null].filter(l => l !== null).join('\n');
}
// Move an order to a step (or just post a note) and add it to the client's timeline.
function updateSheet(o, stage) {
  const c = state.byId[o.customerId] || { name: o.customerName };
  const target = stage || o.status;
  const { el, close } = openSheet(`
    <p class="eyebrow">(Update)</p>
    <h2>${stage && stage !== o.status ? `Move to: ${esc(ORDER_STATUS[stage]?.label || stage)}` : 'Post an update'}</h2>
    <p class="muted small">${esc(o.title)} · ${esc(c.name)}. ${esc(firstName(c.name))} sees this in the portal and on the tracking link.</p>
    <form id="uf">
      <label>Step<select name="stage">${[...STAGES, 'cancelled'].map(k => `<option value="${k}" ${target === k ? 'selected' : ''}>${esc(ORDER_STATUS[k].label)}</option>`).join('')}</select></label>
      <label>Note for ${esc(firstName(c.name))} <small>(optional)</small><textarea name="note" rows="3" placeholder="${esc(STAGE_MSG[target] || 'e.g. Waiting for the zip to arrive')}"></textarea></label>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save update</button></div>
    </form>`);
  const f = el.querySelector('#uf');
  f.stage.onchange = () => { f.note.placeholder = STAGE_MSG[f.stage.value] || ''; };
  f.onsubmit = async e => {
    e.preventDefault();
    const st = f.stage.value, note = f.note.value.trim();
    const u = { id: 'u' + Date.now().toString(36), at: Date.now(), stage: st !== o.status ? st : '', note };
    if (!u.stage && !note) return toast('Choose a new step or write a note');
    const next = { ...o, status: st, updates: [...(o.updates || []), u], trackToken: o.trackToken || newTrackToken() };
    busy(f.querySelector('.primary'), true);
    await api.updateOrder(o.customerId, o.id, { status: st, updates: next.updates, trackToken: next.trackToken });
    await syncTracking(next);
    await refresh(); close(); render(); toast('Update saved');
    const fresh = state.orders.find(x => x.customerId === o.customerId && x.id === o.id);
    if (fresh) orderSheet(fresh, false, u);
  };
}

function paymentSheet(o) {
  const t = orderTotals(o);
  const suggest = t.depositLeft > 0 ? t.depositLeft : Math.max(0, t.balance);
  const { el, close } = openSheet(`
    <p class="eyebrow">(Payment)</p>
    <h2>Record a payment</h2>
    <p class="muted small">${esc(o.title)} · total ${esc(money(t.total))} · paid ${esc(money(t.paid))} · owing ${esc(money(Math.max(0, t.balance)))}</p>
    <form id="pf2">
      <div class="two">
        <label>Amount (${esc(STUDIO.currency)})<input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${esc(suggest || '')}"></label>
        <label>Date<input name="date" type="date" required value="${today()}"></label>
      </div>
      <div class="types quick">
        ${t.depositLeft > 0 ? `<button type="button" class="btn small ghost" data-amt="${t.depositLeft}">Deposit ${esc(money(t.depositLeft))}</button>` : ''}
        ${t.balance > 0 ? `<button type="button" class="btn small ghost" data-amt="${t.balance}">Full balance ${esc(money(t.balance))}</button>` : ''}
      </div>
      <fieldset class="types">${PAY_METHODS.map((m, i) => `<label class="pill"><input type="radio" name="method" value="${esc(m)}" ${i === 0 ? 'checked' : ''}><span>${esc(m)}</span></label>`).join('')}</fieldset>
      <label>Note <small>(optional)</small><input name="note" placeholder="e.g. MoMo ref 12345"></label>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save payment</button></div>
    </form>`);
  const f = el.querySelector('#pf2');
  el.querySelectorAll('[data-amt]').forEach(b => b.onclick = () => { f.amount.value = b.dataset.amt; });
  f.onsubmit = async e => {
    e.preventDefault();
    const d = formData(f);
    const payments = [...(o.payments || []), { id: 'p' + Date.now().toString(36), amount: Number(d.amount), date: d.date, method: d.method, note: d.note.trim() }];
    const update = { payments };
    if (o.status === 'quote') {   // a payment means the client said yes
      update.status = 'accepted';
      update.trackToken = o.trackToken || newTrackToken();
      update.updates = [...(o.updates || []), { id: 'u' + Date.now().toString(36), at: Date.now(), stage: 'accepted', note: 'Deposit received, thank you! Your order is confirmed.' }];
    }
    busy(f.querySelector('.primary'), true);
    await api.updateOrder(o.customerId, o.id, update);
    if (update.trackToken) await syncTracking({ ...o, ...update });
    await refresh(); close(); render(); toast('Payment saved');
    const fresh = state.orders.find(x => x.customerId === o.customerId && x.id === o.id);
    if (fresh) orderSheet(fresh);
  };
}

// ───────── discounts ─────────
async function saveDiscounts(list) { await api.saveSettings({ discounts: list }); STUDIO.discounts = list; }
function discountsSheet() {
  const { el, close } = openSheet(`
    <p class="eyebrow">(Discounts)</p>
    <h2>Your discounts</h2>
    <p class="muted small">Ready-made discounts you can pick when writing a quote. Switch one off to stop offering it. You can still give a one-off discount on any quote.</p>
    <div class="svc-list">${discountsList().map(d => `
      <div class="svc-row">
        <span class="svc-ico">${ico('percent')}</span>
        <span class="svc-body"><b>${esc(d.name)}</b><small>${esc(d.type === 'percent' ? `${d.value}% off` : `${money(d.value)} off`)}</small></span>
        <button class="icon-btn" data-edit="${esc(d.id)}" aria-label="Edit ${esc(d.name)}">${ico('edit')}</button>
        <label class="switch" aria-label="${esc(d.name)} on or off"><input type="checkbox" data-toggle="${esc(d.id)}" ${d.on !== false ? 'checked' : ''}><span></span></label>
      </div>`).join('') || '<p class="muted small">No discounts yet.</p>'}</div>
    <button class="btn ghost block" id="add-d">${ico('plus')} New discount</button>
    <button class="btn primary block" data-close>Done</button>`);
  el.querySelectorAll('[data-toggle]').forEach(cb => cb.onchange = async () => {
    await saveDiscounts(discountsList().map(d => d.id === cb.dataset.toggle ? { ...d, on: cb.checked } : d));
    toast(cb.checked ? 'Discount on' : 'Discount off'); if (state.view === 'prices') viewPrices();
  });
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { close(); discountSheet(discountsList().find(d => d.id === b.dataset.edit)); });
  el.querySelector('#add-d').onclick = () => { close(); discountSheet(); };
}
function discountSheet(dc = null) {
  const { el, close } = openSheet(`
    <p class="eyebrow">(Discount)</p>
    <h2>${dc ? 'Edit discount' : 'New discount'}</h2>
    <form id="df">
      <label>Name <small>(the client sees this)</small><input name="name" required value="${esc(dc?.name)}" placeholder="e.g. Returning client, Family set"></label>
      <div class="two">
        <label>Amount<input name="value" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${esc(dc?.value)}"></label>
        <label>Type<select name="type"><option value="amount" ${dc?.type !== 'percent' ? 'selected' : ''}>${esc(STUDIO.currency)} off</option><option value="percent" ${dc?.type === 'percent' ? 'selected' : ''}>% off</option></select></label>
      </div>
      <label class="check"><input type="checkbox" name="on" ${dc?.on === false ? '' : 'checked'}> Offer this discount now</label>
      <p class="err" hidden></p>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save</button></div>
      ${dc ? '<button type="button" class="link danger center" id="del-d">Delete discount</button>' : ''}
    </form>`);
  const f = el.querySelector('#df');
  f.onsubmit = async e => {
    e.preventDefault();
    const d = formData(f);
    if (d.type === 'percent' && Number(d.value) > 100) return showErr(f, 'A percentage can be at most 100.');
    const data = { id: dc?.id || 'd' + Date.now().toString(36), name: d.name.trim(), type: d.type, value: Number(d.value), on: f.on.checked };
    await saveDiscounts(dc ? discountsList().map(x => x.id === dc.id ? data : x) : [...discountsList(), data]);
    close(); toast('Discount saved'); go('prices');
  };
  el.querySelector('#del-d')?.addEventListener('click', async () => {
    close();
    if (!(await confirmSheet(`Delete the “${dc.name}” discount? Quotes that already use it keep it.`))) return;
    await saveDiscounts(discountsList().filter(x => x.id !== dc.id)); toast('Discount deleted'); go('prices');
  });
}

// ───────── sheets: client ─────────
function customerSheet(c = null) {
  const { el, close } = openSheet(`
    <h2>${c ? 'Edit client' : 'New client'}</h2>
    <form id="cf">
      <label>Full name<input name="name" required value="${esc(c?.name)}" autocomplete="off"></label>
      <label>WhatsApp / phone<input name="phone" type="tel" inputmode="tel" value="${esc(c?.phone)}" placeholder="76 123 456"></label>
      ${canPickContacts ? `<button type="button" class="btn ghost small block pick-btn" id="pick">${ico('contact')} Pick from my contacts</button><div class="tel-choices" id="tels"></div>` : ''}
      <label>Email <small>(optional, for appointment reminders)</small><input name="email" type="email" value="${esc(c?.email)}"></label>
      <label>Notes <small>(style, preferences…)</small><textarea name="notes" rows="3">${esc(c?.notes)}</textarea></label>
      <p class="err" hidden></p>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save</button></div>
    </form>`);
  const f = el.querySelector('#cf');
  el.querySelector('#pick')?.addEventListener('click', async () => {
    try {
      const [p] = await navigator.contacts.select(['name', 'tel'], { multiple: false });
      if (!p) return;
      const name = (p.name || []).find(Boolean), tels = [...new Set((p.tel || []).map(t => t.trim()).filter(Boolean))];
      if (name && !f.name.value.trim()) f.name.value = name.trim();
      const box = el.querySelector('#tels');
      if (!tels.length) { box.innerHTML = ''; return toast('That contact has no phone number'); }
      f.phone.value = tels[0];
      box.innerHTML = tels.length > 1
        ? `<p class="muted small">This contact has ${tels.length} numbers. Which one is on WhatsApp?</p>` +
          tels.map((t, i) => `<label class="pill"><input type="radio" name="pickTel" value="${esc(t)}" ${i ? '' : 'checked'}><span>${esc(t)}</span></label>`).join('')
        : '';
      box.querySelectorAll('[name=pickTel]').forEach(r => r.onchange = () => { f.phone.value = r.value; });
    } catch { toast("Couldn't open your contacts"); }
  });
  f.onsubmit = async e => {
    e.preventDefault();
    const data = formData(f); delete data.pickTel; data.name = data.name.trim();
    const btn = f.querySelector('.primary'); busy(btn, true);
    try {
      let id = c?.id;
      if (c) await api.updateCustomer(c.id, data); else id = await api.createCustomer(data);
      await refresh(); close(); toast(c ? 'Saved' : 'Client added');
      go('customer', { customerId: id });
    } catch (err) { busy(btn, false); showErr(f, friendly(err)); }
  };
}

// ───────── sheets: measurements ─────────
function measureSheet(c, prev) {
  const unit = prev?.unit || 'cm';
  const { el, close } = openSheet(`
    <h2>New measurements</h2>
    <p class="muted small">For ${esc(c.name)}${prev ? ' · last values shown as hints' : ''}</p>
    <form id="mf">
      <div class="two">
        <label>Date<input name="date" type="date" value="${today()}" required></label>
        <label>Unit<select name="unit"><option ${unit === 'cm' ? 'selected' : ''}>cm</option><option ${unit === 'in' ? 'selected' : ''}>in</option></select></label>
      </div>
      <label>Garment<input name="garment" placeholder="e.g. Wedding dress, suit, school uniform" list="garments"></label>
      <datalist id="garments"><option>Dress</option><option>Two-piece suit</option><option>Trousers</option><option>Skirt</option><option>Shirt / blouse</option><option>School uniform</option><option>Traditional attire</option><option>Alterations</option></datalist>
      <div class="measure-grid">
        ${MEASURES.map(([k, l]) => `<label>${esc(l)}<input name="v_${k}" type="number" inputmode="decimal" step="0.5" min="0" placeholder="${esc(prev?.values?.[k] ?? '')}"></label>`).join('')}
      </div>
      <label>Notes<textarea name="notes" rows="2" placeholder="Posture, fit preferences, fabric…"></textarea></label>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save measurements</button></div>
    </form>`);
  const f = el.querySelector('#mf');
  f.onsubmit = async e => {
    e.preventDefault();
    const d = formData(f), values = {};
    for (const [k] of MEASURES) if (d['v_' + k] !== '') values[k] = Number(d['v_' + k]);
    if (!Object.keys(values).length) return toast('Add at least one measurement');
    busy(f.querySelector('.primary'), true);
    await api.addMeasurement(c.id, { date: d.date, unit: d.unit, garment: d.garment.trim(), notes: d.notes.trim(), values });
    close(); toast('Measurements saved'); viewCustomer();
  };
}

// ───────── sheets: appointment form ─────────
function apptFormSheet({ customerId = null, date = null, appt = null }) {
  if (!state.customers.length) { toast('Add a client first'); return customerSheet(); }
  const cid = appt?.customerId || customerId;
  const start = appt?.start || `${date || today()}T10:00`;
  const { el, close } = openSheet(`
    <h2>${appt ? 'Edit appointment' : 'New appointment'}</h2>
    <form id="af">
      <label>Client
        <select name="customerId" required ${appt ? 'disabled' : ''}>
          <option value="">Choose…</option>
          ${state.customers.map(c => `<option value="${esc(c.id)}" ${c.id === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
      </label>
      <fieldset class="types">
        ${Object.entries(APPT_TYPES).map(([k, t]) => `<label class="pill"><input type="radio" name="type" value="${k}" ${(appt?.type || 'fitting') === k ? 'checked' : ''}><span>${ico(t.ico)} ${t.label}</span></label>`).join('')}
      </fieldset>
      <div class="two">
        <label>Date<input name="date" type="date" value="${start.slice(0, 10)}" required></label>
        <label>Time<input name="time" type="time" value="${start.slice(11, 16)}" step="900" required></label>
      </div>
      <label class="needed">Needed by <small>(pickup date, optional)</small><input name="neededBy" type="date" value="${esc(appt?.neededBy || '')}"></label>
      <div class="rush-warn" hidden></div>
      <label>Garment<input name="garment" value="${esc(appt?.garment)}" placeholder="What is it for?"></label>
      <label>Notes<textarea name="notes" rows="2">${esc(appt?.notes)}</textarea></label>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">${appt ? 'Save' : 'Book it'}</button></div>
    </form>`);
  const f = el.querySelector('#af');
  const checkRush = () => {
    const type = f.type.value, cidNow = appt ? appt.customerId : f.customerId.value;
    el.querySelector('.needed').hidden = type === 'pickup';
    const info = rushInfo({ id: appt?.id, type, start: `${f.date.value}T${f.time.value}`, neededBy: type === 'pickup' ? '' : f.neededBy.value },
                          state.appts.filter(a => a.customerId === cidNow));
    const w = el.querySelector('.rush-warn'); w.hidden = !info;
    if (info) w.innerHTML = `${ico('alert')}<span><b>Rush job.</b> Only ${info.days} day${info.days === 1 ? '' : 's'} ${type === 'pickup' ? 'since the consultation' : 'until it is needed'} (under ${info.limit}), so ${esc(rushFeeText())} applies.</span>`;
    return info;
  };
  f.addEventListener('input', checkRush); f.addEventListener('change', checkRush); checkRush();
  f.onsubmit = async e => {
    e.preventDefault();
    const d = formData(f);
    const theCid = appt ? appt.customerId : d.customerId;
    const c = state.byId[theCid];
    if (!c) return toast('Choose a client');
    const data = { type: d.type, start: `${d.date}T${d.time}`, garment: d.garment.trim(), notes: d.notes.trim(),
                   neededBy: d.type === 'pickup' ? '' : (d.neededBy || ''), rush: !!checkRush(),
                   customerName: c.name, customerPhone: c.phone || '' };
    busy(f.querySelector('.primary'), true);
    if (appt) await api.updateAppointment(theCid, appt.id, data);
    else await api.addAppointment(theCid, { ...data, status: 'confirmed', requestedBy: 'studio' });
    await refresh(); close();
    toast(appt ? 'Appointment updated' : 'Booked');
    const saved = state.appts.find(a => a.customerId === theCid && a.start === data.start && a.type === data.type);
    render();
    if (!appt && saved && c.phone) apptSheet(saved, true);
  };
}

// ───────── sheets: appointment detail ─────────
function apptSheet(a, justBooked = false) {
  const c = custOf(a), t = typeOf(a);
  const { el, close } = openSheet(`
    ${justBooked ? `<p class="banner">Booked! Let ${esc(firstName(c.name))} know.</p>` : ''}
    <p class="eyebrow">(${esc(t.label)})</p>
    <h2>${esc(c.name)}</h2>
    <p class="muted">${esc(fmtLongDate(a.start))} · ${esc(fmtTime(a.start))} <span class="chip ${esc(a.status)}">${esc(STATUS[a.status])}</span></p>
    ${a.garment ? `<p><b>Garment:</b> ${esc(a.garment)}</p>` : ''}
    ${a.neededBy ? `<p><b>Needed by:</b> ${esc(fmtLongDate(a.neededBy))}</p>` : ''}
    ${isRush(a) ? `<p class="rush-warn">${ico('alert')}<span><b>Rush job.</b> ${esc(rushFeeText())} applies. It's added to the WhatsApp message.</span></p>` : ''}
    ${a.type === 'shopping' ? `<p class="muted small">The client pays for fabric at the shop, so it doesn't come out of your pocket.</p>` : ''}
    ${a.notes ? `<p class="note">${esc(a.notes)}</p>` : ''}
    ${a.requestedBy === 'customer' ? `<p class="muted small">Requested by the client through the portal.</p>` : ''}
    ${c.phone ? `<a class="btn wa block" target="_blank" rel="noopener" href="${waLink(c.phone, msgFor(a, c))}">${waIcon} ${a.status === 'requested' ? 'Confirm on WhatsApp' : a.type === 'pickup' ? 'Send “ready for pickup”' : 'Send reminder'}</a>` : ''}
    <div class="status-row">
      ${a.status === 'requested' ? `<button class="btn primary" data-s="confirmed">Accept</button><button class="btn ghost" data-s="cancelled">Decline</button>` : ''}
      ${a.status === 'confirmed' ? `<button class="btn primary" data-s="done">Mark done</button><button class="btn ghost" data-s="cancelled">Cancel</button>` : ''}
      ${a.status === 'done' || a.status === 'cancelled' ? `<button class="btn ghost" data-s="confirmed">Re-open</button>` : ''}
    </div>
    <div class="row-btns">
      <button class="btn ghost" id="a-edit">Edit</button>
      <button class="btn ghost" id="a-cust">Client</button>
      <button class="btn ghost danger" id="a-del">Delete</button>
    </div>`);
  el.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => {
    await api.updateAppointment(a.customerId, a.id, { status: b.dataset.s });
    await refresh(); close(); render(); toast(`Marked ${STATUS[b.dataset.s].toLowerCase()}`);
  });
  el.querySelector('#a-edit').onclick = () => { close(); apptFormSheet({ appt: a }); };
  el.querySelector('#a-cust').onclick = () => { close(); go('customer', { customerId: a.customerId }); };
  el.querySelector('#a-del').onclick = async () => {
    close();
    if (!(await confirmSheet('Delete this appointment?'))) return;
    await api.deleteAppointment(a.customerId, a.id); await refresh(); render(); toast('Deleted');
  };
}

// ───────── misc ─────────
function showErr(form, msg) { const p = form.querySelector('.err'); p.textContent = msg; p.hidden = false; }
function friendly(err) {
  const code = err?.code || '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'That email or password is not right.';
  if (code.includes('too-many-requests')) return 'Too many tries. Please wait a minute.';
  if (code.includes('network')) return 'No internet connection.';
  return err?.message || 'Something went wrong.';
}
