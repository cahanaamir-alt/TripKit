import { useEffect, useRef, useState } from "react";
import { ACCOM_PRESETS, DAY_COLORS, DURATIONS, MEAL_PRESETS, TRANSPORT_MODES } from "../lib/constants";
import { fetchRoute, geocode, searchPlaces } from "../lib/api";
import { addMin, fmtD, fmtDur, fmtKm, getDays, gmapsDirections, hasGeo, haversine, optimizeRoute, uid } from "../lib/utils";
import { I, Sheet, Spin, showToast } from "../components/ui";
import MapView from "../components/MapView";

const EMPTY_DAY = { placeIds: [], accom: { type: "", name: "" }, transport: "car" };
const ROUTED = ["car", "walking"]; /* transport modes we can get real road distances for */

/* Pointer-based drag-to-reorder for a vertical list (works with touch and mouse).
   The handle element must have touch-action:none so the browser doesn't scroll instead. */
function useReorder(ids, onDone) {
  const [drag, setDrag] = useState(null);
  const els = useRef({}), live = useRef(null);
  const start = (e, id) => {
    e.preventDefault(); e.stopPropagation();
    const rects = ids.map(i => els.current[i].getBoundingClientRect());
    const from = ids.indexOf(id), y0 = e.clientY, step = rects[from].height + 4;
    const move = ev => {
      const dy = ev.clientY - y0, mid = rects[from].top + rects[from].height / 2 + dy;
      let to = from;
      rects.forEach((r, i) => { const c = r.top + r.height / 2; if (i < from && mid < c) to = Math.min(to, i); if (i > from && mid > c) to = Math.max(to, i); });
      live.current = { id, from, to, dy, step }; setDrag(live.current);
    };
    const end = () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end);
      const d = live.current; live.current = null; setDrag(null);
      if (d && d.to !== d.from) { const a = [...ids]; a.splice(d.to, 0, a.splice(d.from, 1)[0]); onDone(a); }
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
    live.current = { id, from, to: from, dy: 0, step }; setDrag(live.current);
  };
  const style = id => {
    if (!drag) return undefined;
    const i = ids.indexOf(id);
    if (id === drag.id) return { transform: `translateY(${drag.dy}px)` };
    if (drag.from < i && i <= drag.to) return { transform: `translateY(${-drag.step}px)` };
    if (drag.to <= i && i < drag.from) return { transform: `translateY(${drag.step}px)` };
    return undefined;
  };
  return { drag, start, style, setEl: id => el => { if (el) els.current[id] = el; } };
}

/* Accommodation name is typed locally and saved on blur, instead of writing to the cloud on every keystroke */
function AccomName({ value, onSave }) {
  const [v, setV] = useState(value || "");
  useEffect(() => setV(value || ""), [value]);
  return <input className="inp" style={{ marginTop: 6, fontSize: 13, padding: "8px 12px" }} aria-label="שם מקום הלינה" placeholder="שם המקום..." value={v} onChange={e => setV(e.target.value)} onClick={e => e.stopPropagation()} onBlur={() => v !== (value || "") && onSave(v)} onKeyDown={e => e.key === "Enter" && e.target.blur()} />;
}

