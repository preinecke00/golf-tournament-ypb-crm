// Data and sign-in layer for the tracker.
// The page talks to one small interface: window.backend.use('db' | 'downloads' | 'activity').
// Live mode: Firebase Auth (Google) + Firestore, gated by an email allowlist in Firestore rules.
// Demo mode (?demo): the same interface over an in-memory store seeded with sample data.
// Every write goes through one function that saves the change and an activity-log entry together.

export const firebaseConfig = {
  apiKey: "AIzaSyDDcG3e6bgyv1dgTpJo7aXC_IvGuMFvokc",
  authDomain: "golf-tournament-ypb-crm.firebaseapp.com",
  projectId: "golf-tournament-ypb-crm",
  storageBucket: "golf-tournament-ypb-crm.firebasestorage.app",
  messagingSenderId: "219158618956",
  appId: "1:219158618956:web:25985cede46b0f1f02a5e9"
};
const SDK = 'https://www.gstatic.com/firebasejs/13.4.0';
const COLLECTIONS = ['prospects', 'teams', 'members', 'tasks', 'milestones', 'config', 'notes'];
const ACTIVITY_LIMIT = 500;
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

let resolveDb, resolveActivity;
const dbReady = new Promise(r => (resolveDb = r));
const activityReady = new Promise(r => (resolveActivity = r));
window.backend = {
  me: null,
  use: async name => (name === 'db' ? dbReady : name === 'activity' ? activityReady : name === 'downloads' ? downloads : null)
};

/* ---------- change tracking ---------- */
const SKIP = new Set(['updatedAt', 'createdAt', 'updatedBy', 'updatedByName']);
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const same = (a, b) => (a == null || a === '' ? '' : JSON.stringify(a)) === (b == null || b === '' ? '' : JSON.stringify(b));
const show = v => (v == null || v === '' ? '' : typeof v === 'string' ? v.slice(0, 160) : JSON.stringify(v).slice(0, 160));

function diff(before = {}, after = {}, onlyGiven) {
  const keys = onlyGiven ? Object.keys(after) : [...new Set([...Object.keys(before || {}), ...Object.keys(after || {})])];
  const out = [];
  for (const k of keys) {
    if (SKIP.has(k)) continue;
    const a = before?.[k], b = after?.[k];
    if (isObj(a) || isObj(b)) {
      for (const sk of new Set([...Object.keys(a || {}), ...Object.keys(b || {})]))
        if (!same(a?.[sk], b?.[sk])) out.push({ f: `${k}.${sk}`, from: show(a?.[sk]), to: show(b?.[sk]) });
    } else if (!same(a, b)) out.push({ f: k, from: show(a), to: show(b) });
  }
  return out.slice(0, 40);
}

function labelOf(c, id, d = {}) {
  if (c === 'prospects') return d.company || id;
  if (c === 'teams') return d.name || id;
  if (c === 'tasks') return `${d.tid || id}: ${d.title || ''}`;
  if (c === 'members') return d.name || id;
  if (c === 'milestones') return d.title || id;
  if (c === 'notes') return d.kind === 'reply' ? `Reply on "${d.parentTitle || 'a note'}"` : (d.title || id);
  if (c === 'config') return { main: 'Event settings', packages: 'Sponsorship packages', committees: 'Committees' }[id] || id;
  return id;
}

