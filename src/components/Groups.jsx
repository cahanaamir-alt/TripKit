import { useState } from "react";
import { uid } from "../lib/utils";
import { I, TopBar } from "./ui";

export function GList({ groups, onBack, onEdit, onCreate, onDel }) {
  return (
    <div>
      <TopBar title="קבוצות" onBack={onBack} />
      <p className="muted center" style={{ fontSize: 13, marginBottom: 16 }}>צור קבוצות קבועות כדי להוסיף אותן בקליק לטיולים</p>
      {groups.length === 0
        ? <div className="card empty"><div className="big">👥</div><p style={{ fontSize: 16, fontWeight: 600, color: "var(--t)" }}>אין קבוצות עדיין</p><p style={{ fontSize: 13, marginTop: 4 }}>למשל: המשפחה, החברים מהצבא</p></div>
        : <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{groups.map(g => (
          <div key={g.id} className="card row" style={{ gap: 12 }}>
            <div style={{ fontSize: 28 }}>{g.icon || "👥"}</div>
            <div className="grow clickable" role="button" tabIndex={0} onClick={() => onEdit(g)} onKeyDown={e => e.key === "Enter" && onEdit(g)}><h3 style={{ fontSize: 16, fontWeight: 600 }}>{g.name}</h3><p className="muted small" style={{ marginTop: 2 }}>{g.members?.length || 0} אנשים</p></div>
            <button className="btn ghost icon" onClick={() => onEdit(g)} aria-label="ערוך קבוצה" style={{ color: "var(--a)" }}><I n="edit" s={16} /></button>
            <button className="btn ghost icon" onClick={() => onDel(g)} aria-label="מחק קבוצה" style={{ color: "var(--tm)" }}><I n="trash" s={16} /></button>
          </div>))}</div>}
      <button className="btn t-o lg block" onClick={onCreate} style={{ marginTop: 16 }}><I n="plus" s={20} />קבוצה חדשה</button>
    </div>
  );
}

const ICONS = ["👥", "👨‍👩‍👧‍👦", "💼", "🎉", "⚽", "🏫", "🎸", "🏋️"];
export function GEdit({ group, onBack, onSave }) {
  const isN = !group;
  const [f, sF] = useState(group || { id: uid(), name: "", icon: "👥", members: [{ id: uid(), name: "", isChild: false, age: "" }] });
  const upd = (k, v) => sF(p => ({ ...p, [k]: v }));
  const updM = (id, k, v) => sF(p => ({ ...p, members: p.members.map(m => m.id === id ? { ...m, [k]: v } : m) }));
  const ok = f.name.trim().length > 0;
  return (
    <div>
      <TopBar title={isN ? "קבוצה חדשה" : "עריכת קבוצה"} onBack={onBack} />
      <div className="field"><label className="lbl" htmlFor="g-name">שם הקבוצה</label><input id="g-name" className="inp" placeholder="למשל: משפחה, חברים" value={f.name} onChange={e => upd("name", e.target.value)} /></div>
      <div className="field"><span className="lbl">אייקון</span><div className="row wrap">{ICONS.map(ic => (
        <button key={ic} className="btn" onClick={() => upd("icon", ic)} aria-pressed={f.icon === ic} style={{ fontSize: 26, width: 48, height: 48, padding: 0, background: f.icon === ic ? "var(--os)" : "var(--s)", borderColor: f.icon === ic ? "var(--o)" : "var(--bd)" }}>{ic}</button>))}</div></div>
      <div className="field"><span className="lbl">חברי הקבוצה</span>
        {f.members.map((m, i) => (<div key={m.id} className="row" style={{ marginBottom: 8 }}>
          <input className="inp grow" aria-label={`חבר/ה ${i + 1}`} placeholder={`חבר/ה ${i + 1}`} value={m.name} onChange={e => updM(m.id, "name", e.target.value)} />
          <label className="row muted" style={{ gap: 4, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}><input type="checkbox" checked={!!m.isChild} onChange={e => updM(m.id, "isChild", e.target.checked)} />ילד/ה</label>
          {m.isChild && <input className="inp" style={{ width: 62, padding: "10px 8px" }} type="number" aria-label="גיל" placeholder="גיל" min="0" max="17" value={m.age} onChange={e => updM(m.id, "age", e.target.value)} />}
          {f.members.length > 1 && <button className="btn ghost sm icon" onClick={() => sF(p => ({ ...p, members: p.members.filter(x => x.id !== m.id) }))} aria-label="הסר" style={{ color: "var(--r)" }}><I n="x" s={16} /></button>}
        </div>))}
        <button className="btn sm" style={{ color: "var(--o)" }} onClick={() => sF(p => ({ ...p, members: [...p.members, { id: uid(), name: "", isChild: false, age: "" }] }))}><I n="plus" s={14} />הוסף חבר/ה</button>
      </div>
      <button className="btn lg block" disabled={!ok} style={{ background: "var(--o)", color: "#fff", borderColor: "transparent" }} onClick={() => ok && onSave({ ...f, name: f.name.trim(), members: f.members.filter(m => m.name.trim()) })}>{isN ? "✨ צור קבוצה" : "💾 שמור שינויים"}</button>
    </div>
  );
}
