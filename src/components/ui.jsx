import React, { useEffect, useState } from "react";
import { BaseIcon } from "./BaseIcon";
import { uid } from "../lib/utils";

/* ===== Icons ===== */
const sv = { stroke: "currentColor", fill: "none", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", viewBox: "0 0 24 24" };
const EXTRA = {
  more: <><circle cx="12" cy="5" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="19" r="1.2" fill="currentColor" /></>,
  refresh: <><polyline points="23 4 23 10 17 10" /><path d="M20.5 15a9 9 0 1 1-2.1-9.4L23 10" /></>,
  copy: <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  x: <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
};
export function I({ n, s = 20 }) {
  return EXTRA[n] ? <svg width={s} height={s} {...sv}>{EXTRA[n]}</svg> : <BaseIcon n={n} s={s} />;
}

export const Spin = ({ big }) => <div className={"spin" + (big ? " big" : "")} />;
export const BigSpin = () => <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh" }}><Spin big /></div>;

/* ===== Toasts =====
   Toasts raised before the host is mounted (e.g. while the first data load is in flight) are queued. */
const bus = { set: null, q: [] };
export function showToast(msg, type = "info") {
  const t = { id: uid(), msg, type, ts: Date.now() };
  if (bus.set) bus.set(p => [...p, t]); else bus.q.push(t);
}
export function Toasts() {
  const [list, setList] = useState([]);
  useEffect(() => {
    bus.set = setList;
    if (bus.q.length) { const q = bus.q; bus.q = []; setList(p => [...p, ...q]); }
    return () => { bus.set = null; };
  }, []);
  useEffect(() => {
    if (!list.length) return;
    const oldest = list[0];
    const t = setTimeout(() => setList(p => p.filter(x => x.id !== oldest.id)), Math.max(300, 3500 - (Date.now() - oldest.ts)));
    return () => clearTimeout(t);
  }, [list]);
  return <div className="toasts" role="status" aria-live="polite">{list.map(t => <div key={t.id} className={"toast fadeIn " + t.type}>{t.msg}</div>)}</div>;
}

/* ===== Sheet: bottom sheet on phones, centred dialog on wide screens. Closes on backdrop click and Escape. ===== */
export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const h = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} dir="rtl" onClick={e => e.stopPropagation()}>
        <div className="grip" />
        {title && <h3>{title}</h3>}
        {children}
      </div>
    </div>
  );
}

export function Confirm({ msg, okLabel = "מחק", onOk, onCancel }) {
  return (
    <Sheet onClose={onCancel}>
      <div className="center" style={{ padding: "8px 0 4px" }}>
        <div style={{ fontSize: 40, marginBottom: 10 }}>⚠️</div>
        <p style={{ fontSize: 16, fontWeight: 600, marginBottom: 20, lineHeight: 1.6 }}>{msg}</p>
        <div className="row">
          <button className="btn danger grow" onClick={onOk}>{okLabel}</button>
          <button className="btn grow" onClick={onCancel}>ביטול</button>
        </div>
      </div>
    </Sheet>
  );
}

export function TopBar({ title, onBack, children }) {
  return (
    <div className="topbar">
      <button className="btn ghost icon" onClick={onBack} aria-label="חזרה" style={{ color: "var(--a)" }}><I n="back" /></button>
      <h2>{title}</h2>
      <div className="row" style={{ gap: 0, minWidth: 40, justifyContent: "flex-end" }}>{children}</div>
    </div>
  );
}

export function useOnline() {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const up = () => setOn(true), down = () => setOn(false);
    window.addEventListener("online", up); window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);
  return on;
}

/* ===== Theme (auto / light / dark) ===== */
export function getTheme() { return localStorage.getItem("tk_theme") || "auto"; }
export function applyTheme(mode = getTheme()) {
  const dark = mode === "dark" || (mode === "auto" && !window.matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0f1117" : "#f3f5fa");
}
export function setTheme(mode) { localStorage.setItem("tk_theme", mode); applyTheme(mode); }

export class ErrorBoundary extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(e) { return { err: e }; }
  componentDidCatch(e, info) { console.error("TripKit crash:", e, info); }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="center" dir="rtl" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh", padding: 24 }}>
        <div style={{ fontSize: 64, marginBottom: 16 }}>💥</div>
        <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>משהו השתבש</h2>
        <p className="muted" style={{ fontSize: 14, marginBottom: 24 }}>{this.state.err.message}</p>
        <button className="btn primary lg" onClick={() => window.location.reload()}>🔄 רענן את האפליקציה</button>
      </div>
    );
  }
}