// Builds the page-facing db over a small set of storage primitives:
// listenCol(c, cb(docs)), listenDoc(c, id, cb(doc|undefined)), commit(ops) where ops are
// [kind, collection, id, data] and kind is 'set' | 'update' | 'delete' | 'log', and newId(c).
function trackedDb(store, me) {
  const cache = {};
  const remember = (c, id, d) => { (cache[c] ??= {})[id] = d; };
  const stampOf = () => ({ updatedBy: me.email, updatedByName: me.name });
  const logEntry = (c, id, action, data, extra = {}) => ({ by: me.email, byName: me.name, col: c, docId: id, label: labelOf(c, id, data), action, changes: [], ...extra });

  async function write(kind, c, id, data) {
    const before = cache[c]?.[id];
    const ops = [];
    if (kind === 'delete') {
      ops.push(['delete', c, id]);
      ops.push(['log', 'activity', null, logEntry(c, id, 'deleted', before || {}, before ? { before } : {})]);
    } else {
      const after = { ...data, ...stampOf() };
      const action = before ? 'updated' : 'created';
      const changes = before ? diff(before, data, kind === 'update') : [];
      ops.push([kind, c, id, after]);
      if (action === 'created' || changes.length) ops.push(['log', 'activity', null, logEntry(c, id, action, { ...(before || {}), ...data }, { changes })]);
    }
    await store.commit(ops);
  }
  const docRef = (c, id) => ({
    id,
    set: d => write('set', c, id, d),
    update: d => write('update', c, id, d),
    delete: () => write('delete', c, id),
    onSnapshot: (f, e) => store.listenDoc(c, id, d => { remember(c, id, d); f({ id, exists: !!d, data: () => d }); }, e)
  });
  const db = {
    collection: c => ({
      doc: id => docRef(c, id || store.newId(c)),
      add: async d => { const r = docRef(c, store.newId(c)); await r.set(d); return r; },
      onSnapshot: (f, e) => store.listenCol(c, docs => {
        cache[c] = Object.fromEntries(docs.map(([id, d]) => [id, d]));
        const list = docs.map(([id, d]) => ({ id, exists: true, data: () => d }));
        f({ docs: list, size: list.length, empty: !list.length });
      }, e)
    }),
    doc: path => { const [c, id] = path.split('/'); return docRef(c, id); }
  };
  const log = (action, label, changes = [], col = 'system') => store.commit([['log', 'activity', null, { by: me.email, byName: me.name, col, docId: '', label, action, changes }]]);
  return { db, log };
}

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
  const add = el => { bar.append(el); return el; };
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
    if (!confirm(`Import ${counts.join(', ')}?\n\nRecords with the same ID are REPLACED, including any edits made since this backup. Use this only to restore from a backup.`)) return;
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
      const e = b.closest('li').dataset.e;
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
function memoryStore(seed) {
  const store = structuredClone(seed), subs = {};
  let n = 0;
  const colDocs = c => Object.entries(store[c] || {}).map(([id, d]) => [id, structuredClone(d)]);
  const fire = (c, id) => queueMicrotask(() => {
    (subs[c] || []).forEach(f => f(colDocs(c)));
    (subs[c + '/' + id] || []).forEach(f => f(structuredClone(store[c]?.[id])));
  });
  const listen = (key, f, first) => { (subs[key] ??= []).push(f); queueMicrotask(() => f(first())); return () => { subs[key] = subs[key].filter(x => x !== f); }; };
  return {
    newId: () => `demo${Date.now().toString(36)}${n++}`,
    listenCol: (c, f) => listen(c, f, () => colDocs(c)),
    listenDoc: (c, id, f) => listen(c + '/' + id, f, () => structuredClone(store[c]?.[id])),
    async commit(ops) {
      for (const [kind, c, id0, d] of ops) {
        const id = id0 || `a${Date.now().toString(36)}${n++}`;
        if (kind === 'delete') delete store[c]?.[id];
        else if (kind === 'update') { if (!store[c]?.[id]) throw new Error('not-found'); Object.assign(store[c][id], structuredClone(d)); }
        else (store[c] ??= {})[id] = structuredClone(kind === 'log' ? { ...d, at: Date.now() } : d);
        fire(c, id);
      }
    },
    raw: store
  };
}

/* ---------- Firestore store ---------- */
function firestoreStore(F, fs) {
  return {
    newId: c => F.doc(F.collection(fs, c)).id,
    listenCol: (c, f, e) => F.onSnapshot(F.collection(fs, c), s => f(s.docs.map(d => [d.id, d.data()])), e),
    listenDoc: (c, id, f, e) => F.onSnapshot(F.doc(fs, c, id), s => f(s.exists() ? s.data() : undefined), e),
    async commit(ops) {
      const b = F.writeBatch(fs);
      for (const [kind, c, id, d] of ops) {
        if (kind === 'log') b.set(F.doc(F.collection(fs, 'activity')), { ...d, at: F.serverTimestamp() });
        else if (kind === 'delete') b.delete(F.doc(fs, c, id));
        else if (kind === 'update') b.update(F.doc(fs, c, id), d);
        else b.set(F.doc(fs, c, id), d);
      }
      await b.commit();
    }
  };
}

