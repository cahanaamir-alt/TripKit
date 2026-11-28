import { PLACES_KEY, G_CLIENT_ID } from "@backend";
import { TT, GL, WMO, MEAL_PRESETS, ACCOM_PRESETS } from "./constants";
import { getDays, todayStr, addDays, addMin } from "./utils";

/* ===== Geocoding (Nominatim) ===== */
export async function geocode(place) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place)}&format=json&limit=1&accept-language=he`);
  if (!r.ok) return null;
  const d = await r.json(); if (!d?.length) return null;
  const parts = d[0].display_name.split(",");
  return { lat: parseFloat(d[0].lat), lon: parseFloat(d[0].lon), name: parts[0].trim(), country: parts[parts.length - 1]?.trim() || "" };
}

/* ===== Weather (Open-Meteo) ===== */
/* Open-Meteo serves today + 15 days. Returns the part of the trip that is inside that window, or null if none is. */
export function forecastRange(s, e) {
  if (!s) return null;
  const t = todayStr(), max = addDays(t, 15), end = e || s;
  if (s > max || end < t) return null;
  return { s, e: end > max ? max : end };
}
export async function fetchW(lat, lon, s, e) {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,weathercode&timezone=auto&start_date=${s}&end_date=${e}`);
  if (!r.ok) return null;
  const d = await r.json(); if (!d.daily) return null;
  return d.daily.time.map((t, i) => ({ date: t, mx: d.daily.temperature_2m_max[i], mn: d.daily.temperature_2m_min[i], rain: d.daily.precipitation_sum[i], wind: d.daily.windspeed_10m_max[i], code: d.daily.weathercode[i] }));
}
export function wSum(w) {
  if (!w?.length) return "";
  const mx = Math.round(w.reduce((s, d) => s + d.mx, 0) / w.length), mn = Math.round(w.reduce((s, d) => s + d.mn, 0) / w.length);
  const rain = Math.round(w.reduce((s, d) => s + d.rain, 0) * 10) / 10, wind = Math.round(Math.max(...w.map(d => d.wind)));
  return `${mn}°-${mx}°C | גשם: ${rain}מ"מ | רוח: עד ${wind} קמ"ש`;
}

/* ===== Real travel distance / time (OSRM, hosted by FOSSGIS) =====
   One request per day covers all legs. Results are cached per ordered list of points. */
const routeCache = new Map();
export function fetchRoute(pts, mode) {
  const prof = mode === "walking" ? "routed-foot" : "routed-car";
  const coords = pts.map(p => p.lon.toFixed(5) + "," + p.lat.toFixed(5)).join(";");
  const key = prof + ":" + coords;
  if (routeCache.has(key)) return routeCache.get(key);
  const p = (async () => {
    const r = await fetch(`https://routing.openstreetmap.de/${prof}/route/v1/driving/${coords}?overview=full&geometries=geojson`);
    if (!r.ok) throw new Error("route " + r.status);
    const d = await r.json(); if (d.code !== "Ok" || !d.routes?.length) throw new Error("route " + d.code);
    const rt = d.routes[0];
    return { km: rt.distance / 1000, min: rt.duration / 60, legs: rt.legs.map(l => ({ km: l.distance / 1000, min: l.duration / 60 })), line: rt.geometry.coordinates.map(([lon, lat]) => [lat, lon]) };
  })();
  routeCache.set(key, p); p.catch(() => routeCache.delete(key));
  return p;
}

