import { useEffect, useRef } from "react";
import L from "leaflet";
import { esc, hasGeo } from "../lib/utils";

/* places: [{id,name,lat,lon,day,ord,color}] in visiting order.
   lines:  [{color, pts:[[lat,lon],…], real}] — `real` is a routed road geometry, otherwise a straight dashed connector. */
export default function MapView({ places, lines = [] }) {
  const el = useRef(null);
  /* Props are new arrays on every parent render; rebuild the map only when what it shows actually changes */
  const sig = JSON.stringify([places.map(p => [p.id, p.lat, p.lon, p.name, p.day, p.ord, p.color]), lines.map(l => [l.color, l.real, l.pts.length, l.pts[0], l.pts[l.pts.length - 1]])]);
  useEffect(() => {
    const pts = places.filter(hasGeo);
    if (!el.current || !pts.length) return;
    const map = L.map(el.current, { scrollWheelZoom: true, zoomControl: true });
    /* crossOrigin lets the service worker cache tiles at their real size for offline use */
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", crossOrigin: true }).addTo(map);
    lines.forEach(l => { if (l.pts.length > 1) L.polyline(l.pts, { color: l.color, weight: l.real ? 4 : 3, opacity: l.real ? 0.8 : 0.7, dashArray: l.real ? null : "8 6" }).addTo(map); });
    pts.forEach(p => {
      const col = p.color || "#8b90a0";
      const icon = L.divIcon({ className: "", html: `<div style="width:28px;height:28px;border-radius:50%;background:${col};border:3px solid #fff;display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,0.4)">${p.ord || "•"}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
      /* Place names come from other users / external services — escape before putting them in popup HTML */
      L.marker([p.lat, p.lon], { icon }).addTo(map).bindPopup(`<b>${esc(p.name)}</b><br>${p.day ? `יום ${p.day}${p.time ? " · " + esc(p.time) : ""}` : "טרם שובץ"}`);
    });
    map.fitBounds(L.latLngBounds(pts.map(p => [p.lat, p.lon])), { padding: [30, 30], maxZoom: 14 });
    return () => map.remove();
  }, [sig]);
  return <div ref={el} style={{ width: "100%", height: 280, borderRadius: 14, overflow: "hidden", border: "1px solid var(--bd)", isolation: "isolate" /* keep Leaflet's z-indexes below the sticky header */ }} />;
}
