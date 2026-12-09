// Data and sign-in layer for the tracker.
// The page talks to one small interface (window.backend.use('db' | 'downloads')).
// Live mode: Firebase Auth (Google) + Firestore, gated by an email allowlist in Firestore rules.
// Demo mode (?demo): the same interface over an in-memory store seeded with sample data.

export const firebaseConfig = {
  apiKey: "AIzaSyDDcG3e6bgyv1dgTpJo7aXC_IvGuMFvokc",
  authDomain: "golf-tournament-ypb-crm.firebaseapp.com",
  projectId: "golf-tournament-ypb-crm",
  storageBucket: "golf-tournament-ypb-crm.firebasestorage.app",
  messagingSenderId: "219158618956",
  appId: "1:219158618956:web:25985cede46b0f1f02a5e9"
};
const SDK = 'https://www.gstatic.com/firebasejs/13.4.0';
const COLLECTIONS = ['prospects', 'teams', 'members', 'tasks', 'milestones', 'config'];
const DEMO = new URLSearchParams(location.search).has('demo');

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stamp = () => new Date().toISOString().slice(0, 10);

/* ---------- downloads ---------- */
const downloads = {
  async save({ filename, data }) {
    const type = filename.endsWith('.json') ? 'application/json' : 'text/csv';
    const url = URL.createObjectURL(new Blob([data], { type }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
};

let resolveDb;
const dbReady = new Promise(r => (resolveDb = r));
window.backend = { use: async name => (name === 'db' ? dbReady : name === 'downloads' ? downloads : null) };

/* ---------- sign-in screen ---------- */
function showGate(msg, err = '', actions = []) {
  $('#gate').hidden = false;
  $('#gateMsg').textContent = msg;
  $('#gateErr').hidden = !err; $('#gateErr').textContent = err;
  const box = $('#gateActs'); box.innerHTML = '';
  actions.forEach(([label, fn], i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label, className: i ? '' : 'primary' });
    b.addEventListener('click', fn); box.append(b, ' ');
  });
}
const hideGate = () => { $('#gate').hidden = true; };

/* ---------- user bar, backup, import, access ---------- */
function userBar({ label, admin, api, onSignOut, demo }) {
  const bar = $('#userbar'); bar.innerHTML = '';
  const add = (el) => { bar.append(el); return el; };
  const btn = (text, fn) => { const b = add(Object.assign(document.createElement('button'), { type: 'button', textContent: text })); b.addEventListener('click', fn); return b; };
  if (demo) {
    add(Object.assign(document.createElement('span'), { className: 'pill', textContent: 'Demo: sample data, changes reset on reload' }));
    add(Object.assign(document.createElement('a'), { href: location.pathname, textContent: 'Board sign-in' }));
  } else add(Object.assign(document.createElement('span'), { textContent: label }));
  btn('Download backup', async () => {
    const data = await api.exportAll();
    downloads.save({ filename: `golf-tracker-backup-${stamp()}.json`, data: JSON.stringify(data, null, 1) });
  });
  if (admin) {
    btn('Import backup', () => importFlow(api));
    if (api.access) btn('Manage access', () => accessDialog(api.access, label));
  }
  if (onSignOut) btn('Sign out', onSignOut);
}

function importFlow(api) {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  input.addEventListener('change', async () => {
    const f = input.files[0]; if (!f) return;
    let data;
    try { data = JSON.parse(await f.text()); } catch { alert('That file is not valid JSON.'); return; }
    const cols = data?.collections;
    if (!cols || typeof cols !== 'object') { alert('That file is not a tracker backup.'); return; }
    const counts = COLLECTIONS.filter(c => cols[c]).map(c => `${Object.keys(cols[c]).length} ${c}`);
    if (!confirm(`Import ${counts.join(', ')}?\n\nRecords with the same ID are replaced. Nothing else is deleted.`)) return;
    try { const n = await api.importAll(cols); alert(`Imported ${n} records.`); }
    catch (e) { alert('Import stopped: ' + (e?.message || e)); }
  });
  input.click();
}

function accessDialog(access, me) {
  let dlg = $('#accDlg');
  if (!dlg) {
    dlg = Object.assign(document.createElement('dialog'), { id: 'accDlg' });
    dlg.innerHTML = `<form method="dialog" style="padding:20px">
      <h2>Who can open the tracker</h2>
      <p class="note">Anyone signed in with an email on this list can view and edit everything. Admins can also manage this list and import backups.</p>
      <div class="bar"><input id="accNew" type="email" placeholder="name@gmail.com" style="flex:1 1 220px" autocomplete="off"><button type="button" class="primary" id="accAdd">Add</button></div>
      <p class="warn" id="accErr" hidden></p>
      <ul class="acc" id="accList"></ul>
      <div class="acts"><button class="primary">Done</button></div></form>`;
    document.body.append(dlg);
    dlg.querySelector('#accAdd').addEventListener('click', async () => {
      const e = dlg.querySelector('#accNew').value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return fail('Enter a full email address.');
      try { await access.add(e); dlg.querySelector('#accNew').value = ''; refresh(); } catch (x) { fail('Could not add that email.'); }
    });
    dlg.querySelector('#accList').addEventListener('click', async ev => {
      const b = ev.target.closest('button'); if (!b) return;
      const li = b.closest('li'), e = li.dataset.e;
      try {
        if (b.dataset.a === 'admin') await access.setAdmin(e, b.dataset.v === '1');
        if (b.dataset.a === 'rm') { if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Confirm'; return; } await access.remove(e); }
        refresh();
      } catch (x) { fail('That change did not save.'); }
    });
  }
  const fail = t => { const p = dlg.querySelector('#accErr'); p.textContent = t; p.hidden = false; };
  async function refresh() {
    dlg.querySelector('#accErr').hidden = true;
    const list = (await access.list()).sort((a, b) => (b.admin - a.admin) || a.email.localeCompare(b.email));
    dlg.querySelector('#accList').innerHTML = list.map(u => `<li data-e="${esc(u.email)}"><span>${esc(u.email)}${u.admin ? ' <span class="tag">admin</span>' : ''}</span>${u.email === me ? '<span class="note">you</span><span></span>' : `<button type="button" data-a="admin" data-v="${u.admin ? 0 : 1}">${u.admin ? 'Remove admin' : 'Make admin'}</button><button type="button" data-a="rm">Remove</button>`}</li>`).join('');
  }
  refresh(); dlg.showModal();
}

/* ---------- in-memory store (demo) ---------- */
function memoryDb(seed) {
  const store = structuredClone(seed), subs = {};
  let n = 0;
  const docSnap = (c, id) => ({ id, exists: !!store[c]?.[id], data: () => structuredClone(store[c]?.[id]) });
  const colSnap = c => { const docs = Object.keys(store[c] || {}).map(id => docSnap(c, id)); return { docs, size: docs.length, empty: !docs.length }; };
  const fire = (c, id) => queueMicrotask(() => { (subs[c] || []).forEach(f => f(colSnap(c))); (subs[c + '/' + id] || []).forEach(f => f(docSnap(c, id))); });
  const listen = (key, f, first) => { (subs[key] ??= []).push(f); queueMicrotask(() => f(first())); return () => { subs[key] = subs[key].filter(x => x !== f); }; };
  const docRef = (c, id) => ({
    id,
    set: async d => { (store[c] ??= {})[id] = structuredClone(d); fire(c, id); },
    update: async d => { if (!store[c]?.[id]) throw new Error('not-found'); Object.assign(store[c][id], structuredClone(d)); fire(c, id); },
    delete: async () => { delete store[c]?.[id]; fire(c, id); },
    onSnapshot: f => listen(c + '/' + id, f, () => docSnap(c, id))
  });
  const db = {
    collection: c => ({
      doc: id => docRef(c, id || `demo${Date.now().toString(36)}${n++}`),
      add: async d => { const r = docRef(c, `demo${Date.now().toString(36)}${n++}`); await r.set(d); return r; },
      onSnapshot: f => listen(c, f, () => colSnap(c))
    }),
    doc: path => { const [c, id] = path.split('/'); return docRef(c, id); }
  };
  const api = {
    exportAll: async () => ({ app: 'golf-tournament-crm', version: 1, exportedAt: new Date().toISOString(), collections: Object.fromEntries(COLLECTIONS.map(c => [c, structuredClone(store[c] || {})])) }),
    importAll: async cols => { let k = 0; for (const c of COLLECTIONS) for (const [id, d] of Object.entries(cols[c] || {})) { (store[c] ??= {})[id] = structuredClone(d); k++; fire(c, id); } return k; }
  };
  return { db, api };
}

/* ---------- Firestore adapter ---------- */
function firestoreDb(F, fs) {
  const docSnap = s => ({ id: s.id, exists: s.exists(), data: () => s.data() });
  const docRef = ref => ({
    id: ref.id,
    set: d => F.setDoc(ref, d),
    update: d => F.updateDoc(ref, d),
    delete: () => F.deleteDoc(ref),
    onSnapshot: (f, e) => F.onSnapshot(ref, s => f(docSnap(s)), e)
  });
  const db = {
    collection: c => {
      const col = F.collection(fs, c);
      return {
        doc: id => docRef(id ? F.doc(col, id) : F.doc(col)),
        add: async d => docRef(await F.addDoc(col, d)),
        onSnapshot: (f, e) => F.onSnapshot(col, s => f({ docs: s.docs.map(docSnap), size: s.size, empty: s.empty }), e)
      };
    },
    doc: path => { const [c, id] = path.split('/'); return docRef(F.doc(fs, c, id)); }
  };
  const api = {
    async exportAll() {
      const collections = {};
      for (const c of COLLECTIONS) {
        const snap = await F.getDocs(F.collection(fs, c));
        collections[c] = Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));
      }
      return { app: 'golf-tournament-crm', version: 1, exportedAt: new Date().toISOString(), collections };
    },
    async importAll(cols) {
      const writes = COLLECTIONS.flatMap(c => Object.entries(cols[c] || {}).map(([id, d]) => [c, id, d]));
      for (let i = 0; i < writes.length; i += 400) {
        const b = F.writeBatch(fs);
        writes.slice(i, i + 400).forEach(([c, id, d]) => b.set(F.doc(fs, c, id), d));
        await b.commit();
      }
      return writes.length;
    },
    access: {
      list: async () => (await F.getDocs(F.collection(fs, 'allow'))).docs.map(d => ({ email: d.id, admin: !!d.data().admin })),
      add: e => F.setDoc(F.doc(fs, 'allow', e), { admin: false, addedAt: Date.now() }),
      setAdmin: (e, admin) => F.updateDoc(F.doc(fs, 'allow', e), { admin }),
      remove: e => F.deleteDoc(F.doc(fs, 'allow', e))
    }
  };
  return { db, api };
}