/* ===== AI (Gemini) ===== */
export function getApiKey() { return localStorage.getItem("tk_gemini_key") || ""; }
export function setApiKey(k) { localStorage.setItem("tk_gemini_key", k); }
export async function callAI(prompt) {
  const key = getApiKey(); if (!key) throw new Error("NO_KEY");
  const base = "https://generativelanguage.googleapis.com/v1beta/models";
  /* Key goes in a header, not the URL, so it doesn't end up in logs/history */
  const hdr = { "Content-Type": "application/json", "x-goog-api-key": key };
  const keyErr = () => new Error("מפתח ה-API נדחה — בדוק אותו בהגדרות ⚙️");
  /* Errors where trying another model won't help */
  const fatal = e => e.status === 429 ? new Error("חרגת ממכסת הבקשות של Gemini — נסה שוב בעוד דקה") : (e.status === 401 || e.status === 403) ? keyErr() : null;
  async function getModels() {
    let r; try { r = await fetch(base + "?pageSize=200", { headers: hdr }); } catch { throw new Error("אין חיבור לשירות ה-AI — בדוק את החיבור לאינטרנט"); }
    if (r.status === 400 || r.status === 401 || r.status === 403) throw keyErr();
    if (!r.ok) return [];
    const d = await r.json();
    return (d.models || []).filter(m => m.supportedGenerationMethods?.includes("generateContent")).map(m => m.name.replace("models/", "")).filter(n => !/tts|image|embedding|aqa|audio|live|robotics|computer-use/i.test(n));
  }
  async function tryModel(m, p) {
    const r = await fetch(`${base}/${m}:generateContent`, { method: "POST", headers: hdr, body: JSON.stringify({ contents: [{ parts: [{ text: p }] }] }) });
    if (!r.ok) { const e = new Error(`${r.status}`); e.status = r.status; throw e; }
    const d = await r.json(); const t = d.candidates?.[0]?.content?.parts?.map(x => x.text || "").join("") || "";
    if (!t) throw new Error("empty"); return t;
  }
  const cached = localStorage.getItem("tk_gemini_model");
  if (cached) { try { return await tryModel(cached, prompt); } catch (e) { const f = fatal(e); if (f) throw f; localStorage.removeItem("tk_gemini_model"); } }
  /* Find a working model by actually trying each one */
  const all = await getModels();
  const prefer = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-pro", "gemini-1.5-flash", "gemini-1.5-pro", "gemini-pro"];
  const sorted = [...prefer.filter(p => all.includes(p)), ...all.filter(a => !prefer.includes(a))].slice(0, 8);
  for (const m of sorted) {
    try { const res = await tryModel(m, prompt); localStorage.setItem("tk_gemini_model", m); return res; } catch (e) { const f = fatal(e); if (f) throw f; }
  }
  throw new Error("אף מודל Gemini לא עבד. בדוק את מפתח ה-API שלך בהגדרות ⚙️");
}
let _lastAI = 0; const AI_COOLDOWN = 4000;
const cooldown = () => { if (Date.now() - _lastAI < AI_COOLDOWN) throw new Error("נא להמתין מספר שניות בין קריאות AI"); _lastAI = Date.now(); };
/* All AI prompts ask for a JSON array; tolerate markdown fences and stray text around it */
export function safeJSON(text) {
  const t = String(text || "").replace(/```json|```/g, "").trim(); let v = null;
  try { v = JSON.parse(t); } catch { const a = t.indexOf("["), b = t.lastIndexOf("]"); if (a >= 0 && b > a) { try { v = JSON.parse(t.slice(a, b + 1)); } catch { /* fall through */ } } }
  if (!Array.isArray(v)) throw new Error("תשובת AI לא תקינה. נסה שוב.");
  return v;
}
export async function getActivities(dest, type) {
  cooldown();
  const t = await callAI(`אתה מומחה טיולים. עבור "${dest}" (סוג: ${type}), תן 5-8 המלצות פעילויות. החזר JSON בלבד ללא markdown:\n[{"name":"שם","type":"סוג","description":"תיאור קצר בעברית"}]`);
  return safeJSON(t).filter(x => x && x.name);
}
export async function getAIGear(trip, w) {
  cooldown();
  const kids = trip.participants?.filter(p => p.isChild).map(p => `ילד/ה בגיל ${p.age}`).join(", ") || "";
  const ws = w?.length ? `\nמזג אוויר: ${wSum(w)}\nפירוט: ${w.slice(0, 5).map(d => `${d.date}: ${(WMO[d.code] || "").split(" ").slice(1).join(" ")} ${Math.round(d.mn)}°-${Math.round(d.mx)}°C`).join(", ")}` : "";
  const t = await callAI(`מומחה ציוד טיולים.\n- סוג: ${TT.find(t => t.id === trip.type)?.label}\n- יעד: ${trip.destination}\n- תאריכים: ${trip.startDate} עד ${trip.endDate}\n- ${trip.participants?.length || 0} משתתפים${kids ? ` (ילדים: ${kids})` : ""}\n- רמת ציוד: ${GL.find(g => g.id === trip.gearLevel)?.label}${ws}\n\nהמלץ 5-15 פריטים נוספים. JSON בלבד:\n[{"name":"שם","category":"קטגוריה","reason":"סיבה"}]`);
  return safeJSON(t).filter(x => x && x.name);
}