function PlaceSheet({ place, day, days, onSave, onMove, onDelete, onClose }) {
  const [f, sF] = useState({ name: place.name, time: place.time || "", dur: place.dur || 0, note: place.note || "" });
  const [toDay, setToDay] = useState(day || "");
  const save = () => {
    if (!f.name.trim()) return;
    onSave({ name: f.name.trim(), time: f.time, dur: f.dur, note: f.note.trim() });
    if (toDay !== (day || "")) onMove(toDay);
    onClose();
  };
  return (
    <Sheet title="📍 פרטי מקום" onClose={onClose}>
      <div className="field"><label className="lbl" htmlFor="pl-name">שם</label><input id="pl-name" className="inp" value={f.name} onChange={e => sF({ ...f, name: e.target.value })} /></div>
      <div className="row" style={{ alignItems: "flex-start", gap: 12 }}>
        <div className="field" style={{ width: 130 }}><label className="lbl" htmlFor="pl-time">שעת הגעה</label><input id="pl-time" className="inp" type="time" value={f.time} onChange={e => sF({ ...f, time: e.target.value })} /></div>
        <div className="field grow"><label className="lbl" htmlFor="pl-day">יום</label>
          <select id="pl-day" className="inp" value={toDay} onChange={e => setToDay(e.target.value)}><option value="">לא משובץ</option>{days.map((d, i) => <option key={d} value={d}>יום {i + 1} — {fmtD(d, { weekday: "short", day: "numeric", month: "numeric" })}</option>)}</select></div>
      </div>
      <div className="field"><span className="lbl">משך שהייה</span>
        <div className="chips wrap">{DURATIONS.map(m => <button key={m} className={"chip sq" + (f.dur === m ? " on" : "")} aria-pressed={f.dur === m} onClick={() => sF({ ...f, dur: f.dur === m ? 0 : m })}>{fmtDur(m)}</button>)}</div></div>
      <div className="field"><label className="lbl" htmlFor="pl-note">הערה</label><input id="pl-note" className="inp" placeholder="כרטיסים, שעות פתיחה, טיפ..." value={f.note} onChange={e => sF({ ...f, note: e.target.value })} /></div>
      {!hasGeo(place) && <div className="banner">⚠️ למקום הזה אין מיקום במפה, ולכן הוא לא נכלל בחישוב המרחקים</div>}
      <div className="row">
        <button className="btn primary grow" onClick={save}>שמור</button>
        <a className="btn" target="_blank" rel="noopener" href={hasGeo(place) ? `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lon}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name)}`}>🗺️ מפות</a>
        <button className="btn t-r icon" aria-label="מחק מקום" onClick={() => { onDelete(); onClose(); }}><I n="trash" s={16} /></button>
      </div>
    </Sheet>
  );
}