/* ---------- start ---------- */
async function startDemo() {
  const { demoData } = await import('./demo.js');
  const { db, api } = memoryDb(demoData());
  hideGate();
  userBar({ admin: true, api, demo: true });
  resolveDb(db);
}

async function startLive() {
  showGate('Loading…');
  let app, A, F;
  try {
    [app, A, F] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`)]);
  } catch (e) { showGate('Could not reach the sign-in service.', 'Check your connection and reload.'); return; }
  const fbApp = app.initializeApp(firebaseConfig);
  const auth = A.getAuth(fbApp), fs = F.getFirestore(fbApp);
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const signIn = async () => {
    try { await A.signInWithPopup(auth, provider); }
    catch (e) {
      if (['auth/popup-blocked', 'auth/operation-not-supported-in-environment'].includes(e.code)) return A.signInWithRedirect(auth, provider);
      if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) showGate('Sign-in did not finish.', e.code === 'auth/unauthorized-domain' ? 'This website address is not authorized in Firebase yet (Authentication, Settings, Authorized domains).' : (e.message || String(e)), [['Try again', signIn]]);
    }
  };
  const signOut = async () => { await A.signOut(auth); location.reload(); };
  let started = false;
  A.onAuthStateChanged(auth, async user => {
    if (!user) { showGate('Sign in with the Google account the board has on file.', '', [['Sign in with Google', signIn]]); return; }
    const email = (user.email || '').toLowerCase();
    showGate('Checking access…');
    let me = null;
    try { const s = await F.getDoc(F.doc(fs, 'allow', email)); me = s.exists() ? s.data() : null; } catch (e) { me = null; }
    if (!me) { showGate(`${email} is not on the access list yet.`, 'Ask an admin to add this email, then reload the page.', [['Use a different account', signOut]]); return; }
    hideGate();
    const { db, api } = firestoreDb(F, fs);
    userBar({ label: email, admin: !!me.admin, api, onSignOut: signOut });
    if (!started) { started = true; resolveDb(db); }
  });
}

DEMO ? startDemo() : startLive();
