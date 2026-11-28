import { useState } from "react";
import { getApiKey, setApiKey } from "../lib/api";
import { VER, CLOG } from "../lib/constants";
import { Sheet, getTheme, setTheme, showToast } from "./ui";
import { Avatar } from "./Home";

const THEMES = [["auto", "🌗 אוטומטי"], ["light", "☀️ בהיר"], ["dark", "🌙 כהה"]];

export default function Settings({ user, onClose, onLogout }) {
  const [key, setKey] = useState(getApiKey());
  const [theme, setT] = useState(getTheme());
  const [showLog, setShowLog] = useState(false);
  const model = localStorage.getItem("tk_gemini_model") || "יזוהה בקריאה הבאה";
  const save = () => { setApiKey(key.trim()); localStorage.removeItem("tk_gemini_model"); showToast("✅ המפתח נשמר", "success"); };

  if (showLog) return (
    <Sheet title="📋 מה חדש?" onClose={onClose}>
      {CLOG.map(v => (<div key={v.v} style={{ marginBottom: 16 }}>
        <div className="row" style={{ marginBottom: 6 }}><span style={{ fontSize: 14, fontWeight: 700, color: "var(--a)" }}>v{v.v}</span><span className="muted" style={{ fontSize: 11 }}>{v.d}</span></div>
        {v.c.map((c, i) => <div key={i} style={{ fontSize: 13, padding: "3px 0", paddingRight: 16, position: "relative" }}><span style={{ position: "absolute", right: 0, color: "var(--g)" }}>✓</span>{c}</div>)}
      </div>))}
      <button className="btn block" onClick={() => setShowLog(false)}>חזרה להגדרות</button>
    </Sheet>
  );

  return (
    <Sheet title="⚙️ הגדרות" onClose={onClose}>
      <div className="row" style={{ marginBottom: 18 }}><Avatar user={user} /><div className="grow"><div style={{ fontSize: 14, fontWeight: 600 }}>{user.displayName}</div><div className="muted" style={{ fontSize: 12 }} dir="ltr">{user.email}</div></div></div>

      <span className="lbl">ערכת נושא</span>
      <div className="row" style={{ marginBottom: 18 }}>{THEMES.map(([id, label]) => (
        <button key={id} className={"chip sq grow" + (theme === id ? " on" : "")} style={{ justifyContent: "center", padding: "10px 6px", fontSize: 13 }} aria-pressed={theme === id} onClick={() => { setT(id); setTheme(id); }}>{label}</button>))}</div>

      <label className="lbl" htmlFor="set-key">מפתח Gemini API</label>
      <p className="muted small" style={{ marginBottom: 8 }}>נדרש להמלצות AI לציוד ולפעילויות. המפתח נשמר רק במכשיר הזה. ניתן להשיג ב-<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style={{ color: "var(--a)" }}>Google AI Studio</a>.</p>
      <div className="row" style={{ marginBottom: 6 }}>
        <input id="set-key" className="inp grow" style={{ direction: "ltr", textAlign: "left" }} type="password" autoComplete="off" placeholder="AIza..." value={key} onChange={e => setKey(e.target.value)} />
        <button className="btn primary" onClick={save}>שמור</button>
      </div>
      <p className="muted" style={{ fontSize: 11, marginBottom: 18 }}>🤖 מודל פעיל: <span dir="ltr" style={{ color: "var(--a)" }}>{model}</span></p>

      <button className="menu-item" onClick={() => setShowLog(true)}>📋 <span className="grow">מה חדש?</span><span className="muted small">v{VER}</span></button>
      <button className="menu-item danger" onClick={onLogout}>🚪 התנתק</button>
      <button className="btn block" onClick={onClose} style={{ marginTop: 12 }}>סגור</button>
    </Sheet>
  );
}
