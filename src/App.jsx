import { useEffect, useRef, useState } from "react";
import { auth, db, FieldValue } from "@backend";
import { clearGToken } from "./lib/api";
import { BigSpin, Confirm, Toasts, showToast, useOnline } from "./components/ui";
import Login from "./components/Login";
import Home from "./components/Home";
import TripForm from "./components/TripForm";
import TripView from "./components/TripView";
import { GList, GEdit } from "./components/Groups";
import Settings from "./components/Settings";

/* An invite link looks like …/#join=<tripId>.<token>.<e|v>. It is stashed before sign-in and consumed once signed in. */
const joinMatch = location.hash.match(/^#join=([\w-]+)\.([\w-]+)\.([ev])$/);
if (joinMatch) {
  sessionStorage.setItem("tk_join", joinMatch.slice(1).join("."));
  history.replaceState(null, "", location.pathname + location.search);
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => auth.onAuthStateChanged(u => { setUser(u); setLoading(false); }), []);
  if (loading) return <BigSpin />;
  return user ? <Main user={user} /> : <Login invited={!!sessionStorage.getItem("tk_join")} />;
}

function Main({ user }) {
  const [trips, setTrips] = useState([]);
  const [groups, setGroups] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [view, setView] = useState("home");
  const [tripId, setTripId] = useState(null);
  const [cg, setCg] = useState(null);
  const [tab, setTab] = useState("route");
  const [showSet, setShowSet] = useState(false);
  const [cfm, setCfm] = useState(null);
  const [tripsLoaded, setTL] = useState(false);
  const online = useOnline();
  const ask = (msg, onOk, okLabel) => setCfm({ msg, onOk, okLabel });
  const userCol = name => db.collection("users").doc(user.uid).collection(name);

  /* In-app navigation is mirrored into browser history, so the phone/browser Back button
     returns to the previous screen instead of closing the app. */
  const stack = useRef([]);
  const go = (v, replace) => { if (!replace) { try { history.pushState({ tk: stack.current.length + 1 }, ""); stack.current.push(view); } catch { /* history unavailable */ } } setView(v); window.scrollTo(0, 0); };
  const back = () => { if (stack.current.length) history.back(); else setView("home"); };
  useEffect(() => { const h = () => setView(stack.current.pop() || "home"); window.addEventListener("popstate", h); return () => window.removeEventListener("popstate", h); }, []);

  /* Migrate localStorage → Firestore on first login (data from the pre-cloud versions) */
  useEffect(() => {
    if (localStorage.getItem("tk_migrated")) return;
    (async () => {
      try {
        let moved = 0;
        for (const t of JSON.parse(localStorage.getItem("tk_trips") || "[]")) {
          await db.collection("trips").doc(t.id).set({ ...t, ownerUid: user.uid, ownerEmail: user.email, ownerName: user.displayName || "", memberEmails: [user.email] }); moved++;
        }
        for (const g of JSON.parse(localStorage.getItem("tk_groups") || "[]")) { await userCol("groups").doc(g.id).set(g); moved++; }
        localStorage.removeItem("tk_trips"); localStorage.removeItem("tk_groups");
        localStorage.setItem("tk_migrated", "1");
        if (moved) showToast("נתונים הועברו לענן בהצלחה", "success");
      } catch (e) { console.error("Migration:", e); showToast("שגיאה בהעברת נתונים — נסה שוב", "error"); }
    })();
  }, []);

  /* Real-time listeners */
  useEffect(() => db.collection("trips").where("memberEmails", "array-contains", user.email).onSnapshot(
    snap => { setTrips(snap.docs.map(d => ({ id: d.id, ...d.data() }))); setTL(true); },
    err => { console.error(err); setTL(true); showToast("שגיאה בטעינת הטיולים: " + (err.code || err.message), "error"); }), [user.email]);
  useEffect(() => userCol("groups").onSnapshot(s => setGroups(s.docs.map(d => ({ id: d.id, ...d.data() }))), e => console.error("Groups:", e)), [user.uid]);
  useEffect(() => userCol("gearTemplates").onSnapshot(s => setTemplates(s.docs.map(d => ({ id: d.id, ...d.data() }))), e => console.error("Templates:", e)), [user.uid]);

  const saveErr = e => { console.error(e); showToast("שגיאה בשמירה: " + (e.code || e.message), "error"); };
  const open = (id, replace) => { setTripId(id); setTab("route"); go("trip", replace); };

  /* Join a trip from an invite link, once we know which trips we already belong to */
  useEffect(() => {
    if (!tripsLoaded) return;
    const j = sessionStorage.getItem("tk_join"); if (!j) return;
    sessionStorage.removeItem("tk_join");
    const [id, token, role] = j.split(".");
    if (trips.some(t => t.id === id)) { open(id); return; }
    const patch = { memberEmails: FieldValue.arrayUnion(user.email), joinProof: token };
    if (role === "v") patch.viewerEmails = FieldValue.arrayUnion(user.email);
    db.collection("trips").doc(id).update(patch)
      .then(() => { showToast("🎉 הצטרפת לטיול", "success"); open(id); })
      .catch(e => { console.error(e); showToast("הקישור אינו תקף או שבוטל", "error"); });
  }, [tripsLoaded]);

  const del = t => ask(`למחוק את הטיול "${t.name}"?`, () => db.collection("trips").doc(t.id).delete());
  /* Not awaited: offline, the write is queued locally and resolves only once back online */
  const create = t => { db.collection("trips").doc(t.id).set(t).catch(saveErr); open(t.id, true); };
  const saveEdit = patch => { db.collection("trips").doc(tripId).update(patch).catch(saveErr); showToast("✅ הטיול עודכן", "success"); back(); };
  const saveG = g => { userCol("groups").doc(g.id).set(g).catch(saveErr); };
  const delG = g => ask(`למחוק את הקבוצה "${g.name}"?`, () => userCol("groups").doc(g.id).delete());
  const saveTpl = t => { userCol("gearTemplates").doc(t.id).set(t).then(() => showToast("📋 התבנית נשמרה", "success")).catch(saveErr); };
  const delTpl = t => ask(`למחוק את התבנית "${t.name}"?`, () => userCol("gearTemplates").doc(t.id).delete());
  const logout = () => { clearGToken(); auth.signOut(); };

  if (!tripsLoaded) return <BigSpin />;
  const current = trips.find(t => t.id === tripId);

  return (
    <div className="app" dir="rtl">
      {!online && <div className="banner" style={{ marginTop: 8 }}>📡 אין חיבור — אפשר להמשיך לעבוד, השינויים יסונכרנו כשהחיבור יחזור</div>}
      {view === "home" && <Home user={user} trips={trips} onOpen={t => open(t.id)} onDel={del} onCreate={() => go("create")} onGroups={() => go("groups")} onSettings={() => setShowSet(true)} />}
      {view === "create" && <TripForm user={user} groups={groups} templates={templates} onBack={back} onSubmit={create} />}
      {view === "edit" && current && <TripForm user={user} groups={groups} templates={templates} trip={current} onBack={back} onSubmit={saveEdit} />}
      {view === "trip" && tripId && <TripView user={user} tripId={tripId} tab={tab} setTab={setTab} templates={templates} saveTpl={saveTpl} delTpl={delTpl} ask={ask} onBack={back} onGone={back} onEdit={() => go("edit")} />}
      {view === "groups" && <GList groups={groups} onBack={back} onEdit={g => { setCg(g); go("editG"); }} onCreate={() => { setCg(null); go("editG"); }} onDel={delG} />}
      {view === "editG" && <GEdit group={cg} onBack={back} onSave={g => { saveG(g); back(); }} />}
      {showSet && <Settings user={user} onClose={() => setShowSet(false)} onLogout={logout} />}
      {cfm && <Confirm msg={cfm.msg} okLabel={cfm.okLabel} onCancel={() => setCfm(null)}
        onOk={() => { Promise.resolve().then(cfm.onOk).catch(e => { console.error(e); showToast("הפעולה נכשלה: " + (e.code || e.message), "error"); }); setCfm(null); }} />}
      <Toasts />
    </div>
  );
}
