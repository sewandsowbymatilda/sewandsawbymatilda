// Demo data store — same API as store-firebase.js, kept in this browser only.
// Studio login: any email starting with "matilda" (e.g. matilda@demo) + any password.
// Customer login: thandi@demo (already linked) or sign up and use code NMSE-7H3R.
import { newCode, normCode, ymd } from './ui.js';
import { TERMS_VERSION } from './terms.js';

const KEY = 'sewsow-demo-v4';
const scope = location.pathname.includes('portal') ? 'portal' : 'studio';
const SESSION = `${KEY}-session-${scope}`;
let db = null;
let session = null;
const listeners = [];

const clone = o => JSON.parse(JSON.stringify(o));
const tick = v => new Promise(r => setTimeout(() => r(clone(v)), 60));
const uid = () => 'd' + Math.random().toString(36).slice(2, 10);

function day(offset, time) {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return `${ymd(d)}T${time}`;
}

function seed() {
  const c = (id, name, phone, email, notes, u = null) =>
    ({ id, name, phone, email, notes, uid: u, createdAt: Date.now() });
  const customers = [
    c('TDKM4Q2X', 'Thandi Dlamini', '76123456', 'thandi@demo', 'Prefers a looser fit at the waist. Loves bold prints.', 'demo-thandi'),
    c('NMSE7H3R', 'Nomsa Simelane', '78234567', '', 'Church choir uniforms — group of 12 in January.'),
    c('SPHM8V5W', 'Sipho Mamba', '79345678', '', 'Suits. Likes a slim leg.'),
    c('NXMA6G2Z', 'Lindiwe Nxumalo', '76456789', '', 'Bridesmaid dress for her sister\'s wedding.'),
    c('GGMK3T7Y', 'Gugu Khumalo', '78567890', '', '')
  ];
  Object.assign(customers[0], { termsVersion: TERMS_VERSION, termsAcceptedAt: Date.now(), termsAcceptedVia: 'portal' });
  Object.assign(customers[2], { termsVersion: TERMS_VERSION, termsAcceptedAt: Date.now(), termsAcceptedVia: 'whatsapp' });
  const m = (date, garment, values, notes = '') => ({ id: uid(), date, garment, unit: 'cm', values, notes, createdAt: Date.now() });
  const measurements = {
    TDKM4Q2X: [
      m(day(-3, '').slice(0, 10), 'Wedding guest dress', { bust: 96, underbust: 82, waist: 78, hips: 104, shoulder: 39, sleeve: 58, napeToWaist: 41, dressLength: 112 }, 'Wants a sweetheart neckline.'),
      m(day(-120, '').slice(0, 10), 'Two-piece (top & skirt)', { bust: 95, waist: 76, hips: 103, skirtLength: 70 })
    ],
    SPHM8V5W: [m(day(-14, '').slice(0, 10), 'Two-piece suit', { bust: 102, waist: 86, hips: 98, shoulder: 46, sleeve: 63, neck: 40, trouserLength: 104, inseam: 80, thigh: 58 })],
    NMSE7H3R: [m(day(-30, '').slice(0, 10), 'Choir robe', { bust: 104, waist: 90, hips: 112, shoulder: 41, dressLength: 130 })],
    GGMK3T7Y: [m(day(-40, '').slice(0, 10), 'Traditional skirt (sidvwashi)', { waist: 80, hips: 106, skirtLength: 95 })]
  };
  const a = (type, start, status, garment, notes = '', requestedBy = 'studio') =>
    ({ id: uid(), type, start, status, garment, notes, requestedBy, createdAt: Date.now() });
  const appointments = {
    TDKM4Q2X: [a('fitting', day(0, '10:00'), 'confirmed', 'Wedding guest dress', 'First fitting'),
               a('pickup', day(6, '15:00'), 'confirmed', 'Wedding guest dress')],
    SPHM8V5W: [a('pickup', day(0, '14:30'), 'confirmed', 'Suit trousers')],
    NXMA6G2Z: [Object.assign(a('consultation', day(1, '09:00'), 'confirmed', 'Bridesmaid dress', 'Wedding is soon!'), { neededBy: day(9, '').slice(0, 10), rush: true })],
    NMSE7H3R: [a('fitting', day(3, '11:00'), 'requested', 'Choir robe', 'Can I bring two other choir members?', 'customer'),
               a('shopping', day(2, '10:00'), 'confirmed', 'Choir robes (12)', 'Meet at the fabric shop in town.')],
    GGMK3T7Y: [a('fitting', day(-2, '13:00'), 'done', 'Traditional skirt (sidvwashi)')]
  };
  const users = { 'thandi@demo': { uid: 'demo-thandi', email: 'thandi@demo' } };
  const o = (title, status, items, extra = {}) => ({ id: uid(), title, status, items, depositPct: 50, payments: [], createdAt: Date.now(), ...extra });
  const upd = (offset, stage, note) => { const t = new Date(); t.setDate(t.getDate() + offset); t.setHours(16, 30, 0, 0);
    return { id: uid(), at: t.getTime(), stage, note }; };
  const pay = (amount, offset, method) => ({ id: uid(), amount, date: day(offset, '').slice(0, 10), method });
  const orders = {
    TDKM4Q2X: [o('Wedding guest dress', 'sewing', [{ name: 'Wedding guest / evening dress', qty: 1, price: 1100 }, { name: 'Lining', qty: 1, price: 150 }],
      { discount: { name: 'Returning client', type: 'amount', value: 100 }, payments: [pay(575, -3, 'MoMo')], dueDate: day(6, '').slice(0, 10),
        trackToken: 'demothandi7k2m', updates: [upd(-5, 'accepted', 'Deposit received, thank you! Your dress is in the queue.'),
          upd(-3, 'fabric', 'We chose the emerald satin together at the shop 🌿'), upd(-2, 'cutting', ''),
          upd(-1, 'sewing', 'The bodice is done. Starting on the skirt next.')] })],
    SPHM8V5W: [o('Suit trousers', 'ready', [{ name: 'Trousers', qty: 1, price: 350 }], { payments: [pay(175, -14, 'Cash'), pay(175, -1, 'Cash')],
      trackToken: 'demosipho4q9w', updates: [upd(-14, 'accepted', ''), upd(-9, 'cutting', ''), upd(-6, 'sewing', ''), upd(-1, 'ready', 'All pressed and ready for you to collect.')] })],
    NMSE7H3R: [o('Choir robes (12)', 'quote', [{ name: 'Choir robe', qty: 12, price: 450 }], { discount: { name: 'Group of 5 or more', type: 'percent', value: 10 } })],
    NXMA6G2Z: [o('Bridesmaid dress', 'accepted', [{ name: 'Bridesmaid dress', qty: 1, price: 750 }], { rushFee: 200, payments: [pay(300, 0, 'Bank transfer')] })]
  };
  return { customers, measurements, appointments, users, catalog: seedCatalog(), orders };
}

