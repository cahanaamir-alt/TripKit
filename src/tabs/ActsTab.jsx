import { useState } from "react";
import { TT } from "../lib/constants";
import { geocode, getActivities, getApiKey } from "../lib/api";
import { uid } from "../lib/utils";
import { Spin, showToast } from "../components/ui";

export default function ActsTab({ trip, sv, goRoute }) {
  const [loading, setL] = useState(false);
  const [adding, setAdding] = useState(null);
  const acts = trip.activities || [], places = trip.places || [];
  const fetchActs = async () => {
    if (!getApiKey()) { showToast("הגדר מפתח Gemini API בהגדרות ⚙️", "error"); return; }
    setL(true);
    try { const a = await getActivities(trip.destination, TT.find(t => t.id === trip.type)?.label); sv({ activities: a }); showToast(`נמצאו ${a.length} פעילויות!`, "success"); }
    catch (e) { showToast("שגיאה: " + e.message, "error"); }
    setL(false);
  };
  const addToRoute = async a => {
    setAdding(a.name);
    const g = await geocode(a.name + " " + trip.destination).catch(() => null);
    sv({ places: [...places, { id: uid(), name: a.name, lat: g?.lat ?? null, lon: g?.lon ?? null, country: g?.country || "", note: a.description || "" }] });
    showToast(g ? `📍 ${a.name} נוסף למסלול` : `📍 ${a.name} נוסף (ללא מיקום במפה)`, g ? "success" : "info");
    setAdding(null);
  };
  return (
    <div>
      <button className="btn t-o block" onClick={fetchActs} disabled={loading} style={{ marginBottom: 14 }}>{loading ? <><Spin /> מחפש פעילויות...</> : <>🎯 {acts.length ? "רענן המלצות AI" : "מצא פעילויות באזור (AI)"}</>}</button>
      {!acts.length && !loading && <div className="empty"><div className="big">🎯</div><p>קבלו רעיונות לאטרקציות ב{trip.destination}, והוסיפו אותן למסלול בלחיצה.</p></div>}
      {acts.map((a, i) => {
        const inRoute = places.some(p => p.name === a.name);
        return (
          <div key={i} className="card" style={{ marginBottom: 8 }}>
            <div className="row wrap"><span style={{ fontSize: 14, fontWeight: 600 }}>{a.name}</span><span className="badge soon">{a.type}</span></div>
            <p className="muted" style={{ fontSize: 13, margin: "6px 0 8px" }}>{a.description}</p>
            <div className="row">
              {inRoute ? <button className="btn sm" onClick={goRoute}>✓ במסלול</button>
                : <button className="btn sm t-a" disabled={adding === a.name} onClick={() => addToRoute(a)}>{adding === a.name ? <Spin /> : "➕"} הוסף למסלול</button>}
              <a className="linkbtn" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.name + " " + trip.destination)}`} target="_blank" rel="noopener">🔍 חפש במפות</a>
            </div>
          </div>
        );
      })}
    </div>
  );
}
