import { useState } from "react";
import { MEALS, MEAL_NAMES, MEAL_PRESETS } from "../lib/constants";
import { fmtD, getDays } from "../lib/utils";

export default function FoodTab({ trip, sv }) {
  /* `cell` is the meal being edited ("<day><meal>", or with "_area" while choosing a restaurant area); `txt` is its draft text */
  const [cell, setCell] = useState(null);
  const [txt, setTxt] = useState("");
  const days = getDays(trip.startDate, trip.endDate || trip.startDate);
  const meals = trip.meals || {};
  const setMeal = (day, meal, type, custom = "", area = "") => sv({ meals: { ...meals, [day]: { ...(meals[day] || {}), [meal]: { type, custom, area } } } });
  const done = () => { setCell(null); setTxt(""); };
  const filled = days.reduce((n, d) => n + MEALS.filter(m => meals[d]?.[m]?.type).length, 0);
  const mapsLink = area => `https://www.google.com/maps/search/${encodeURIComponent("מסעדות " + (area || trip.destination))}`;

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}><span style={{ fontSize: 14, fontWeight: 600 }}>🍽️ תכנון ארוחות</span><span className="muted small">{filled}/{days.length * 3} מתוכנן</span></div>
      {days.map((day, di) => (
        <div key={day} className="card fadeIn" style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--a)", marginBottom: 10 }}>יום {di + 1} · {fmtD(day, { weekday: "long", day: "numeric", month: "numeric" })}</div>
          {MEALS.map(meal => {
            const cur = meals[day]?.[meal] || { type: "", custom: "", area: "" };
            const preset = MEAL_PRESETS.find(p => p.id === cur.type);
            const key = day + meal, editing = cell === key, areaEdit = cell === key + "_area";
            const saveArea = () => { setMeal(day, meal, "restaurant", "", txt.trim() || trip.destination); done(); };
            const saveCustom = () => { if (!txt.trim()) return; setMeal(day, meal, "custom", txt.trim()); done(); };
            return (
              <div key={meal} style={{ marginBottom: 10 }}>
                <div className="muted" style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>{MEAL_NAMES[meal]}</div>
                {!editing && cur.type ? (<div>
                  <button className="menu-item" style={{ padding: "8px 12px", fontSize: 14, background: cur.type === "skip" ? "transparent" : "var(--s2)", borderRadius: 10, border: "1px solid var(--bd)", gap: 8 }} onClick={() => { setCell(key); setTxt(cur.custom); }}>
                    <span style={{ fontSize: 18 }}>{preset?.icon || "✏️"}</span>
                    <span className="grow">{cur.type === "custom" ? cur.custom : preset?.label}{cur.type === "restaurant" && cur.area ? ` (${cur.area})` : ""}</span>
                    <span className="muted" style={{ fontSize: 11 }}>שנה</span>
                  </button>
                  {cur.type === "restaurant" && !areaEdit && (<div className="row" style={{ gap: 6, marginTop: 4 }}>
                    <a className="btn sm t-a" href={mapsLink(cur.area)} target="_blank" rel="noopener">📍 מסעדות ב{cur.area || trip.destination}</a>
                    <button className="btn sm" onClick={() => { setCell(key + "_area"); setTxt(cur.area || trip.destination); }}>שנה אזור</button>
                  </div>)}
                  {areaEdit && (<div className="row fadeIn" style={{ gap: 6, marginTop: 6 }}>
                    <input className="inp grow" style={{ fontSize: 13 }} aria-label="אזור המסעדה" placeholder="באיזה אזור?" value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === "Enter" && saveArea()} autoFocus />
                    <button className="btn primary" onClick={saveArea} aria-label="שמור אזור">✓</button>
                    <button className="btn" onClick={done} aria-label="ביטול">✕</button>
                  </div>)}
                </div>) : (<div>
                  <div className="chips wrap" style={{ marginBottom: 6 }}>{MEAL_PRESETS.map(p => (
                    <button key={p.id} className={"chip sq" + (cur.type === p.id ? " on" : "")} aria-pressed={cur.type === p.id} onClick={() => {
                      /* Choosing "restaurant" saves it and goes straight to picking the area */
                      if (p.id === "restaurant") { const area = cur.area || trip.destination; setMeal(day, meal, "restaurant", "", area); setTxt(area); setCell(key + "_area"); }
                      else { setMeal(day, meal, p.id); done(); }
                    }}>{p.icon} {p.label}</button>))}</div>
                  <div className="row" style={{ gap: 6 }}>
                    <input className="inp grow" style={{ fontSize: 13 }} aria-label="ארוחה בטקסט חופשי" placeholder="או כתוב משהו אחר..." value={editing ? txt : ""} onChange={e => { setTxt(e.target.value); setCell(key); }} onKeyDown={e => e.key === "Enter" && saveCustom()} />
                    {editing && txt.trim() && <button className="btn primary" onClick={saveCustom} aria-label="שמור">✓</button>}
                  </div>
                  {editing && cur.type && (<div className="row" style={{ gap: 14, marginTop: 4 }}>
                    <button className="linkbtn" style={{ color: "var(--tm)" }} onClick={done}>ביטול</button>
                    <button className="linkbtn" style={{ color: "var(--r)" }} onClick={() => { setMeal(day, meal, ""); done(); }}>נקה ארוחה</button>
                  </div>)}
                </div>)}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
