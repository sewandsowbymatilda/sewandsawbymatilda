// Customer portal — each customer sees only their own details.
import { api, DEMO_MODE } from './data.js';
import { STUDIO } from './config.js';
import {
  $, esc, toast, openSheet, confirmSheet, busy, formData, today, fmtDate, fmtLongDate, fmtTime,
  relDay, APPT_TYPES, STATUS, measureLabel, waLink, firstName, waIcon, ymd, priceListHtml, ico, rushInfo, rushFeeText,
  ORDER_STATUS, orderTotals, orderBreakdownHtml, money, trackerHtml, timelineHtml, STAGE_MSG, STAGES, stageIndex, progressPct, trackUrl
} from './ui.js';
import { TERMS_VERSION, termsHtml } from './terms.js';

const app = $('#app');
let user = null, me = null, myAppts = [];
const agreed = () => me && me.termsVersion === TERMS_VERSION;

api.onAuth(async u => {
  user = u;
  if (!u) return renderAuth('signin');
  me = await api.findMyCustomer(u.uid);
  !me ? renderClaim() : agreed() ? renderHome() : renderTerms();
});

const studioWa = (text = `Hello Matilda 🌿 `) => waLink(STUDIO.whatsapp, text);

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

// ───────── sign in / sign up ─────────
function renderAuth(mode) {
  const up = mode === 'signup';
  app.innerHTML = authShell(`
    <form class="card auth-card" id="f">
      <div class="seg">
        <button type="button" class="${up ? '' : 'on'}" data-mode="signin">Sign in</button>
        <button type="button" class="${up ? 'on' : ''}" data-mode="signup">Create account</button>
      </div>
      <label>Email<input name="email" type="email" autocomplete="username" required></label>
      <label>Password<input name="pw" type="password" ${up ? 'minlength="6"' : ''} autocomplete="${up ? 'new-password' : 'current-password'}" required></label>
      ${up ? `<p class="muted small">Next, you'll enter the personal code Matilda sent you and read her <a href="terms.html" target="_blank" rel="noopener">terms</a>.</p>` : ''}
      <p class="err" hidden></p>
      <button class="btn primary block">${up ? 'Create account' : 'Sign in'} ${ico('arrow')}</button>
      ${!up && !DEMO_MODE ? `<button type="button" class="link" id="forgot">Forgot password?</button>` : ''}
      ${DEMO_MODE ? `<p class="hint">Demo: sign in as <b>thandi@demo</b> (any password), or create an account and use code <b>NMSE-7H3R</b>.</p>` : ''}
    </form>
    <a class="btn wa block soft" href="${studioWa()}" target="_blank" rel="noopener">${waIcon} Message Matilda on WhatsApp</a>
    <a class="link center" href="index.html">← Back to home</a>`);
  app.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => renderAuth(b.dataset.mode));
  const f = $('#f');
  f.onsubmit = async e => {
    e.preventDefault();
    const { email, pw } = formData(f), btn = f.querySelector('.primary');
    busy(btn, true, up ? 'Creating…' : 'Signing in…');
    try { up ? await api.signUp(email, pw) : await api.signIn(email, pw); }
    catch (err) { busy(btn, false); showErr(f, friendly(err)); }
  };
  $('#forgot')?.addEventListener('click', async () => {
    if (!f.email.value) return showErr(f, 'Type your email above first.');
    try { await api.resetPassword(f.email.value.trim()); toast('Password reset email sent'); }
    catch (err) { showErr(f, friendly(err)); }
  });
}

// ───────── link account with customer code ─────────
function renderClaim() {
  app.innerHTML = authShell(`
    <div class="card auth-card">
      <p class="eyebrow">(Welcome)</p>
      <h2>Enter your code</h2>
      <p>Type the personal code Matilda sent you on WhatsApp to see your measurements and appointments.</p>
      <form id="cf">
        <label>Your code<input name="code" placeholder="ABCD-1234" autocapitalize="characters" autocomplete="off" required class="code-input"></label>
        <p class="err" hidden></p>
        <button class="btn primary block">Continue ${ico('arrow')}</button>
      </form>
      <p class="muted small">No code yet? Ask Matilda and she'll send it.</p>
      <a class="btn wa block soft" href="${studioWa('Hello Matilda 🌿 Could you please send me my Sew & Sow customer code?')}" target="_blank" rel="noopener">${waIcon} Ask for my code</a>
      <button class="link" id="out">Sign out</button>
    </div>`);
  const f = $('#cf');
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = f.querySelector('.primary'); busy(btn, true, 'Checking…');
    try {
      await api.claimCustomer(f.code.value, user.uid, user.email || '');
      me = await api.findMyCustomer(user.uid);
      toast(`Welcome, ${firstName(me.name)}!`);
      agreed() ? renderHome() : renderTerms();
    } catch (err) { busy(btn, false); showErr(f, err.message); }
  };
  $('#out').onclick = () => api.signOut();
}

// ───────── terms: must be accepted before using the portal ─────────
function renderTerms() {
  app.innerHTML = authShell(`
    <div class="card auth-card">
      <p class="eyebrow">(Before we start)</p>
      <h2>${me.termsVersion ? 'Our terms have changed' : 'Our terms'}</h2>
      <p class="muted small">Please read these and accept them to continue.</p>
      <div class="terms-box">${termsHtml()}</div>
      <form id="tf">
        <label class="check"><input type="checkbox" name="ok" required> I have read and accept the terms</label>
        <p class="err" hidden></p>
        <button class="btn primary block">Accept and continue ${ico('arrow')}</button>
      </form>
      <a class="link small" href="terms.html" target="_blank" rel="noopener">Open the terms on their own page</a>
      <button class="link" id="out">Sign out</button>
    </div>`);
  const f = $('#tf');
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = f.querySelector('.primary'); busy(btn, true, 'Saving…');
    try {
      await api.acceptTerms(me.id, TERMS_VERSION, 'portal');
      me = await api.findMyCustomer(user.uid); toast('Thank you!'); renderHome();
    } catch (err) { busy(btn, false); showErr(f, err.message || 'Could not save'); }
  };
  $('#out').onclick = () => api.signOut();
}

// ───────── home ─────────
async function renderHome() {
  app.innerHTML = `<main class="view"><p class="empty">Loading…</p></main>`;
  const [appts, measures, catalog, orders] = await Promise.all([api.listAppointments(me.id), api.listMeasurements(me.id), api.listCatalog(), api.listOrders(me.id)]);
  const myOrders = orders.filter(o => o.status !== 'cancelled').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const owing = myOrders.filter(o => o.status !== 'quote').reduce((s, o) => s + Math.max(0, orderTotals(o).balance), 0);
  myAppts = appts;
  const t = today();
  const upcoming = appts.filter(a => a.start.slice(0, 10) >= t && a.status !== 'cancelled' && a.status !== 'done')
                        .sort((a, b) => a.start.localeCompare(b.start));
  const latest = measures[0];
  const next = upcoming.find(a => a.status === 'confirmed');
  const rest = upcoming.filter(a => a !== next);
  const h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';

  app.innerHTML = `
    <header class="apphead">
      <div class="brand-tile">
        <img src="assets/logo.svg" alt="">
        <div><p class="eyebrow-caps">My fittings</p><p class="brand-name">${esc(STUDIO.name)}</p></div>
      </div>
      <button class="status-chip" id="out">${ico('logout')} Sign out</button>
    </header>
    ${DEMO_MODE ? `<div class="demo-bar">Demo mode: sample data only</div>` : ''}
    <main class="view portal">
      <section class="hello">
        <h1>${greet}, ${esc(firstName(me.name))}</h1>
        <p class="muted">${esc(STUDIO.tagline)}</p>
      </section>

      ${next ? `
      <article class="hero-card">
        <div>
          <p class="eyebrow-caps">Your next visit · ${esc(relDay(next.start))}</p>
          <h2>${esc(APPT_TYPES[next.type]?.label || 'Appointment')}</h2>
          <p class="hero-time">${esc(fmtTime(next.start))}</p>
          <p>${esc(fmtLongDate(next.start))}${next.garment ? ` · ${esc(next.garment)}` : ''}</p>
        </div>
        <div class="round-btns"><a class="round" href="${studioWa(`Hello Matilda 🌿 It's ${firstName(me.name)}, about my ${(APPT_TYPES[next.type]?.label || 'appointment').toLowerCase()} on ${fmtLongDate(next.start)}. `)}" target="_blank" rel="noopener" aria-label="Message Matilda">${ico('message')}</a></div>
      </article>` : `
      <article class="hero-card quiet"><div><p class="eyebrow-caps">Appointments</p><h2>Nothing booked yet</h2><p>Request a fitting below and Matilda will confirm.</p></div></article>`}

      ${rest.length ? `
      <section>
        <div class="sec-row"><h2 class="sec">Also coming up</h2></div>
        <div class="list">
          ${rest.map(a => {
            const ty = APPT_TYPES[a.type] || APPT_TYPES.fitting;
            return `<div class="appt-card static ${esc(a.status)}">
              <div class="ac-time"><small>${esc(relDay(a.start))}</small>${esc(fmtTime(a.start))}</div>
              <span class="ac-bar t-${esc(a.type)}"></span>
              <div class="ac-main"><b>${esc(ty.label)}</b>${a.garment ? `<span class="muted">${esc(a.garment)}</span>` : ''}
                <span class="chips"><span class="chip ${esc(a.status)}">${esc(STATUS[a.status])}</span>
                  ${a.rush || (a.type === 'pickup' && rushInfo(a, appts)) ? `<span class="chip rush">${ico('alert')} Rush</span>` : ''}</span>
                ${a.status === 'requested' ? `<span class="muted small">Waiting for Matilda to confirm · <button class="link small" data-cancel="${esc(a.id)}">Cancel request</button></span>` : ''}</div>
            </div>`;
          }).join('')}
        </div>
      </section>` : ''}
      <button class="btn primary block" id="req">${ico('calendar')} Request an appointment</button>

      <section>
        <p class="eyebrow">(Orders)</p>
        <div class="sec-row"><h2 class="sec">Your orders</h2>${owing > 0 ? `<span class="owing">${esc(money(owing))} owing</span>` : ''}</div>
        ${myOrders.length ? myOrders.map((o, i) => {
          const t = orderTotals(o);
          return `<details class="order-acc" ${i === 0 ? 'open' : ''}>
            <summary>
              <span class="oc-main"><b>${esc(o.title || 'Order')}</b>
                <span class="chips"><span class="chip ost-${esc(o.status)}">${esc(ORDER_STATUS[o.status]?.label || o.status)}</span><span class="chip pay-${t.payKey}">${esc(t.payState)}</span></span>
                ${stageIndex(o.status) >= 0 ? `<span class="mini-track" aria-label="Step ${stageIndex(o.status) + 1} of ${STAGES.length}"><i style="width:${progressPct(o.status)}%"></i></span>` : ''}</span>
              <span class="oc-money"><b>${esc(money(t.total))}</b>${t.balance > 0 && o.status !== 'quote' ? `<small>${esc(money(t.balance))} owing</small>` : ''}</span>
            </summary>
            <div class="order-body">
              ${(() => { const last = (o.updates || []).slice().sort((a, b) => b.at - a.at)[0];
                 return last && o.status !== 'quote' ? `<div class="latest-upd"><small>Latest update</small><b>${esc(ORDER_STATUS[last.stage || o.status]?.label || '')}</b><span>${esc(last.note || STAGE_MSG[last.stage] || '')}</span></div>` : ''; })()}
              <p class="label-like">Progress</p>
              ${trackerHtml(o)}
              ${(o.updates || []).length > 1 ? `<details class="history"><summary>All updates (${o.updates.length})</summary>${timelineHtml(o.updates)}</details>` : ''}
              <p class="label-like">Payments</p>
              ${orderBreakdownHtml(o)}
              ${o.status === 'quote' ? `<p class="note">This is a quote. To go ahead, pay the deposit of <b>${esc(money(t.depositDue))}</b> (${t.depositPct}%) and Matilda will start.</p>`
                : t.depositLeft > 0 ? `<p class="note">Deposit still due: <b>${esc(money(t.depositLeft))}</b>. Matilda buys or cuts fabric once it's paid.</p>` : ''}
              ${o.dueDate ? `<p class="muted small">Needed by ${esc(fmtLongDate(o.dueDate))}</p>` : ''}
              ${o.notes ? `<p class="note">${esc(o.notes)}</p>` : ''}
              <a class="btn wa soft block" target="_blank" rel="noopener" href="${studioWa(`Hello Matilda 🌿 It's ${firstName(me.name)}, about my ${o.title || 'order'}. `)}">${waIcon} Ask about this</a>
            </div>
          </details>`;
        }).join('') : '<p class="empty">No quotes yet. Matilda will add them here after your consultation.</p>'}
      </section>

      <section>
        <p class="eyebrow">(Measurements)</p>
        <h2 class="sec">Your measurements</h2>
        ${latest ? `
        <article class="card measure latest">
          <header><b>${esc(latest.garment || 'Measurements')}</b><small>Taken ${esc(fmtDate(latest.date))}</small></header>
          <dl>${Object.entries(latest.values || {}).map(([k, v]) => `<div><dt>${esc(measureLabel(k))}</dt><dd>${esc(v)}<small>${esc(latest.unit || 'cm')}</small></dd></div>`).join('')}</dl>
        </article>
        <p class="muted small">Only Matilda can update measurements, so they're always taken properly.</p>`
        : `<p class="empty">Matilda hasn't added your measurements yet.</p>`}
      </section>

      <section>
        <p class="eyebrow">(Pricing)</p>
        <h2 class="sec">Prices</h2>
        ${priceListHtml(catalog, { from: firstName(me.name) })}
      </section>

      <a class="btn wa block" href="${studioWa(`Hello Matilda 🌿 It's ${firstName(me.name)}. `)}" target="_blank" rel="noopener">${waIcon} Message Matilda</a>
      <a class="link center" href="terms.html" target="_blank" rel="noopener">${ico('file')} Terms you agreed to</a>
    </main>`;

  $('#out').onclick = () => api.signOut();
  $('#req').onclick = requestSheet;
  app.querySelectorAll('[data-cancel]').forEach(b => b.onclick = async () => {
    if (!(await confirmSheet('Cancel this appointment request?', 'Cancel request'))) return;
    await api.updateAppointment(me.id, b.dataset.cancel, { status: 'cancelled' });
    toast('Request cancelled'); renderHome();
  });
}

function requestSheet() {
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const { el, close } = openSheet(`
    <p class="eyebrow">(Request)</p>
    <h2>Book a visit</h2>
    <p class="muted small">Pick a time that suits you. Matilda will confirm on WhatsApp.</p>
    <form id="rf">
      <fieldset class="types">
        ${Object.entries(APPT_TYPES).map(([k, t], i) => `<label class="pill"><input type="radio" name="type" value="${k}" ${i === 0 ? 'checked' : ''}><span>${ico(t.ico)} ${t.label}</span></label>`).join('')}
      </fieldset>
      <div class="two">
        <label>Preferred date<input name="date" type="date" min="${today()}" value="${ymd(tomorrow)}" required></label>
        <label>Time<input name="time" type="time" value="10:00" step="900" required></label>
      </div>
      <label class="needed">When do you need it by? <small>(optional)</small><input name="neededBy" type="date" min="${today()}"></label>
      <div class="rush-warn" hidden></div>
      <label>What is it for?<input name="garment" placeholder="e.g. My wedding guest dress"></label>
      <label>Anything Matilda should know?<textarea name="notes" rows="2"></textarea></label>
      <div class="row-btns"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Send request</button></div>
    </form>`);
  const f = el.querySelector('#rf');
  const checkRush = () => {
    const type = f.type.value;
    el.querySelector('.needed').hidden = type === 'pickup';
    const info = rushInfo({ type, start: `${f.date.value}T${f.time.value}`, neededBy: type === 'pickup' ? '' : f.neededBy.value }, myAppts);
    const w = el.querySelector('.rush-warn'); w.hidden = !info;
    if (info) w.innerHTML = `${ico('alert')}<span><b>This would be a rush job.</b> Work needed in less than ${info.limit} days costs ${esc(rushFeeText())} extra. Choose a later date to avoid it.</span>`;
    return info;
  };
  f.addEventListener('input', checkRush); f.addEventListener('change', checkRush); checkRush();
  f.onsubmit = async e => {
    e.preventDefault();
    const d = formData(f);
    busy(f.querySelector('.primary'), true, 'Sending…');
    const appt = { type: d.type, start: `${d.date}T${d.time}`, garment: d.garment.trim(), notes: d.notes.trim(),
                   neededBy: d.type === 'pickup' ? '' : (d.neededBy || ''), rush: !!checkRush(),
                   status: 'requested', requestedBy: 'customer', customerName: me.name, customerPhone: me.phone || '' };
    try {
      await api.addAppointment(me.id, appt);
      close();
      const ty = APPT_TYPES[d.type].label.toLowerCase();
      const msg = `Hello Matilda 🌿 It's ${firstName(me.name)}. I've just requested a ${ty} for ${fmtLongDate(appt.start)} at ${fmtTime(appt.start)}${appt.garment ? ` (${appt.garment})` : ''}.`;
      const s = openSheet(`
        <h2>Request sent</h2>
        <p>Matilda will confirm your ${esc(ty)}. Want to give her a quick heads-up?</p>
        <a class="btn wa block" href="${waLink(STUDIO.whatsapp, msg)}" target="_blank" rel="noopener">${waIcon} Tell Matilda on WhatsApp</a>
        <button class="btn ghost block" data-close>Done</button>`);
      s.el.querySelector('.wa').addEventListener('click', () => setTimeout(s.close, 300));
      renderHome();
    } catch (err) { busy(f.querySelector('.primary'), false); toast(err.message || 'Could not send'); }
  };
}

function showErr(form, msg) { const p = form.querySelector('.err'); p.textContent = msg; p.hidden = false; }
function friendly(err) {
  const code = err?.code || '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'That email or password is not right.';
  if (code.includes('email-already-in-use')) return 'That email already has an account. Try signing in.';
  if (code.includes('weak-password')) return 'Please use at least 6 characters.';
  if (code.includes('too-many-requests')) return 'Too many tries. Please wait a minute.';
  return err?.message || 'Something went wrong.';
}