/* ===== Place search — Google Places → Nominatim → Gemini ===== */
export async function searchPlaces(q) {
  if (PLACES_KEY) {
    try {
      const r = await fetch("https://places.googleapis.com/v1/places:searchText", { method: "POST", headers: { "Content-Type": "application/json", "X-Goog-Api-Key": PLACES_KEY, "X-Goog-FieldMask": "places.displayName,places.location,places.formattedAddress,places.types" }, body: JSON.stringify({ textQuery: q, languageCode: "he", maxResultCount: 5 }) });
      if (r.ok) { const d = await r.json(); if (d.places?.length) return d.places.map(p => ({ name: p.displayName?.text || q, display: p.formattedAddress || "", lat: p.location?.latitude ?? null, lon: p.location?.longitude ?? null, src: "google" })); }
    } catch (e) { console.warn("Places API:", e.message); }
  }
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=5&accept-language=he`);
    const d = r.ok ? await r.json() : [];
    if (d.length) return d.map(p => ({ name: p.display_name.split(",")[0].trim(), display: p.display_name.split(",").slice(1, 3).join(",").trim(), lat: parseFloat(p.lat), lon: parseFloat(p.lon), src: "osm" }));
  } catch { /* fall through to AI */ }
  if (getApiKey()) {
    try {
      const t = await callAI(`מצא את המקום "${q}". החזר JSON בלבד ללא markdown:\n[{"name":"שם המקום","address":"כתובת/אזור","lat":0.0,"lon":0.0}]\nאם לא מוכר, החזר מערך ריק []`);
      return safeJSON(t).filter(p => p && p.name).map(p => ({ name: p.name, display: p.address || "", lat: Number(p.lat) || null, lon: Number(p.lon) || null, src: "ai" }));
    } catch { /* nothing found */ }
  }
  return [];
}

/* ===== Google OAuth access token (Google Identity Services) — lasts ~1 hour, so we track expiry and renew on demand ===== */
const G_SCOPE = "email profile https://www.googleapis.com/auth/calendar.events";
export function requestGToken(opts = {}) {
  return new Promise((res, rej) => {
    if (!window.google?.accounts?.oauth2) { rej(new Error(navigator.onLine ? "שירות ההתחברות של Google עדיין נטען — נסה שוב בעוד רגע" : "אין חיבור לאינטרנט")); return; }
    try {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: G_CLIENT_ID, scope: G_SCOPE, ...opts,
        callback: resp => {
          if (resp.error) { rej(new Error(resp.error_description || resp.error)); return; }
          localStorage.setItem("tk_gtoken", resp.access_token);
          localStorage.setItem("tk_gtoken_exp", String(Date.now() + (parseInt(resp.expires_in) || 3600) * 1000));
          res(resp.access_token);
        },
        error_callback: e => rej(new Error(e?.type === "popup_closed" ? "חלון ההתחברות נסגר" : e?.type === "popup_failed_to_open" ? "הדפדפן חסם את חלון ההתחברות — אפשר חלונות קופצים ונסה שוב" : (e?.message || "שגיאת Google"))),
      });
      client.requestAccessToken();
    } catch (e) { rej(e); }
  });
}
export function validGToken() { const t = localStorage.getItem("tk_gtoken"); const exp = parseInt(localStorage.getItem("tk_gtoken_exp") || "0"); return t && exp - Date.now() > 60000 ? t : null; }
export function clearGToken() { localStorage.removeItem("tk_gtoken"); localStorage.removeItem("tk_gtoken_exp"); }

/* ===== Google Calendar sync — one all-day event per trip day.
   The event id is derived from trip+day, so syncing again updates the same events instead of duplicating them. ===== */
const calEventId = (tripId, day) => "tk" + Array.from(String(tripId)).map(ch => ch.charCodeAt(0).toString(16)).join("") + day.replace(/-/g, "");
async function syncOnce(trip, token) {
  const days = getDays(trip.startDate, trip.endDate || trip.startDate);
  const api = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
  const hdr = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const mealTxt = m => m?.type ? (m.type === "custom" ? m.custom : MEAL_PRESETS.find(x => x.id === m.type)?.label || "") : "";
  let synced = 0;
  for (const [di, day] of days.entries()) {
    const itin = trip.itinerary?.[day];
    const dayPlaces = (itin?.placeIds || []).map(id => (trip.places || []).find(p => p.id === id)).filter(Boolean);
    let desc = dayPlaces.map((p, i) => `${i + 1}. ${p.time ? p.time + (p.dur ? "–" + addMin(p.time, p.dur) : "") + " · " : ""}${p.name}${p.note ? " — " + p.note : ""}`).join("\n");
    const ml = [["בוקר", "breakfast"], ["צהריים", "lunch"], ["ערב", "dinner"]].map(([l, k]) => [l, mealTxt(trip.meals?.[day]?.[k])]).filter(x => x[1]).map(x => x.join(": "));
    if (ml.length) desc += "\n\nארוחות:\n" + ml.join("\n");
    if (itin?.accom?.type) { const ac = ACCOM_PRESETS.find(x => x.id === itin.accom.type); desc += `\n\nלינה: ${ac?.icon || ""} ${itin.accom.name || ac?.label || ""}`; }
    const id = calEventId(trip.id, day);
    const event = { id, status: "confirmed", summary: `🧭 ${trip.name} — יום ${di + 1}`, description: desc, start: { date: day }, end: { date: addDays(day, 1) }, location: dayPlaces[0]?.name || trip.destination };
    let r = await fetch(api, { method: "POST", headers: hdr, body: JSON.stringify(event) });
    if (r.status === 409) r = await fetch(api + "/" + id, { method: "PUT", headers: hdr, body: JSON.stringify(event) });
    if (r.ok) synced++;
    else if (r.status === 401) throw Object.assign(new Error("ההרשאה ליומן פגה"), { code: 401 });
    else if (r.status === 403) throw new Error("אין הרשאת גישה ליומן — התנתק והתחבר מחדש ואשר גישה ליומן");
    else console.warn("Calendar:", day, r.status);
  }
  if (days.length && !synced) throw new Error("אף יום לא סונכרן — נסה שוב מאוחר יותר");
  return synced;
}
export async function syncToCalendar(trip, email) {
  const renew = () => requestGToken({ prompt: "", login_hint: email });
  const token = validGToken() || await renew();
  try { return await syncOnce(trip, token); }
  catch (e) { if (e.code !== 401) throw e; clearGToken(); return syncOnce(trip, await renew()); }
}
