import { useEffect, useRef, useState } from "react";
import { TT, GL, WMO } from "../lib/constants";
import { BG, KG } from "../lib/gearData";
import { geocode, fetchW, wSum, forecastRange, getApiKey, getActivities } from "../lib/api";
import { uid, getDays, fmtD, ageGrp, calcClothing, initMeals, emptyMeals } from "../lib/utils";
import { I, Spin, TopBar, showToast } from "./ui";

const blank = () => ({ id: uid(), name: "", isChild: false, age: "" });
const kidGear = (p, existing) => (KG[ageGrp(parseInt(p.age))] || [])
  .filter(item => !existing.some(g => g.name === item.n))
  .map(item => ({ id: uid(), name: item.n, category: item.c, packed: false, isAI: false, assignee: p.id, childNote: `עבור ${p.name || "ילד/ה"} (גיל ${p.age})` }));

/* One form for both creating a trip and editing an existing one (`trip` prop). */
export default function TripForm({ user, groups, templates, trip, onBack, onSubmit }) {
  const edit = !!trip;
  const [f, sF] = useState(() => edit
    ? { name: trip.name || "", type: trip.type || "hiking", destination: trip.destination || "", startDate: trip.startDate || "", endDate: trip.endDate || "", gearLevel: trip.gearLevel || "optimal", participants: trip.participants?.length ? trip.participants.map(p => ({ ...p })) : [blank()] }
    : { name: "", type: "hiking", destination: "", startDate: "", endDate: "", gearLevel: "optimal", participants: [{ ...blank(), name: user.displayName || "" }] });
  const [tplId, setTplId] = useState("");
  const [showG, setShowG] = useState(false);
  const [weather, setW] = useState(edit ? trip.weather || null : null);
  const [wL, setWL] = useState(false);
  const [wE, setWE] = useState("");
  const [geo, setGeo] = useState(edit ? trip.geo || null : null);
  const [acts, setActs] = useState(null);
  const [actL, setActL] = useState(false);
  const [busy, setBusy] = useState(false);
  const dt = useRef(null), geoRef = useRef(edit ? trip.geo || null : null), wTouched = useRef(false);
  /* Latest form + request counters, so slow geocode/weather/AI replies for an older destination are ignored */
  const fRef = useRef(f); fRef.current = f;
  const seq = useRef(0), wSeq = useRef(0);
  useEffect(() => () => clearTimeout(dt.current), []);

  const upd = (k, v) => {
    let nf = { ...f, [k]: v };
    if (k === "endDate" && nf.startDate && v && v < nf.startDate) { showToast("תאריך סיום חייב להיות אחרי תאריך התחלה", "error"); return; }
    if (k === "startDate" && nf.endDate && nf.endDate < v) nf = { ...nf, endDate: "" };
    sF(nf);
    if (k === "destination") {
      clearTimeout(dt.current); seq.current++; wSeq.current++; geoRef.current = null; wTouched.current = true;
      setGeo(null); setActs(null); setActL(false); setW(null); setWL(false); setWE("");
      if (v.trim().length > 2) dt.current = setTimeout(() => doGeo(v.trim()), 800);
    }
    if ((k === "startDate" || k === "endDate") && nf.startDate && nf.destination) setTimeout(() => doW(nf), 300);
  };

  const doGeo = async dest => {
    const my = ++seq.current;
    try {
      const g = await geocode(dest); if (my !== seq.current || !g) return;
      setGeo(g); geoRef.current = g;
      const cur = fRef.current;
      if (cur.startDate) doW(cur, g);
      if (!edit && getApiKey()) {
        setActL(true);
        try { const a = await getActivities(dest, TT.find(t => t.id === cur.type)?.label); if (my === seq.current) setActs(a); } catch (e) { console.warn("Activities:", e.message); }
        if (my === seq.current) setActL(false);
      }
    } catch (e) { console.warn("Geocode:", e.message); }
  };
  const doW = async (nf, g) => {
    const my = ++wSeq.current; wTouched.current = true;
    setWL(true); setWE(""); setW(null);
    try {
      const loc = g || geoRef.current || await geocode(nf.destination);
      if (my !== wSeq.current) return;
      if (!loc) { setWE("לא נמצא מיקום"); setWL(false); return; }
      if (!geoRef.current) { setGeo(loc); geoRef.current = loc; }
      const rg = forecastRange(nf.startDate, nf.endDate);
      if (!rg) { setWE(nf.startDate > new Date().toISOString().slice(0, 10) ? "התחזית תתעדכן אוטומטית כ-16 יום לפני היציאה" : "אין תחזית לתאריכים שעברו"); setWL(false); return; }
      const w = await fetchW(loc.lat, loc.lon, rg.s, rg.e);
      if (my !== wSeq.current) return;
      if (w) setW(w); else setWE("לא ניתן לטעון תחזית");
    } catch (e) { if (my === wSeq.current) setWE("שגיאה: " + e.message); }
    if (my === wSeq.current) setWL(false);
  };

  const addP = () => sF(p => ({ ...p, participants: [...p.participants, blank()] }));
  const updP = (id, k, v) => sF(p => ({ ...p, participants: p.participants.map(x => x.id === id ? { ...x, [k]: v } : x) }));
  const rmP = id => sF(p => ({ ...p, participants: p.participants.filter(x => x.id !== id) }));
  const importG = g => {
    const nm = (g.members || []).filter(m => m.name).map(m => ({ ...m, id: uid() }));
    sF(p => { const ex = p.participants.filter(x => x.name.trim()); const c = [...ex, ...nm.filter(n => !ex.find(e => e.name === n.name))]; return { ...p, participants: c.length ? c : [blank()] }; });
    setShowG(false);
  };

  const newDays = getDays(f.startDate, f.endDate || f.startDate);
  const oldDays = edit ? getDays(trip.startDate, trip.endDate || trip.startDate) : [];
  const daysChanged = edit && oldDays.join() !== newDays.join();
  /* Editing keeps the plan by day number (day 1 stays day 1); places on days that no longer exist become unassigned */
  const dropped = daysChanged ? oldDays.slice(newDays.length).reduce((n, d) => n + (trip.itinerary?.[d]?.placeIds?.length || 0), 0) : 0;
  const ok = f.name.trim() && f.destination.trim() && f.startDate && !busy;

  const submit = async () => {
    if (!ok) return; setBusy(true);
    try {
      const parts = f.participants.map(p => ({ ...p, name: p.name.trim() })).filter((p, i, a) => p.name || a.length === 1);
      const base = { name: f.name.trim(), type: f.type, destination: f.destination.trim(), startDate: f.startDate, endDate: f.endDate, participants: parts.length ? parts : [blank()] };
      const mapsUrl = geo ? `https://www.google.com/maps/search/?api=1&query=${geo.lat},${geo.lon}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(base.destination)}`;
      const tripDays = Math.max(1, newDays.length);

      if (!edit) {
        let gear = (BG[f.type]?.[f.gearLevel] || []).map(g => ({ id: uid(), name: g.n, category: g.c, packed: false, isAI: false, assignee: "" }));
        const tpl = templates.find(t => t.id === tplId);
        (tpl?.items || []).forEach(it => { if (!gear.some(g => g.name === it.name)) gear.push({ id: uid(), name: it.name, category: it.category || "כללי", packed: false, isAI: false, assignee: "" }); });
        base.participants.filter(p => p.isChild && p.age !== "").forEach(p => { gear = [...gear, ...kidGear(p, gear)]; });
        base.participants.filter(p => p.name).forEach(p => { gear = [...gear, ...calcClothing(p, tripDays, f.gearLevel)]; });
        onSubmit({ ...base, id: uid(), gearLevel: f.gearLevel, gear, meals: initMeals(f.startDate, f.endDate || f.startDate), places: [], itinerary: {}, expenses: [], currency: "₪", weather, weatherAt: weather ? Date.now() : null, activities: acts, geo, mapsUrl, ownerUid: user.uid, ownerEmail: user.email, ownerName: user.displayName || "", memberEmails: [user.email], viewerEmails: [], createdAt: new Date().toISOString() });
        return;
      }

      const patch = { ...base };
      if (daysChanged) {
        const itin = {}, meals = {};
        newDays.forEach((d, i) => { const od = oldDays[i]; if (od && trip.itinerary?.[od]) itin[d] = trip.itinerary[od]; meals[d] = (od && trip.meals?.[od]) || emptyMeals(); });
        patch.itinerary = itin; patch.meals = meals;
      }
      /* Participants: new people get clothing (and child gear); removed people's items go back to "everyone" */
      const oldP = trip.participants || [], oldIds = new Set(oldP.map(p => p.id)), keepIds = new Set(base.participants.map(p => p.id));
      let gear = (trip.gear || []).map(g => g.assignee && !keepIds.has(g.assignee) ? { ...g, assignee: "" } : g);
      base.participants.forEach(p => {
        const was = oldP.find(o => o.id === p.id);
        if (was && was.name !== p.name) gear = gear.map(g => g.assignee === p.id && g.category === "ביגוד — " + (was.name || "משתתף") ? { ...g, category: "ביגוד — " + (p.name || "משתתף") } : g);
        if (!oldIds.has(p.id) && p.name) { if (p.isChild && p.age !== "") gear = [...gear, ...kidGear(p, gear)]; gear = [...gear, ...calcClothing(p, tripDays, trip.gearLevel)]; }
      });
      if (JSON.stringify(gear) !== JSON.stringify(trip.gear || [])) patch.gear = gear;
      if (base.destination !== trip.destination) { patch.geo = geo; patch.mapsUrl = mapsUrl; }
      if (wTouched.current) { patch.weather = weather; patch.weatherAt = weather ? Date.now() : null; }
      onSubmit(patch);
    } catch (e) { setBusy(false); showToast("שגיאה בשמירה: " + e.message, "error"); }
  };

  const pick = on => ({ background: on ? "var(--as)" : "var(--s)", borderColor: on ? "var(--a)" : "var(--bd)", color: on ? "var(--a)" : "var(--tm)" });

  return (
    <div>
      <TopBar title={edit ? "עריכת טיול" : "טיול חדש"} onBack={onBack} />
      <div className="field"><label className="lbl" htmlFor="tf-name">שם הטיול</label><input id="tf-name" className="inp" placeholder='למשל: סופ"ש בחרמון' value={f.name} onChange={e => upd("name", e.target.value)} /></div>

      <div className="field"><span className="lbl">סוג טיול</span>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>{TT.map(t => (
          <button key={t.id} className="btn" onClick={() => upd("type", t.id)} aria-pressed={f.type === t.id} style={{ flexDirection: "column", gap: 4, padding: "14px 8px", fontSize: 12, borderRadius: 12, ...pick(f.type === t.id) }}><span style={{ fontSize: 24 }}>{t.icon}</span>{t.label}</button>))}</div>
        {edit && f.type !== trip.type && <p className="muted small" style={{ marginTop: 6 }}>רשימת הציוד הקיימת לא תשתנה</p>}
      </div>

      <div className="field">
        <label className="lbl" htmlFor="tf-dest">יעד</label>
        <input id="tf-dest" className="inp" placeholder="לאן נוסעים?" value={f.destination} onChange={e => upd("destination", e.target.value)} />
        {geo && (<div className="card fadeIn" style={{ padding: 12, marginTop: 6 }}>
          <div className="row"><I n="map" s={18} /><span className="grow" style={{ fontSize: 14, fontWeight: 600 }}>{geo.name}{geo.country ? `, ${geo.country}` : ""}</span>
            <a className="linkbtn" href={`https://www.google.com/maps/search/?api=1&query=${geo.lat},${geo.lon}`} target="_blank" rel="noopener">פתח במפות</a></div>
          {actL && <div className="row muted" style={{ fontSize: 13, marginTop: 8 }}><Spin /> מחפש פעילויות...</div>}
          {acts?.length > 0 && (<div style={{ marginTop: 8 }}><p style={{ fontSize: 12, fontWeight: 600, color: "var(--o)", marginBottom: 4 }}>🎯 פעילויות מומלצות:</p>{acts.map((a, i) => (
            <div key={i} style={{ padding: "6px 0", borderBottom: i < acts.length - 1 ? "1px solid var(--bd)" : "none" }}><span style={{ fontSize: 13, fontWeight: 600 }}>{a.name}</span> <span className="badge past">{a.type}</span><p className="muted small" style={{ marginTop: 2 }}>{a.description}</p></div>))}</div>)}
        </div>)}
      </div>

      <div className="row" style={{ gap: 12, alignItems: "flex-start" }}>
        <div className="grow field" style={{ marginBottom: 8 }}><label className="lbl" htmlFor="tf-s">מתאריך</label><input id="tf-s" className="inp" type="date" value={f.startDate} onChange={e => upd("startDate", e.target.value)} /></div>
        <div className="grow field" style={{ marginBottom: 8 }}><label className="lbl" htmlFor="tf-e">עד תאריך</label><input id="tf-e" className="inp" type="date" min={f.startDate} value={f.endDate} onChange={e => upd("endDate", e.target.value)} /></div>
      </div>
      {f.startDate && <p className="muted small" style={{ marginBottom: 8 }}>{newDays.length === 1 ? "טיול של יום אחד" : `${newDays.length} ימים`}{daysChanged && " · התכנון נשמר לפי מספר היום (יום 1 נשאר יום 1)"}</p>}
      {dropped > 0 && <div className="banner">⚠️ {dropped} מקומות משובצים לימים שיוסרו — הם יחזרו לרשימת "לא משובצים"</div>}
      {(wL || weather || wE) && (<div className="fadeIn" style={{ background: "var(--ss)", border: "1px solid var(--sk)", borderRadius: 12, padding: 12, marginBottom: 16 }}>
        {wL && <div className="row" style={{ fontSize: 13, color: "var(--sk)" }}><Spin /> טוען תחזית...</div>}
        {wE && <p style={{ fontSize: 12, color: "var(--am)" }}>🌤️ {wE}</p>}
        {weather && (<div><div className="wx">{weather.map((d, i) => (
          <div key={i} style={{ minWidth: 74, background: "var(--s)", borderRadius: 10, padding: "8px 6px" }}><div className="muted" style={{ fontSize: 10 }}>{fmtD(d.date, { weekday: "short", day: "numeric", month: "numeric" })}</div><div style={{ fontSize: 20, margin: "4px 0" }}>{(WMO[d.code] || "🌡️").split(" ")[0]}</div><div style={{ fontSize: 13, fontWeight: 600 }}>{Math.round(d.mn)}°–{Math.round(d.mx)}°</div>{d.rain > 0 && <div style={{ fontSize: 10, color: "var(--sk)" }}>💧{d.rain}מ"מ</div>}</div>))}</div>
          <p className="muted center" style={{ fontSize: 11, marginTop: 6 }}>{wSum(weather)}</p></div>)}
      </div>)}

      {!edit && (<div className="field" style={{ marginTop: 10 }}><span className="lbl">רמת ציוד</span>
        <div className="row">{GL.map(g => (
          <button key={g.id} className="btn grow" onClick={() => upd("gearLevel", g.id)} aria-pressed={f.gearLevel === g.id} style={{ flexDirection: "column", gap: 4, padding: "12px 6px", borderRadius: 12, whiteSpace: "normal", ...pick(f.gearLevel === g.id) }}><span style={{ fontSize: 22 }}>{g.icon}</span><span style={{ fontSize: 13 }}>{g.label}</span><span style={{ fontSize: 10, fontWeight: 400 }}>{g.d}</span></button>))}</div>
        {templates.length > 0 && (<div style={{ marginTop: 10 }}><label className="lbl" htmlFor="tf-tpl">הוסף גם תבנית ציוד אישית</label>
          <select id="tf-tpl" className="inp" value={tplId} onChange={e => setTplId(e.target.value)}><option value="">ללא</option>{templates.map(t => <option key={t.id} value={t.id}>{t.name} ({t.items?.length || 0} פריטים)</option>)}</select></div>)}
      </div>)}

      <div className="field" style={{ marginTop: 10 }}>
        <span className="lbl">משתתפים</span>
        {groups.length > 0 && (<div style={{ marginBottom: 10 }}>
          <button className="btn t-o block" onClick={() => setShowG(!showG)} aria-expanded={showG}><I n="dl" s={16} />ייבא מקבוצה</button>
          {showG && (<div className="card fadeIn" style={{ padding: 0, marginTop: 6, overflow: "hidden" }}>{groups.map(g => (
            <button key={g.id} className="menu-item" style={{ padding: "12px 14px" }} onClick={() => importG(g)}><span style={{ fontSize: 22 }}>{g.icon || "👥"}</span><div className="grow"><div style={{ fontWeight: 600 }}>{g.name}</div><div className="muted" style={{ fontSize: 11 }}>{g.members?.filter(m => m.name).map(m => m.name).join(", ")}</div></div></button>))}</div>)}
        </div>)}
        {f.participants.map((p, i) => (<div key={p.id} className="row" style={{ marginBottom: 8 }}>
          <input className="inp grow" aria-label={`שם משתתף ${i + 1}`} placeholder={`משתתף ${i + 1}`} value={p.name} onChange={e => updP(p.id, "name", e.target.value)} />
          <label className="row muted" style={{ gap: 4, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}><input type="checkbox" checked={!!p.isChild} onChange={e => updP(p.id, "isChild", e.target.checked)} />ילד/ה</label>
          {p.isChild && <input className="inp" style={{ width: 62, padding: "10px 8px" }} type="number" aria-label="גיל" placeholder="גיל" min="0" max="17" value={p.age} onChange={e => updP(p.id, "age", e.target.value)} />}
          {f.participants.length > 1 && <button className="btn ghost sm icon" onClick={() => rmP(p.id)} aria-label="הסר משתתף" style={{ color: "var(--r)" }}><I n="x" s={16} /></button>}
        </div>))}
        <button className="btn sm" onClick={addP} style={{ color: "var(--a)" }}><I n="plus" s={14} />הוסף משתתף</button>
        {edit && <p className="muted small" style={{ marginTop: 8 }}>משתתף חדש יקבל פריטי ביגוד ברשימת הציוד. פריטים של משתתף שהוסר יעברו ל"כולם".</p>}
      </div>

      <button className="btn primary lg block" onClick={submit} disabled={!ok}>{edit ? "💾 שמור שינויים" : "🚀 צור טיול"}</button>
    </div>
  );
}