function activityFeed(subscribe) {
  return { onSnapshot: (f, e) => subscribe(f, e) };
}

/* ---------- start ---------- */
async function startDemo() {
  const { demoData } = await import('./demo.js');
  const seed = demoData();
  const store = memoryStore(seed);
  const me = { email: 'jordan.ellis@example.com', name: 'Jordan Ellis', admin: true };
  window.backend.me = me;
  const { db, log } = trackedDb(store, me);
  const api = {
    exportAll: async () => ({ app: 'golf-tournament-crm', version: 1, exportedAt: new Date().toISOString(), collections: Object.fromEntries([...COLLECTIONS, 'activity'].map(c => [c, structuredClone(store.raw[c] || {})])) }),
    importAll: async cols => {
      const ops = COLLECTIONS.flatMap(c => Object.entries(cols[c] || {}).map(([id, d]) => ['set', c, id, d]));
      await store.commit(ops); await log('imported', 'Backup import', [{ f: 'records', from: '', to: String(ops.length) }], 'import');
      return ops.length;
    }
  };
  hideGate();
  userBar({ admin: true, api, demo: true });
  resolveActivity(activityFeed((f) => store.listenCol('activity', docs => f(docs.map(([id, d]) => ({ id, ...d })).sort((a, b) => b.at - a.at).slice(0, ACTIVITY_LIMIT)))));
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
    let rec = null;
    try { const s = await F.getDoc(F.doc(fs, 'allow', email)); rec = s.exists() ? s.data() : null; } catch (e) { rec = null; }
    if (!rec) { showGate(`${email} is not on the access list yet.`, 'Ask an admin to add this email, then reload the page.', [['Use a different account', signOut]]); return; }
    if (started) { hideGate(); return; }
    started = true;
    const me = { email, name: user.displayName || email, admin: !!rec.admin };
    window.backend.me = me;
    const store = firestoreStore(F, fs);
    const { db, log } = trackedDb(store, me);
    const api = {
      async exportAll() {
        const collections = {};
        for (const c of [...COLLECTIONS, 'activity']) {
          const snap = await F.getDocs(F.collection(fs, c));
          collections[c] = Object.fromEntries(snap.docs.map(d => [d.id, c === 'activity' ? { ...d.data(), at: d.data().at?.toMillis?.() ?? null } : d.data()]));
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
        await log('imported', 'Backup import', [{ f: 'records', from: '', to: String(writes.length) }], 'import');
        return writes.length;
      },
      access: {
        list: async () => (await F.getDocs(F.collection(fs, 'allow'))).docs.map(d => ({ email: d.id, admin: !!d.data().admin })),
        add: async e => { await F.setDoc(F.doc(fs, 'allow', e), { admin: false, addedAt: Date.now(), addedBy: email }); await log('granted access', e, [], 'allow'); },
        setAdmin: async (e, admin) => { await F.updateDoc(F.doc(fs, 'allow', e), { admin }); await log(admin ? 'made admin' : 'removed admin', e, [], 'allow'); },
        remove: async e => { await F.deleteDoc(F.doc(fs, 'allow', e)); await log('removed access', e, [], 'allow'); }
      }
    };
    hideGate();
    userBar({ label: email, admin: !!rec.admin, api, onSignOut: signOut });
    const q = F.query(F.collection(fs, 'activity'), F.orderBy('at', 'desc'), F.limit(ACTIVITY_LIMIT));
    resolveActivity(activityFeed((f, e) => F.onSnapshot(q, s => f(s.docs.map(d => { const x = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, ...x, at: x.at?.toMillis?.() ?? Date.now() }; })), e)));
    resolveDb(db);
  });
}

DEMO ? startDemo() : startLive();
