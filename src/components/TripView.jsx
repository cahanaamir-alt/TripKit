import { useEffect, useRef, useState } from "react";
import { db, FieldValue } from "@backend";
import { TT, WMO } from "../lib/constants";
import { geocode, fetchW, forecastRange, syncToCalendar } from "../lib/api";
import { countdown, fmtD, fmtRange } from "../lib/utils";
import { BigSpin, I, Sheet, Spin, TopBar, showToast } from "./ui";
import ShareSheet from "./ShareSheet";
import RouteTab from "../tabs/RouteTab";
import GearTab from "../tabs/GearTab";
import FoodTab from "../tabs/FoodTab";
import BudgetTab from "../tabs/BudgetTab";
import PeopleTab from "../tabs/PeopleTab";
import ActsTab from "../tabs/ActsTab";

const WEATHER_TTL = 6 * 36e5; /* refresh the stored forecast at most every 6 hours */

export default function TripView({ user, tripId, tab, setTab, templates, saveTpl, delTpl, ask, onBack, onGone, onEdit }) {
  const [trip, setTrip] = useState(null);
  const [menu, setMenu] = useState(false);
  const [share, setShare] = useState(false);
  const [calL, setCalL] = useState(false);
  const [wL, setWL] = useState(false);
  const [localW, setLocalW] = useState(null);
  const ref = db.collection("trips").doc(tripId);
  /* `bye` holds the farewell message when we delete/leave on purpose, so losing the document isn't reported as an error */
  const gone = useRef(false), bye = useRef(""), wChecked = useRef(false);
  const exit = fallback => { if (gone.current) return; gone.current = true; showToast(bye.current || fallback, bye.current ? "success" : "error"); onGone(); };

  useEffect(() => ref.onSnapshot(
    snap => { if (snap.exists) setTrip({ id: snap.id, ...snap.data() }); else if (!snap.metadata.fromCache) exit("הטיול נמחק או שאינו זמין עוד"); },
    err => { console.error(err); exit("אין גישה לטיול הזה"); }), [tripId]);

  const loaded = !!trip;
  const isOwner = loaded && trip.ownerUid === user.uid;
  const canEdit = loaded && (isOwner || !(trip.viewerEmails || []).includes(user.email));

  /* Save only the given top-level fields, so two people editing different parts
     of a shared trip (e.g. gear vs. meals) don't overwrite each other's work. */
  const sv = patch => {
    if (!canEdit) { showToast("👁️ יש לך הרשאת צפייה בלבד", "info"); return; }
    ref.update(patch).catch(e => { console.error(e); showToast("שגיאה בשמירה: " + (e.code || e.message), "error"); });
  };

  /* The forecast only exists ~16 days ahead, so a trip planned earlier has none (or a stale one).
     Refresh it when the trip is opened and the dates are inside the forecast window. */
  const refreshWeather = async manual => {
    const rg = forecastRange(trip.startDate, trip.endDate);
    if (!rg) { if (manual) showToast("אין תחזית זמינה לתאריכי הטיול (עד 16 יום קדימה)", "info"); return; }
    if (!manual && trip.weather?.length && trip.weatherAt && Date.now() - trip.weatherAt < WEATHER_TTL) return;
    if (!navigator.onLine) { if (manual) showToast("אין חיבור לאינטרנט", "error"); return; }
    setWL(true);
    try {
      const geo = trip.geo || await geocode(trip.destination);
      if (!geo) throw new Error("לא נמצא מיקום ליעד");
      const w = await fetchW(geo.lat, geo.lon, rg.s, rg.e);
      if (!w) throw new Error("השירות לא החזיר תחזית");
      if (canEdit) await ref.update({ weather: w, weatherAt: Date.now(), ...(trip.geo ? {} : { geo }) }); else setLocalW(w);
      if (manual) showToast("🌤️ התחזית עודכנה", "success");
    } catch (e) { console.warn("Weather:", e); if (manual) showToast("לא ניתן לעדכן תחזית: " + (e.code || e.message), "error"); }
    setWL(false);
  };
  useEffect(() => { if (!loaded || wChecked.current) return; wChecked.current = true; refreshWeather(false); }, [loaded]);

  if (!trip) return <BigSpin />;
  const ti = TT.find(t => t.id === trip.type);
  const weather = localW || trip.weather || [];
  const cd = countdown(trip.startDate, trip.endDate);
  const gear = trip.gear || [];
  const packed = gear.filter(g => g.packed).length;

  const doCalSync = async () => {
    setMenu(false); setCalL(true);
    try { const n = await syncToCalendar(trip, user.email); showToast(`📅 ${n} ימים סונכרנו ליומן גוגל`, "success"); }
    catch (e) { showToast("שגיאת יומן: " + e.message, "error"); }
    setCalL(false);
  };
  const delTrip = () => { setMenu(false); ask(`למחוק את הטיול "${trip.name}"? הפעולה אינה הפיכה.`, () => { bye.current = "🗑️ הטיול נמחק"; return ref.delete().catch(e => { bye.current = ""; throw e; }); }); };
  const leaveTrip = () => {
    setMenu(false);
    ask(`לעזוב את הטיול "${trip.name}"? כדי לחזור תצטרך הזמנה חדשה.`, () => {
      bye.current = "👋 עזבת את הטיול";
      return ref.update({ memberEmails: FieldValue.arrayRemove(user.email), viewerEmails: FieldValue.arrayRemove(user.email) }).catch(e => { bye.current = ""; throw e; });
    }, "עזוב");
  };

  const TABS = [["route", "🗺️", "מסלול"], ["gear", "🎒", `ציוד ${packed}/${gear.length}`], ["food", "🍽️", "אוכל"], ["budget", "💰", "תקציב"], ["people", "👥", "אנשים"], ["acts", "🎯", "פעילויות"]];
  const tabProps = { trip, sv, canEdit, user };

  return (
    <div>
      <TopBar title={`${ti?.icon || ""} ${trip.name}`} onBack={onBack}>
        <button className="btn ghost icon" onClick={() => setShare(true)} aria-label="שתף טיול" style={{ color: "var(--a)" }}><I n="share" /></button>
        <button className="btn ghost icon" onClick={() => setMenu(true)} aria-label="פעולות נוספות">{calL ? <Spin /> : <I n="more" />}</button>
      </TopBar>

      <div className="card" style={{ padding: 12, marginBottom: 8 }}>
        <div className="row wrap" style={{ gap: 6, fontSize: 13 }}>
          <span>📍 {trip.destination}</span><span className="muted">·</span><span>📅 {fmtRange(trip.startDate, trip.endDate)}</span>
          {cd && <span className={"badge " + cd.tone}>{cd.txt}</span>}
          {!canEdit && <span className="badge past">👁️ צפייה בלבד</span>}
        </div>
        {(weather.length > 0 || wL) && (<div className="row" style={{ marginTop: 10, alignItems: "flex-start" }}>
          <div className="wx grow">{weather.map((d, i) => (
            <div key={i} title={(WMO[d.code] || "").split(" ").slice(1).join(" ")}><div className="muted" style={{ fontSize: 9 }}>{fmtD(d.date, { weekday: "short" })}</div><div style={{ fontSize: 16 }}>{(WMO[d.code] || "🌡️").split(" ")[0]}</div><div style={{ fontSize: 11, fontWeight: 600 }}>{Math.round(d.mn)}°–{Math.round(d.mx)}°</div></div>))}
            {!weather.length && <span className="muted small">טוען תחזית...</span>}
          </div>
          <button className="btn ghost sm icon" onClick={() => refreshWeather(true)} disabled={wL} aria-label="רענן תחזית" style={{ color: "var(--sk)" }}>{wL ? <Spin /> : <I n="refresh" s={15} />}</button>
        </div>)}
      </div>

      <div className="tabs" role="tablist">{TABS.map(([id, ic, label]) => (
        <button key={id} role="tab" aria-selected={tab === id} className={"tab" + (tab === id ? " on" : "")} onClick={() => setTab(id)}><span className="ic">{ic}</span>{label}</button>))}</div>

      {/* A disabled fieldset natively disables every control inside it — that is the whole view-only mode */}
      <fieldset className="ro" disabled={!canEdit}>
        {tab === "route" && <RouteTab {...tabProps} />}
        {tab === "gear" && <GearTab {...tabProps} templates={templates} saveTpl={saveTpl} delTpl={delTpl} weather={weather} />}
        {tab === "food" && <FoodTab {...tabProps} />}
        {tab === "budget" && <BudgetTab {...tabProps} />}
        {tab === "acts" && <ActsTab {...tabProps} goRoute={() => setTab("route")} />}
      </fieldset>
      {tab === "people" && <PeopleTab {...tabProps} isOwner={isOwner} onEdit={onEdit} onShare={() => setShare(true)} />}

      {share && <ShareSheet trip={trip} user={user} isOwner={isOwner} onClose={() => setShare(false)} onLeave={leaveTrip} />}
      {menu && (<Sheet title={trip.name} onClose={() => setMenu(false)}>
        {canEdit && <button className="menu-item" onClick={() => { setMenu(false); onEdit(); }}><I n="edit" s={18} />ערוך פרטי טיול ומשתתפים</button>}
        <button className="menu-item" onClick={doCalSync}><I n="cal" s={18} />סנכרן ליומן Google</button>
        <button className="menu-item" onClick={() => { setMenu(false); refreshWeather(true); }}><I n="refresh" s={18} />רענן תחזית מזג אוויר</button>
        {trip.mapsUrl && <a className="menu-item" href={trip.mapsUrl} target="_blank" rel="noopener" onClick={() => setMenu(false)}><I n="map" s={18} />פתח את היעד ב-Google Maps</a>}
        <button className="menu-item" onClick={() => { setMenu(false); setShare(true); }}><I n="share" s={18} />שיתוף והרשאות</button>
        {isOwner
          ? <button className="menu-item danger" onClick={delTrip}><I n="trash" s={18} />מחק טיול</button>
          : <button className="menu-item danger" onClick={leaveTrip}><I n="logout" s={18} />עזוב את הטיול</button>}
      </Sheet>)}
    </div>
  );
}
