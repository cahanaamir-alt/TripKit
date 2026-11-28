import { useState } from "react";
import { auth, googleCredential } from "@backend";
import { requestGToken } from "../lib/api";
import { VER } from "../lib/constants";
import { Spin } from "./ui";

const FEATURES = [["🗺️", "מסלול יומי על מפה"], ["🎒", "רשימות ציוד חכמות"], ["💰", "הוצאות משותפות"], ["👥", "תכנון משותף בזמן אמת"]];

export default function Login({ invited }) {
  const [err, setErr] = useState("");
  const [loading, setL] = useState(false);
  const doLogin = async () => {
    setL(true); setErr("");
    try { await auth.signInWithCredential(googleCredential(await requestGToken())); }
    catch (e) { setErr((e.code ? e.code + ": " : "") + e.message); setL(false); }
  };
  return (
    <div className="center" dir="rtl" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh", padding: 24 }}>
      <div style={{ fontSize: 72, marginBottom: 12 }}>🧭</div>
      <h1 style={{ fontSize: 34, fontWeight: 700, marginBottom: 6 }}>TripKit</h1>
      <p className="muted" style={{ fontSize: 15, marginBottom: 22 }}>כל מה שצריך כדי לתכנן טיול — במקום אחד</p>
      {invited && <div className="banner info" style={{ marginBottom: 18 }}>🎉 הוזמנת לטיול — התחבר כדי להצטרף</div>}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 28, maxWidth: 340, width: "100%" }}>
        {FEATURES.map(([ic, t]) => <div key={t} className="card" style={{ padding: "10px 8px", fontSize: 12 }}><div style={{ fontSize: 22, marginBottom: 2 }}>{ic}</div>{t}</div>)}
      </div>
      <button onClick={doLogin} disabled={loading} className="btn lg" style={{ background: "#fff", color: "#333", border: "1px solid #dadce0", padding: "14px 32px", gap: 12, boxShadow: "0 2px 12px rgba(0,0,0,0.2)" }}>
        {loading ? <Spin /> : <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>}
        {loading ? "מתחבר..." : "התחבר עם Google"}
      </button>
      {err && <p role="alert" style={{ color: "var(--r)", fontSize: 13, marginTop: 12, maxWidth: 300, lineHeight: 1.5 }}>{err}</p>}
      <p className="muted" style={{ fontSize: 11, marginTop: 24 }}>v{VER}</p>
    </div>
  );
}