function seedCatalog() {
  const i = (category, name, price, priceType = 'fixed', unit = '', description = '', visible = true) =>
    ({ id: uid(), category, name, price, priceType, unit, description, visible, createdAt: Date.now() });
  return [
    i('Dresses', 'Day dress', 450, 'from', '', 'Simple everyday or office dress, lined or unlined.'),
    i('Dresses', 'Wedding guest / evening dress', 900, 'from', '', 'Fitted dress with lining. Price depends on design and detail.'),
    i('Dresses', 'Bridesmaid dress', 750, 'from', 'each', 'Discount for 4 or more.'),
    i('Dresses', 'Wedding dress', '', 'quote', '', 'Book a consultation to talk about your dream dress.'),
    i('Suits & trousers', 'Two-piece suit', 1800, 'from'),
    i('Suits & trousers', 'Trousers', 350),
    i('Suits & trousers', 'Shirt', 300),
    i('Traditional attire', 'Sidvwashi skirt', 400),
    i('Traditional attire', 'Matching family set', 600, 'from', 'per person'),
    i('School uniforms', 'Tunic or skirt', 250),
    i('Alterations', 'Hemming (trousers or skirt)', 60),
    i('Alterations', 'Take in / let out', 100, 'from'),
    i('Alterations', 'Zip replacement', 80),
    i('Alterations', 'Shorten sleeves', 90),
    i('Alterations', 'Rush job (within 48 hours)', 150, 'fixed', 'extra', '', false)
  ];
}

function load() {
  if (db) return db;
  try { const raw = localStorage.getItem(KEY); if (raw) db = JSON.parse(raw); } catch {}
  if (!db) { db = seed(); save(); }
  if (!db.catalog) { db.catalog = seedCatalog(); save(); }
  try { const s = localStorage.getItem(SESSION); if (s) session = JSON.parse(s); } catch {}
  return db;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {}
}
function setSession(u) {
  session = u;
  try { u ? localStorage.setItem(SESSION, JSON.stringify(u)) : localStorage.removeItem(SESSION); } catch {}
  listeners.forEach(cb => cb(session));
}
function customer(id) {
  const c = load().customers.find(x => x.id === id);
  if (!c) throw new Error('Customer not found');
  return c;
}

