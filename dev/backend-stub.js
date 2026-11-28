/* In-memory stand-in for src/backend.js, used by `npm run dev:stub`.
   Lets the app run locally without Firebase or a Google sign-in. Data lives in sessionStorage
   and is enforced by a small copy of the sharing rules so permission paths can be exercised too. */
const KEY = "tk_stub_docs";
const docs = new Map(Object.entries(JSON.parse(sessionStorage.getItem(KEY) || "{}")));
const subs = new Set();
const clone = v => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const fire = () => { sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries(docs))); subs.forEach(f => f()); };

class Union { constructor(v) { this.v = v; } }
class Remove { constructor(v) { this.v = v; } }
export const FieldValue = { arrayUnion: v => new Union(v), arrayRemove: v => new Remove(v) };

const users = {
  owner: { uid: "u1", email: "tester@example.com", displayName: "בודק", photoURL: "" },
  guest: { uid: "u2", email: "guest@example.com", displayName: "אורח", photoURL: "" },
};
/* ?as=guest signs in as a second user, to try shared / view-only trips */
const who = new URLSearchParams(location.search).get("as") === "guest" ? "guest" : "owner";
let current = sessionStorage.getItem("tk_stub_in") ? users[who] : null;
let authCb = null;

const denied = () => Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
const apply = (cur, patch) => {
  const next = clone(cur);
  for (const k in patch) {
    const v = patch[k];
    if (v instanceof Union) next[k] = [...new Set([...(next[k] || []), v.v])];
    else if (v instanceof Remove) next[k] = (next[k] || []).filter(x => x !== v.v);
    else if (v !== undefined) next[k] = clone(v);
  }
  return next;
};
/* Mirrors firestore.rules for /trips */
const canUpdateTrip = (old, next) => {
  const me = current.email;
  const keys = [...new Set([...Object.keys(old), ...Object.keys(next)])].filter(k => JSON.stringify(old[k]) !== JSON.stringify(next[k]));
  const member = (old.memberEmails || []).includes(me), viewer = (old.viewerEmails || []).includes(me);
  const locked = ["ownerUid", "ownerEmail", "memberEmails", "viewerEmails", "shareToken", "linkRole"];
  if (old.ownerUid === current.uid) return next.ownerUid === old.ownerUid;
  if (member && !viewer && !keys.some(k => locked.includes(k))) return true;
  const only = allowed => keys.every(k => allowed.includes(k));
  if (member && only(["memberEmails", "viewerEmails"]) && !next.memberEmails.includes(me) && next.memberEmails.length === old.memberEmails.length - 1) return true;
  if (!member && old.shareToken && next.joinProof === old.shareToken && only(["memberEmails", "viewerEmails", "joinProof"])
    && JSON.stringify(next.memberEmails) === JSON.stringify([...old.memberEmails, me])
    && (old.linkRole === "edit" ? JSON.stringify(next.viewerEmails || []) === JSON.stringify(old.viewerEmails || []) : (next.viewerEmails || []).includes(me))) return true;
  return false;
};
const isTrip = p => /^trips\/[^/]+$/.test(p);
const canRead = (p, d) => !isTrip(p) || (current && (d.memberEmails || []).includes(current.email));

const snap = p => ({ id: p.split("/").pop(), exists: docs.has(p), data: () => clone(docs.get(p)), metadata: { fromCache: false } });
const docRef = p => ({
  set: async d => { docs.set(p, apply({}, d)); fire(); },
  update: async d => {
    if (!docs.has(p)) throw Object.assign(new Error("No document to update"), { code: "not-found" });
    const old = docs.get(p), next = apply(old, d);
    if (isTrip(p) && !canUpdateTrip(old, next)) throw denied();
    docs.set(p, next); fire();
  },
  delete: async () => { docs.delete(p); fire(); },
  onSnapshot: (cb, err) => {
    const f = () => { if (docs.has(p) && !canRead(p, docs.get(p))) { subs.delete(f); err && err(denied()); } else cb(snap(p)); };
    subs.add(f); setTimeout(f, 0); return () => subs.delete(f);
  },
  collection: n => colRef(p + "/" + n),
});
const colRef = (p, filter) => ({
  doc: id => docRef(p + "/" + id),
  where: (field, _op, val) => colRef(p, d => (d[field] || []).includes(val)),
  onSnapshot: cb => {
    const f = () => {
      const out = [];
      docs.forEach((d, k) => { if (k.startsWith(p + "/") && !k.slice(p.length + 1).includes("/") && (!filter || filter(d))) out.push(snap(k)); });
      cb({ docs: out });
    };
    subs.add(f); setTimeout(f, 0); return () => subs.delete(f);
  },
});

export const db = { collection: n => colRef(n) };
export const auth = {
  onAuthStateChanged: cb => { authCb = cb; setTimeout(() => cb(current), 0); return () => {}; },
  signInWithCredential: async () => { sessionStorage.setItem("tk_stub_in", "1"); current = users[who]; authCb(current); },
  signOut: async () => { sessionStorage.removeItem("tk_stub_in"); current = null; authCb(null); },
};
export const googleCredential = () => ({});
export const PLACES_KEY = "";
export const G_CLIENT_ID = "stub";

/* Google token client + Calendar API stand-ins */
/* Defined as a locked property so the real Google script (loaded by index.html) cannot replace it */
const fakeGoogle = { accounts: { oauth2: { initTokenClient: cfg => ({ requestAccessToken: () => setTimeout(() => cfg.callback({ access_token: "stub-token", expires_in: 3600 }), 0) }) } } };
Object.defineProperty(window, "google", { get: () => fakeGoogle, set: () => {}, configurable: true });
const realFetch = window.fetch.bind(window);
window.__cal = [];
window.fetch = (u, o) => {
  u = String(u);
  if (u.includes("googleapis.com/calendar")) {
    const id = o.method === "POST" ? JSON.parse(o.body).id : u.split("/").pop();
    const status = o.method === "POST" && window.__cal.some(c => c.id === id && c.status < 300) ? 409 : 200;
    window.__cal.push({ method: o.method, id, status, body: JSON.parse(o.body) });
    return Promise.resolve(new Response("{}", { status }));
  }
  return realFetch(u, o);
};
window.__stub = { docs, db, users };