function DayPlaces({ rows, color, legs, sched, onReorder, onOpen }) {
  const ids = rows.map(p => p.id);
  const { drag, start, style, setEl } = useReorder(ids, onReorder);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 8 }}>
      {rows.map((p, pi) => (
        <div key={p.id} ref={setEl(p.id)} style={style(p.id)} className={"dragwrap" + (drag?.id === p.id ? " dragging" : "")}>
          {legs[pi] && !drag && <div className="leg">↓ {fmtKm(legs[pi].km)}{legs[pi].min != null ? ` · ${fmtDur(legs[pi].min)}` : " (קו אווירי)"}</div>}
          <div className="place-row" onClick={e => { e.stopPropagation(); onOpen(p.id); }}>
            <span className="drag" role="button" aria-label={`גרור כדי לשנות את הסדר של ${p.name}`} onPointerDown={e => start(e, p.id)} onClick={e => e.stopPropagation()}>⠿</span>
            <span style={{ fontSize: 12, fontWeight: 700, color, width: 16, textAlign: "center" }}>{pi + 1}</span>
            <div className="grow clickable">
              <div style={{ fontSize: 14 }}>{!hasGeo(p) && "⚠️ "}{p.name}</div>
              {(sched[pi].start || p.dur || p.note) && <div className="muted" style={{ fontSize: 11, marginTop: 1 }}>
                {sched[pi].start && <bdi dir="ltr" title={sched[pi].est ? "שעה משוערת" : undefined} style={sched[pi].est ? undefined : { color: "var(--a)", fontWeight: 600 }}>{sched[pi].est ? "~" : ""}{sched[pi].start}{p.dur ? "–" + addMin(sched[pi].start, p.dur) : ""}</bdi>}
                {!sched[pi].start && p.dur ? fmtDur(p.dur) : ""}{p.note ? `${sched[pi].start || p.dur ? " · " : ""}${p.note}` : ""}
              </div>}
            </div>
            <span className="muted" style={{ fontSize: 16 }} aria-hidden="true">‹</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function RouteTab({ trip, sv, canEdit }) {
  const [newPlace, setNP] = useState("");
  const [sugg, setSugg] = useState([]);
  const [busy, setBusy] = useState(false);
  const [assignMode, setAM] = useState(null);
  const [showMap, setShowMap] = useState(true);
  const [editId, setEditId] = useState(null);
  const [routes, setRoutes] = useState({});
  const timer = useRef(null), seq = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const days = getDays(trip.startDate, trip.endDate || trip.startDate);
  const places = trip.places || [], itin = trip.itinerary || {}, meals = trip.meals || {};
  const dayOf = d => itin[d] || EMPTY_DAY;
  const rowsOf = d => (dayOf(d).placeIds || []).map(id => places.find(p => p.id === id)).filter(Boolean);
  const modeOf = d => dayOf(d).transport || "car";
  const assigned = new Set(days.flatMap(d => dayOf(d).placeIds || []));
  const unassigned = places.filter(p => !assigned.has(p.id));

  /* ----- Real road distances: one routing request per day, re-fetched only when that day's ordered points or transport change ----- */
  const routeKey = d => { const pts = rowsOf(d).filter(hasGeo); return pts.length > 1 && ROUTED.includes(modeOf(d)) ? modeOf(d) + "|" + pts.map(p => p.lat + "," + p.lon).join(";") : ""; };
  const sig = days.map(routeKey).join("#");
  useEffect(() => {
    let alive = true;
    days.forEach(d => {
      const key = routeKey(d);
      if (!key || routes[d]?.key === key) return;
      fetchRoute(rowsOf(d).filter(hasGeo), modeOf(d)).then(r => { if (alive) setRoutes(p => ({ ...p, [d]: { key, ...r } })); }).catch(e => console.warn("Route:", e.message));
    });
    return () => { alive = false; };
  }, [sig]);

  /* Per-day numbers: real route when we have one, straight-line otherwise */
  const statsOf = d => {
    const rows = rowsOf(d), geo = rows.filter(hasGeo), key = routeKey(d);
    const rt = key && routes[d]?.key === key ? routes[d] : null;
    const air = geo.slice(1).map((p, i) => ({ km: haversine(geo[i], p), min: null }));
    const legList = rt ? rt.legs : air;
    let gi = -1;
    const legs = rows.map(p => { if (!hasGeo(p)) return null; gi++; return gi > 0 ? legList[gi - 1] : null; });
    /* Arrival times: a place with a set time anchors the day; the following ones are estimated from stay + travel time */
    let end = null;
    const sched = rows.map((p, pi) => {
      let startT = p.time || null, est = false;
      if (!startT && end != null) { startT = addMin(end, legs[pi]?.min || 0); est = true; }
      if (startT) end = addMin(startT, p.dur || 0);
      return { start: startT, est };
    });
    return { rows, geo, legs, sched, real: !!rt, line: rt?.line, km: legList.reduce((s, l) => s + l.km, 0), min: rt ? rt.min : null };
  };
  const stats = Object.fromEntries(days.map(d => [d, statsOf(d)]));
  const totalKm = days.reduce((s, d) => s + stats[d].km, 0);

  /* ----- Mutations ----- */
  const setDay = (d, patch) => sv({ itinerary: { ...itin, [d]: { ...dayOf(d), ...patch } } });
  const addPlaces = list => sv({ places: [...places, ...list] });
  const updPlace = (id, patch) => sv({ places: places.map(p => p.id === id ? { ...p, ...patch } : p) });
  const strip = id => Object.fromEntries(Object.entries(itin).map(([d, v]) => [d, { ...v, placeIds: (v.placeIds || []).filter(x => x !== id) }]));
  const rmPlace = id => sv({ places: places.filter(p => p.id !== id), itinerary: strip(id) });
  const movePlace = (id, toDay) => {
    const next = strip(id);
    if (toDay) next[toDay] = { ...(next[toDay] || EMPTY_DAY), placeIds: [...(next[toDay]?.placeIds || []), id] };
    sv({ itinerary: next });
  };
  const assign = (id, d) => { movePlace(id, d); setAM(null); showToast("✅ שובץ", "success"); };
  /* Reorders only the places that have coordinates; places without a location keep their spot at the end of the day */
  const optimizeDay = d => {
    const rows = rowsOf(d), geo = rows.filter(hasGeo);
    if (geo.length < 3) { showToast("צריך לפחות 3 מקומות עם מיקום כדי לסדר מסלול", "info"); return; }
    setDay(d, { placeIds: [...optimizeRoute(geo), ...rows.filter(p => !hasGeo(p))].map(p => p.id) });
    showToast("🗺️ המסלול סודר לפי קרבה", "success");
  };

  /* ----- Search / add ----- */
  const onType = v => {
    setNP(v); clearTimeout(timer.current);
    const q = v.trim();
    if (q.length < 3) { seq.current++; setSugg([]); setBusy(false); return; }
    timer.current = setTimeout(async () => {
      const my = ++seq.current; setBusy(true);
      const res = await searchPlaces(q).catch(() => []);
      if (my === seq.current) { setSugg(res); setBusy(false); }
    }, 600);
  };
  const reset = () => { seq.current++; clearTimeout(timer.current); setNP(""); setSugg([]); setBusy(false); };
  const pick = s => { addPlaces([{ id: uid(), name: s.name, lat: s.lat ?? null, lon: s.lon ?? null, country: s.display || "" }]); reset(); showToast(`📍 ${s.name} נוסף`, "success"); };
  const addManual = async () => {
    const name = newPlace.trim(); if (!name || busy) return;
    if (sugg.length) { pick(sugg[0]); return; }
    setBusy(true);
    const g = await geocode(name).catch(() => null);
    addPlaces([{ id: uid(), name, lat: g?.lat ?? null, lon: g?.lon ?? null, country: g?.country || "" }]);
    reset(); showToast(g ? `📍 ${name} נוסף` : `📍 ${name} נוסף (ללא מיקום במפה)`, g ? "success" : "info");
  };

  /* Map points in visiting order: day by day (numbered per day), then unassigned places */
  const mapPlaces = [], lines = [];
  days.forEach((d, di) => {
    const color = DAY_COLORS[di % DAY_COLORS.length], st = stats[d];
    st.rows.forEach((p, pi) => { if (hasGeo(p)) mapPlaces.push({ ...p, day: di + 1, ord: pi + 1, color, time: st.sched[pi].start }); });
    if (st.geo.length > 1) lines.push({ color, real: !!st.line, pts: st.line || st.geo.map(p => [p.lat, p.lon]) });
  });
  unassigned.filter(hasGeo).forEach(p => mapPlaces.push({ ...p, day: null }));
  const mealLabel = m => { if (!m?.type) return null; const p = MEAL_PRESETS.find(x => x.id === m.type); return m.type === "custom" ? "✏️ " + m.custom : p ? p.icon + " " + p.label : null; };
  const editing = places.find(p => p.id === editId);
  const editDay = editing && days.find(d => (dayOf(d).placeIds || []).includes(editing.id));

  return (
    <div>
      {places.length === 0 && (<div className="card center" style={{ background: "var(--as)", borderColor: "var(--a)", marginBottom: 14 }}>
        <div style={{ fontSize: 32, marginBottom: 6 }}>🗺️</div>
        <p style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>בונים מסלול ב-3 צעדים</p>
        <p className="muted" style={{ fontSize: 13, lineHeight: 1.9 }}>1️⃣ חפש והוסף מקומות שתרצו לבקר בהם<br />2️⃣ הקש על מקום ואז על יום כדי לשבץ<br />3️⃣ גרור ⠿ לשינוי סדר, או הקש "סדר לפי קרבה"</p>
      </div>)}

      {mapPlaces.length > 0 && (<div style={{ marginBottom: 12 }}>
        {showMap && <MapView places={mapPlaces} lines={lines} />}
        <div className="row wrap" style={{ marginTop: 6, justifyContent: "center", gap: 6 }}>
          <button type="button" className="btn sm" onClick={() => setShowMap(!showMap)}>{showMap ? "הסתר מפה" : `🗺️ הצג מפה (${mapPlaces.length})`}</button>
          {totalKm > 0 && <span className="muted small">📏 {fmtKm(totalKm)} סה"כ</span>}
        </div>
      </div>)}

      <div style={{ marginBottom: 14, position: "relative" }}>
        <div className="row">
          <input className="inp grow" role="combobox" aria-expanded={sugg.length > 0} aria-controls="place-sugg" aria-label="חיפוש מקום" placeholder="🔍 חפש מקום, עיר או אטרקציה..." value={newPlace} onChange={e => onType(e.target.value)} onKeyDown={e => { if (e.key === "Enter") addManual(); if (e.key === "Escape") reset(); }} />
          <button className="btn primary icon" onClick={addManual} disabled={busy && !sugg.length || !newPlace.trim()} aria-label="הוסף מקום">{busy ? <Spin /> : <I n="plus" s={18} />}</button>
        </div>
        {sugg.length > 0 && (<div id="place-sugg" role="listbox" className="card" style={{ position: "absolute", top: "100%", left: 0, right: 0, marginTop: 4, zIndex: 50, padding: 0, overflow: "hidden", boxShadow: "var(--shadow)" }}>
          {sugg.map((s, i) => (<button key={i} role="option" aria-selected="false" className="menu-item" style={{ padding: "10px 14px", fontSize: 13 }} onClick={() => pick(s)}>
            <span>📍</span><div className="grow"><div style={{ fontWeight: 600 }}>{s.name}</div><div className="muted" style={{ fontSize: 11 }}>{s.display}</div></div>
            <span className="badge past">{s.src === "google" ? "Google" : s.src === "ai" ? "AI" : "OSM"}</span>
          </button>))}
        </div>)}
      </div>

      {unassigned.length > 0 && (<div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: "var(--o)", marginBottom: 6 }}>📦 ממתינים לשיבוץ ({unassigned.length}) — הקש על מקום ואז על יום</div>
        <div className="chips wrap">{unassigned.map(p => (
          <button key={p.id} className={"chip sq" + (assignMode === p.id ? " on" : "")} style={{ fontSize: 13, color: assignMode === p.id ? undefined : "var(--t)" }} aria-pressed={assignMode === p.id} onClick={() => setAM(assignMode === p.id ? null : p.id)}>
            {hasGeo(p) ? "📍" : "⚠️"} {p.name}
            <span role="button" tabIndex={0} aria-label={`פרטים על ${p.name}`} className="muted" style={{ padding: "0 4px" }} onClick={e => { e.stopPropagation(); setEditId(p.id); }} onKeyDown={e => { if (e.key === "Enter") { e.stopPropagation(); setEditId(p.id); } }}>⋯</span>
          </button>))}</div>
        {assignMode && <p style={{ fontSize: 12, color: "var(--a)", marginTop: 6, fontWeight: 600 }}>👇 עכשיו הקש על היום הרצוי</p>}
      </div>)}

      {days.map((day, di) => {
        const it = dayOf(day), st = stats[day], color = DAY_COLORS[di % DAY_COLORS.length];
        const dm = meals[day] || {};
        const mealSummary = [mealLabel(dm.breakfast), mealLabel(dm.lunch), mealLabel(dm.dinner)].filter(Boolean);
        return (
          <div key={day} className="card fadeIn" style={{ marginBottom: 10, boxShadow: `inset -4px 0 0 ${color}` /* day colour stripe on the leading (right) edge */, background: assignMode ? "var(--as)" : undefined, borderColor: assignMode ? "var(--a)" : undefined, cursor: assignMode ? "pointer" : "default" }} onClick={() => assignMode && canEdit && assign(assignMode, day)}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color }}>יום {di + 1} · {fmtD(day, { weekday: "long", day: "numeric", month: "numeric" })}</div>
              <div className="row" style={{ gap: 2 }} role="group" aria-label="אמצעי תחבורה">{TRANSPORT_MODES.map(t => (
                <button key={t.id} className={"chip sq" + (modeOf(day) === t.id ? " on" : "")} style={{ padding: "3px 6px", fontSize: 14, background: modeOf(day) === t.id ? undefined : "none", borderColor: modeOf(day) === t.id ? undefined : "transparent" }} title={t.label} aria-label={t.label} aria-pressed={modeOf(day) === t.id} onClick={e => { e.stopPropagation(); setDay(day, { transport: t.id }); }}>{t.icon}</button>))}</div>
            </div>

            {st.rows.length > 0 ? (<>
              <DayPlaces rows={st.rows} color={color} legs={st.legs} sched={st.sched} onReorder={ids => setDay(day, { placeIds: ids })} onOpen={setEditId} />
              <div className="row wrap" style={{ gap: 6 }}>
                {st.geo.length > 2 && <button className="btn sm t-a" onClick={e => { e.stopPropagation(); optimizeDay(day); }}>🔄 סדר לפי קרבה</button>}
                {st.geo.length >= 2 && <a className="btn sm t-a" href={gmapsDirections(st.geo, modeOf(day))} target="_blank" rel="noopener" onClick={e => e.stopPropagation()}>🧭 נווט</a>}
                {st.km > 0 && <span className="muted" style={{ fontSize: 11 }}>📏 {fmtKm(st.km)}{st.min != null ? ` · ${fmtDur(st.min)} ${modeOf(day) === "walking" ? "הליכה" : "נסיעה"}` : " (קו אווירי)"}</span>}
              </div>
            </>) : <div className="center muted" style={{ padding: "10px 0", fontSize: 13 }}>{assignMode ? <span style={{ color: "var(--a)", fontWeight: 600 }}>👆 הקש כאן לשיבוץ</span> : "עדיין אין מקומות ביום הזה"}</div>}

            {mealSummary.length > 0 && <div className="row wrap muted" style={{ borderTop: "1px solid var(--bd)", paddingTop: 6, marginTop: 8, fontSize: 11 }}>{mealSummary.map((m, i) => <span key={i}>{m}</span>)}</div>}

            <div style={{ borderTop: "1px solid var(--bd)", paddingTop: 8, marginTop: 8 }}>
              <div className="muted" style={{ fontSize: 11, fontWeight: 600, marginBottom: 4 }}>🛏️ לינה</div>
              <div className="chips wrap">{ACCOM_PRESETS.map(a => (
                <button key={a.id} className={"chip sq" + (it.accom?.type === a.id ? " on" : "")} style={{ padding: "4px 8px", fontSize: 11 }} aria-pressed={it.accom?.type === a.id} onClick={e => { e.stopPropagation(); setDay(day, { accom: { ...it.accom, type: it.accom?.type === a.id ? "" : a.id } }); }}>{a.icon} {a.label}</button>))}</div>
              {it.accom?.type && it.accom.type !== "none" && <AccomName value={it.accom?.name} onSave={name => setDay(day, { accom: { ...it.accom, name } })} />}
            </div>
          </div>
        );
      })}

      {editing && <PlaceSheet place={editing} day={editDay} days={days} onClose={() => setEditId(null)} onSave={patch => updPlace(editing.id, patch)} onMove={d => movePlace(editing.id, d)} onDelete={() => rmPlace(editing.id)} />}
    </div>
  );
}
