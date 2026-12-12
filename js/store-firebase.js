// Firebase (Auth + Firestore) data store.
// Data layout:
//   admins/{uid}                         → exists = this login is Matilda's studio
//   customers/{code}                     → name, phone, email, notes, uid (linked customer login), createdAt
//   customers/{code}/measurements/{id}   → date, garment, unit, values{}, notes
//   customers/{code}/orders/{id}         → title, status, items[{name,qty,price}], discount{name,type,value}, rushFee,
//                                          depositPct, payments[{amount,date,method,note}], dueDate, notes
//   tracking/{token}                     → public copy of one order's progress: title, firstName, status, dueDate, updates
//   catalog/{id}                         → name, category, price, priceType (fixed|from|quote), unit, description, visible
//   customers/{code}/appointments/{id}   → type, start "YYYY-MM-DDTHH:mm", status, garment, notes,
//                                          customerName, customerPhone, requestedBy, createdAt
import { firebaseConfig } from './config.js';
import { newCode, normCode } from './ui.js';

const V = '13.4.0';
const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
const {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail, signOut
} = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
const {
  getFirestore, collection, collectionGroup, doc, getDoc, getDocs,
  addDoc, setDoc, updateDoc, deleteDoc, query, where
} = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const rows = snap => snap.docs.map(d => ({ id: d.id, ...d.data() }));

export const api = {
  demo: false,

  // ── auth ──
  onAuth: cb => onAuthStateChanged(auth, cb),
  signIn: (email, pw) => signInWithEmailAndPassword(auth, email, pw).then(r => r.user),
  signUp: (email, pw) => createUserWithEmailAndPassword(auth, email, pw).then(r => r.user),
  resetPassword: email => sendPasswordResetEmail(auth, email),
  signOut: () => signOut(auth),
  async isAdmin(user) {
    if (!user) return false;
    try { return (await getDoc(doc(db, 'admins', user.uid))).exists(); }
    catch { return false; }
  },

  // ── customers ──
  listCustomers: async () => rows(await getDocs(collection(db, 'customers'))),
  async getCustomer(id) {
    const s = await getDoc(doc(db, 'customers', id));
    return s.exists() ? { id: s.id, ...s.data() } : null;
  },
  async createCustomer(data) {
    const id = newCode();
    await setDoc(doc(db, 'customers', id), { ...data, uid: null, createdAt: Date.now() });
    return id;
  },
  updateCustomer: (id, data) => updateDoc(doc(db, 'customers', id), data),
  async deleteCustomer(id) {
    for (const sub of ['measurements', 'appointments', 'orders']) {
      const s = await getDocs(collection(db, 'customers', id, sub));
      await Promise.all(s.docs.map(d => deleteDoc(d.ref)));
    }
    await deleteDoc(doc(db, 'customers', id));
  },
  unlinkCustomer: id => updateDoc(doc(db, 'customers', id), { uid: null }),

  // ── measurements ──
  listMeasurements: async cid =>
    rows(await getDocs(collection(db, 'customers', cid, 'measurements')))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt),
  addMeasurement: (cid, data) =>
    addDoc(collection(db, 'customers', cid, 'measurements'), { ...data, createdAt: Date.now() }).then(r => r.id),
  deleteMeasurement: (cid, mid) => deleteDoc(doc(db, 'customers', cid, 'measurements', mid)),

  // ── appointments ──
  async listAllAppointments() {
    const s = await getDocs(collectionGroup(db, 'appointments'));
    return s.docs.map(d => ({ id: d.id, customerId: d.ref.parent.parent.id, ...d.data() }));
  },
  listAppointments: async cid =>
    rows(await getDocs(collection(db, 'customers', cid, 'appointments'))).map(a => ({ ...a, customerId: cid })),
  addAppointment: (cid, data) =>
    addDoc(collection(db, 'customers', cid, 'appointments'), { ...data, createdAt: Date.now() }).then(r => r.id),
  updateAppointment: (cid, aid, data) => updateDoc(doc(db, 'customers', cid, 'appointments', aid), data),
  deleteAppointment: (cid, aid) => deleteDoc(doc(db, 'customers', cid, 'appointments', aid)),

  // ── studio details (public read, Matilda writes) ──
  async getSettings() {
    const s = await getDoc(doc(db, 'settings', 'studio'));
    return s.exists() ? s.data() : null;
  },
  saveSettings: data => setDoc(doc(db, 'settings', 'studio'), { ...data, updatedAt: Date.now() }, { merge: true }),

  // ── orders: quotes, payments and balances (customers read their own, Matilda writes) ──
  async listAllOrders() {
    const s = await getDocs(collectionGroup(db, 'orders'));
    return s.docs.map(d => ({ id: d.id, customerId: d.ref.parent.parent.id, ...d.data() }));
  },
  listOrders: async cid => rows(await getDocs(collection(db, 'customers', cid, 'orders'))).map(o => ({ ...o, customerId: cid })),
  addOrder: (cid, data) => addDoc(collection(db, 'customers', cid, 'orders'), { ...data, createdAt: Date.now() }).then(r => r.id),
  updateOrder: (cid, oid, data) => updateDoc(doc(db, 'customers', cid, 'orders', oid), { ...data, updatedAt: Date.now() }),
  deleteOrder: (cid, oid) => deleteDoc(doc(db, 'customers', cid, 'orders', oid)),

  // ── public tracking pages (anyone with the private link can read one; only Matilda writes) ──
  async getTracking(token) {
    const s = await getDoc(doc(db, 'tracking', token));
    return s.exists() ? s.data() : null;
  },
  saveTracking: (token, data) => setDoc(doc(db, 'tracking', token), data),
  deleteTracking: token => deleteDoc(doc(db, 'tracking', token)),

  // ── catalog / prices (readable by anyone, editable by Matilda) ──
  listCatalog: async ({ all = false } = {}) =>
    rows(await getDocs(all ? collection(db, 'catalog') : query(collection(db, 'catalog'), where('visible', '==', true)))),
  addCatalogItem: data => addDoc(collection(db, 'catalog'), { ...data, createdAt: Date.now() }).then(r => r.id),
  updateCatalogItem: (id, data) => updateDoc(doc(db, 'catalog', id), data),
  deleteCatalogItem: id => deleteDoc(doc(db, 'catalog', id)),

  // ── customer portal ──
  async findMyCustomer(uid) {
    const s = await getDocs(query(collection(db, 'customers'), where('uid', '==', uid)));
    return s.empty ? null : { id: s.docs[0].id, ...s.docs[0].data() };
  },
  async claimCustomer(code, uid, email = '') {
    try { await updateDoc(doc(db, 'customers', normCode(code)), { uid, email }); }
    catch { throw new Error("That code wasn't recognised, or it's already been used."); }
  },
  // Customer accepts the current terms (allowed only on their own record by the rules).
  acceptTerms: (cid, version, via = 'portal') =>
    updateDoc(doc(db, 'customers', cid), { termsVersion: version, termsAcceptedAt: Date.now(), termsAcceptedVia: via })
};
