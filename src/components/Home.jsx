import { useState } from "react";
import { TT } from "../lib/constants";
import { getApiKey } from "../lib/api";
import { countdown, fmtRange, todayStr } from "../lib/utils";
import { I } from "./ui";

export function Avatar({ user, sm }) {
  return user.photoURL
    ? <img className={"avatar" + (sm ? " sm" : "")} src={user.photoURL} alt="" referrerPolicy="no-referrer" />
    : <div className={"avatar" + (sm ? " sm" : "")}>{(user.displayName || user.email || "?").trim()[0]}</div>;
}

function TripCard({ t, user, onOpen, onDel }) {
  const ti = TT.find(x => x.id === t.type);
  const gc = t.gear?.length || 0, pc = t.gear?.filter(g => g.packed).length || 0, pr = gc ? Math.round(pc / gc * 100) : 0;
  const shared = t.ownerUid !== user.uid;
  const cd = countdown(t.startDate, t.endDate);
  const spent = (t.expenses || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
  return (
    <div className="card clickable fadeIn" role="button" tabIndex={0} onClick={() => onOpen(t)} onKeyDown={e => e.key === "Enter" && onOpen(t)} style={{ padding: 16, opacity: cd?.tone === "past" ? .75 : 1 }}>
      <div className="row" style={{ gap: 12, marginBottom: 12, alignItems: "flex-start" }}>
        <span style={{ fontSize: 32 }}>{ti?.icon || "🗺️"}</span>
        <div className="grow">
          <h3 style={{ fontSize: 17, fontWeight: 600 }}>{t.name} {shared && <span className="badge">משותף</span>}</h3>
          <p className="muted" style={{ marginTop: 3, fontSize: 13 }}>{t.destination} · {fmtRange(t.startDate, t.endDate)}</p>
          <div className="row wrap" style={{ marginTop: 6, gap: 6 }}>
            {cd && <span className={"badge " + cd.tone}>{cd.txt}</span>}
            {t.weather?.length > 0 && cd?.tone !== "past" && <span style={{ fontSize: 11, color: "var(--sk)" }}>🌡️ {Math.round(Math.min(...t.weather.map(w => w.mn)))}°–{Math.round(Math.max(...t.weather.map(w => w.mx)))}°</span>}
          </div>
        </div>
        {!shared && <button className="btn ghost icon" onClick={e => { e.stopPropagation(); onDel(t); }} aria-label="מחק טיול" style={{ color: "var(--tm)" }}><I n="trash" s={16} /></button>}
      </div>
      <div className="progress" style={{ height: 4 }}><div style={{ width: `${pr}%`, background: pr === 100 ? "var(--g)" : "var(--am)" }} /></div>
      <div className="row muted" style={{ gap: 14, marginTop: 10, fontSize: 12 }}>
        <span>👥 {t.participants?.length || 0}</span><span>🎒 {pc}/{gc}</span>
        {(t.places?.length || 0) > 0 && <span>📍 {t.places.length}</span>}
        {spent > 0 && <span>💰 {Math.round(spent).toLocaleString("he")} {t.currency || "₪"}</span>}
        {t.memberEmails?.length > 1 && <span>🔗 {t.memberEmails.length}</span>}
      </div>
    </div>
  );
}

export default function Home({ user, trips, onOpen, onDel, onCreate, onGroups, onSettings }) {
  const hasKey = !!getApiKey();
  const [showPast, setShowPast] = useState(false);
  const today = todayStr();
  const isUp = t => (t.endDate || t.startDate || "") >= today;
  const upcoming = trips.filter(isUp).sort((a, b) => (a.startDate || "").localeCompare(b.startDate || ""));
  const past = trips.filter(t => !isUp(t)).sort((a, b) => (b.startDate || "").localeCompare(a.startDate || ""));
  const first = (user.displayName || "").split(" ")[0];
  return (
    <div>
      <div className="row" style={{ padding: "16px 0 8px", gap: 10 }}>
        <Avatar user={user} />
        <div className="grow"><div style={{ fontSize: 16, fontWeight: 700 }}>{first ? `שלום, ${first} 👋` : "TripKit"}</div><div className="muted" style={{ fontSize: 12 }}>{upcoming.length ? `${upcoming.length} טיולים בתכנון` : "לאן הטיול הבא?"}</div></div>
        <button className="btn icon" onClick={onGroups} aria-label="ניהול קבוצות" title="קבוצות"><I n="users" s={18} /></button>
        <button className="btn icon" onClick={onSettings} aria-label="הגדרות" title="הגדרות" style={hasKey ? {} : { borderColor: "var(--o)", color: "var(--o)", background: "var(--os)" }}><I n="gear" s={18} /></button>
      </div>
      {!hasKey && <div className="banner clickable" role="button" tabIndex={0} onClick={onSettings} onKeyDown={e => e.key === "Enter" && onSettings()}>✨ הוסף מפתח Gemini בהגדרות כדי לקבל המלצות AI לציוד ולפעילויות</div>}

      {trips.length === 0 ? (
        <div className="card empty" style={{ marginTop: 16 }}>
          <div className="big">🏔️</div>
          <p style={{ fontSize: 18, fontWeight: 600, color: "var(--t)", marginBottom: 4 }}>אין טיולים עדיין</p>
          <p style={{ fontSize: 13, marginBottom: 16 }}>צור טיול, הוסף מקומות, וקבל רשימת ציוד מוכנה</p>
          <button className="btn primary" onClick={onCreate}><I n="plus" s={16} />טיול ראשון</button>
        </div>
      ) : (<>
        {upcoming.length > 0 && <div className="section-title">🧳 קרובים ומתקיימים</div>}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>{upcoming.map(t => <TripCard key={t.id} t={t} user={user} onOpen={onOpen} onDel={onDel} />)}</div>
        {past.length > 0 && <>
          <button className="section-title clickable" onClick={() => setShowPast(!showPast)} style={{ background: "none", border: "none", width: "100%" }} aria-expanded={showPast || !upcoming.length}>
            📁 טיולים שהסתיימו ({past.length}) {upcoming.length > 0 && <span style={{ marginRight: "auto" }}>{showPast ? "▲" : "▼"}</span>}
          </button>
          {(showPast || !upcoming.length) && <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>{past.map(t => <TripCard key={t.id} t={t} user={user} onOpen={onOpen} onDel={onDel} />)}</div>}
        </>}
      </>)}
      {trips.length > 0 && <button className="fab" onClick={onCreate} aria-label="צור טיול חדש"><I n="plus" s={22} />טיול חדש</button>}
    </div>
  );
}
