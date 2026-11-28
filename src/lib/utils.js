import { MEALS } from "./constants";

export function uid() { try { return crypto.randomUUID(); } catch { return Date.now().toString(36) + Math.random().toString(36).slice(2, 9); } }

/* ----- Dates. Trip dates are plain YYYY-MM-DD strings; all arithmetic is done in UTC so a day never shifts with the device timezone. ----- */
const utc = d => new Date(d + "T00:00:00Z");
export function todayStr() { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().split("T")[0]; }
export function addDays(d, n) { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().split("T")[0]; }
export function dayDiff(a, b) { return Math.round((utc(b) - utc(a)) / 864e5); }
export function getDays(s, e) {
  const out = []; if (!s) return out;
  const c = utc(s), end = utc(e || s); if (isNaN(c) || isNaN(end)) return out;
  while (c <= end && out.length < 366) { out.push(c.toISOString().split("T")[0]); c.setUTCDate(c.getUTCDate() + 1); }
  return out;
}
export function fmtD(d, o) { try { return utc(d).toLocaleDateString("he", { timeZone: "UTC", ...o }); } catch { return d || ""; } }
export function fmtRange(s, e) {
  if (!s) return "";
  const o = { day: "numeric", month: "numeric", year: "2-digit" };
  return !e || e === s ? fmtD(s, o) : fmtD(s, { day: "numeric", month: "numeric" }) + " – " + fmtD(e, o);
}
export function countdown(s, e) {
  if (!s) return null;
  const t = todayStr();
  if ((e || s) < t) return { txt: "הסתיים", tone: "past" };
  if (s <= t) return { txt: "מתקיים עכשיו", tone: "now" };
  const n = dayDiff(t, s);
  return { txt: n === 1 ? "מחר" : `בעוד ${n} ימים`, tone: n <= 7 ? "soon" : "later" };
}

/* ----- Times ("HH:MM") and durations (minutes) ----- */
export function addMin(t, m) {
  if (!t) return "";
  const [h, mi] = t.split(":").map(Number);
  const x = (((h * 60 + mi + Math.round(m)) % 1440) + 1440) % 1440;
  return String(Math.floor(x / 60)).padStart(2, "0") + ":" + String(x % 60).padStart(2, "0");
}
export function fmtDur(m) {
  m = Math.round(m);
  if (m < 60) return m + " דק'";
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h}:${String(r).padStart(2, "0")} שע'` : `${h} שע'`;
}
export function fmtKm(k) { return (k < 10 ? Math.round(k * 10) / 10 : Math.round(k)) + ' ק"מ'; }
export function fmtMoney(n, cur) { return (Math.round(n * 100) / 100).toLocaleString("he", { maximumFractionDigits: 2 }) + " " + (cur || "₪"); }

export function esc(s) { return String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])); }

/* ----- Geo ----- */
export const hasGeo = p => !!p && typeof p.lat === "number" && typeof p.lon === "number" && !isNaN(p.lat) && !isNaN(p.lon);
export function haversine(a, b) {
  const R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
/* Nearest-neighbour ordering, keeping the first place as the starting point */
export function optimizeRoute(places) {
  if (places.length <= 2) return places;
  const result = [places[0]], remaining = places.slice(1);
  while (remaining.length) {
    const last = result[result.length - 1];
    let best = 0, bestDist = Infinity;
    remaining.forEach((p, i) => { const d = haversine(last, p); if (d < bestDist) { bestDist = d; best = i; } });
    result.push(remaining.splice(best, 1)[0]);
  }
  return result;
}
export function gmapsDirections(places, mode) {
  const pts = places.filter(hasGeo);
  if (!pts.length) return "";
  if (pts.length === 1) return `https://www.google.com/maps/search/?api=1&query=${pts[0].lat},${pts[0].lon}`;
  const ll = p => `${p.lat},${p.lon}`;
  const way = pts.slice(1, -1).map(ll).join("|");
  const tm = { car: "driving", walking: "walking", transit: "transit" }[mode];
  return `https://www.google.com/maps/dir/?api=1&origin=${ll(pts[0])}&destination=${ll(pts[pts.length - 1])}${way ? "&waypoints=" + way : ""}${tm ? "&travelmode=" + tm : ""}`;
}

/* ----- Gear ----- */
export function ageGrp(a) { return a <= 2 ? "0-2" : a <= 6 ? "3-6" : a <= 12 ? "7-12" : "13-17"; }
export function calcClothing(p, days, level) {
  const d = Math.max(days, 1), h = Math.ceil(d / 2);
  const q = level === "light" ? { underwear: h, socks: h, shirts: h, pants: 1 } : level === "spare" ? { underwear: d + 1, socks: d + 1, shirts: d + 1, pants: h + 1 } : { underwear: d, socks: d, shirts: d, pants: h };
  const c = "ביגוד — " + (p.name || "משתתף");
  return [`תחתונים (${q.underwear})`, `גרביים (${q.socks} זוגות)`, `חולצות (${q.shirts})`, `מכנסיים (${q.pants})`]
    .map(name => ({ id: uid(), name, category: c, packed: false, isAI: false, assignee: p.id }));
}

/* ----- Meals ----- */
export const emptyMeals = () => Object.fromEntries(MEALS.map(m => [m, { type: "", custom: "", area: "" }]));
export function initMeals(s, e) { return Object.fromEntries(getDays(s, e).map(d => [d, emptyMeals()])); }

/* ----- Shared expenses -----
   Each expense is paid by one participant and split equally between the participants listed on it
   (stored explicitly, so someone who joins the trip later is not charged for earlier expenses).
   Returns per-person paid / share / net, and the smallest set of transfers that settles all debts. */
export function calcBalances(expenses, participants) {
  const ids = participants.map(p => p.id);
  const b = Object.fromEntries(ids.map(i => [i, { paid: 0, share: 0, net: 0 }]));
  let total = 0;
  (expenses || []).forEach(x => {
    const amt = Number(x.amount) || 0; total += amt;
    if (!b[x.paidBy]) return; /* payer was removed from the trip — counted in the total only */
    const sp = (x.split || []).filter(i => b[i]); const among = sp.length ? sp : ids;
    b[x.paidBy].paid += amt; among.forEach(i => { b[i].share += amt / among.length; });
  });
  ids.forEach(i => { b[i].net = b[i].paid - b[i].share; });
  const debt = ids.filter(i => b[i].net < -0.005).map(i => ({ id: i, v: -b[i].net })).sort((x, y) => y.v - x.v);
  const cred = ids.filter(i => b[i].net > 0.005).map(i => ({ id: i, v: b[i].net })).sort((x, y) => y.v - x.v);
  const transfers = [];
  let di = 0, ci = 0;
  while (di < debt.length && ci < cred.length) {
    const m = Math.min(debt[di].v, cred[ci].v);
    transfers.push({ from: debt[di].id, to: cred[ci].id, amount: Math.round(m * 100) / 100 });
    debt[di].v -= m; cred[ci].v -= m;
    if (debt[di].v < 0.005) di++;
    if (cred[ci].v < 0.005) ci++;
  }
  return { total, by: b, transfers };
}