export const api = {
  demo: true,

  onAuth(cb) { load(); listeners.push(cb); setTimeout(() => cb(session), 0); },
  async signIn(email, pw) {
    if (!email || !pw) throw new Error('Please enter your email and password.');
    const key = email.trim().toLowerCase();
    const d = load();
    d.users[key] ||= { uid: 'demo-' + uid(), email: key };
    save(); setSession(d.users[key]); return session;
  },
  async signUp(email, pw) { return this.signIn(email, pw); },
  async resetPassword() { },
  async signOut() { setSession(null); },
  async isAdmin(user) { return !!user && user.email.toLowerCase().startsWith('matilda'); },

  listCustomers: () => tick(load().customers),
  getCustomer: id => tick(load().customers.find(c => c.id === id) || null),
  async createCustomer(data) {
    const id = newCode();
    load().customers.push({ ...data, id, uid: null, createdAt: Date.now() });
    save(); return id;
  },
  async updateCustomer(id, data) { Object.assign(customer(id), data); save(); },
  async deleteCustomer(id) {
    const d = load();
    d.customers = d.customers.filter(c => c.id !== id);
    delete d.measurements[id]; delete d.appointments[id]; if (d.orders) delete d.orders[id]; save();
  },
  async unlinkCustomer(id) { customer(id).uid = null; save(); },

  listMeasurements: cid => tick((load().measurements[cid] || [])
    .slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt)),
  async addMeasurement(cid, data) {
    const d = load(); const id = uid();
    (d.measurements[cid] ||= []).push({ ...data, id, createdAt: Date.now() }); save(); return id;
  },
  async deleteMeasurement(cid, mid) {
    const d = load(); d.measurements[cid] = (d.measurements[cid] || []).filter(m => m.id !== mid); save();
  },

  listAllAppointments() {
    const d = load(); const out = [];
    for (const [cid, list] of Object.entries(d.appointments)) {
      const c = d.customers.find(x => x.id === cid);
      for (const a of list) out.push({ ...a, customerId: cid, customerName: a.customerName || c?.name, customerPhone: a.customerPhone || c?.phone });
    }
    return tick(out);
  },
  listAppointments: cid => tick((load().appointments[cid] || []).map(a => ({ ...a, customerId: cid }))),
  async addAppointment(cid, data) {
    const d = load(); const id = uid();
    (d.appointments[cid] ||= []).push({ ...data, id, createdAt: Date.now() }); save(); return id;
  },
  async updateAppointment(cid, aid, data) {
    const a = (load().appointments[cid] || []).find(x => x.id === aid);
    if (a) Object.assign(a, data); save();
  },
  async deleteAppointment(cid, aid) {
    const d = load(); d.appointments[cid] = (d.appointments[cid] || []).filter(a => a.id !== aid); save();
  },

  getSettings: () => tick(load().settings || null),
  async saveSettings(data) { const d = load(); d.settings = { ...(d.settings || {}), ...data }; save(); },

  listAllOrders() {
    const d = load(); const out = [];
    for (const [cid, list] of Object.entries(d.orders || {})) for (const o of list) out.push({ ...o, customerId: cid });
    return tick(out);
  },
  listOrders: cid => tick(((load().orders || {})[cid] || []).map(o => ({ ...o, customerId: cid }))),
  async addOrder(cid, data) {
    const d = load(); const id = uid(); d.orders ||= {};
    (d.orders[cid] ||= []).push({ ...data, id, createdAt: Date.now() }); save(); return id;
  },
  async updateOrder(cid, oid, data) {
    const o = ((load().orders || {})[cid] || []).find(x => x.id === oid);
    if (o) Object.assign(o, data, { updatedAt: Date.now() }); save();
  },
  async deleteOrder(cid, oid) { const d = load(); d.orders[cid] = (d.orders[cid] || []).filter(o => o.id !== oid); save(); },

  async getTracking(token) {
    const d = load();
    if (d.tracking?.[token]) return clone(d.tracking[token]);
    for (const [cid, list] of Object.entries(d.orders || {})) {
      const o = list.find(x => x.trackToken === token);
      if (o) { const c = d.customers.find(x => x.id === cid) || {};
        return { title: o.title, firstName: String(c.name || '').split(' ')[0], status: o.status, dueDate: o.dueDate || '', updates: o.updates || [] }; }
    }
    return null;
  },
  async saveTracking(token, data) { const d = load(); (d.tracking ||= {})[token] = data; save(); },
  async deleteTracking(token) { const d = load(); if (d.tracking) delete d.tracking[token]; save(); },

  listCatalog: ({ all = false } = {}) => tick(load().catalog.filter(x => all || x.visible)),
  async addCatalogItem(data) { const id = uid(); load().catalog.push({ ...data, id, createdAt: Date.now() }); save(); return id; },
  async updateCatalogItem(id, data) { const it = load().catalog.find(x => x.id === id); if (it) Object.assign(it, data); save(); },
  async deleteCatalogItem(id) { const d = load(); d.catalog = d.catalog.filter(x => x.id !== id); save(); },

  findMyCustomer: u => tick(load().customers.find(c => c.uid === u) || null),
  async claimCustomer(code, u, email = '') {
    const c = load().customers.find(x => x.id === normCode(code));
    if (!c || c.uid) throw new Error("That code wasn't recognised, or it's already been used.");
    c.uid = u; if (email) c.email = email; save();
  },
  async acceptTerms(cid, version, via = 'portal') {
    Object.assign(customer(cid), { termsVersion: version, termsAcceptedAt: Date.now(), termsAcceptedVia: via }); save();
  },

  resetDemo() { db = seed(); save(); }
};
