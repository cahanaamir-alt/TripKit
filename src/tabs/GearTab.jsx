import { useState } from "react";
import { getAIGear, getApiKey } from "../lib/api";
import { uid } from "../lib/utils";
import { I, Sheet, Spin, showToast } from "../components/ui";

/* Templates: the user's own reusable gear lists, stored under their account (not per trip) */
function TemplatesSheet({ gear, templates, onApply, saveTpl, delTpl, onClose }) {
  const [name, setName] = useState("");
  const save = () => {
    if (!name.trim() || !gear.length) return;
    saveTpl({ id: uid(), name: name.trim(), items: gear.map(g => ({ name: g.name, category: g.category })), createdAt: Date.now() });
    setName("");
  };
  return (
    <Sheet title="📋 תבניות ציוד" onClose={onClose}>
      <p className="muted small" style={{ marginBottom: 12 }}>שמור רשימה שעבדה לך והשתמש בה שוב בטיול הבא.</p>
      {templates.length === 0 && <p className="muted center" style={{ fontSize: 13, padding: "12px 0" }}>עדיין אין תבניות שמורות</p>}
      {templates.map(t => (
        <div key={t.id} className="row" style={{ padding: "10px 0", borderBottom: "1px solid var(--bd)" }}>
          <div className="grow"><div style={{ fontSize: 14, fontWeight: 600 }}>{t.name}</div><div className="muted" style={{ fontSize: 11 }}>{t.items?.length || 0} פריטים</div></div>
          <button className="btn sm t-a" onClick={() => { onApply(t); onClose(); }}>הוסף לטיול</button>
          <button className="btn ghost sm icon" aria-label={`מחק תבנית ${t.name}`} style={{ color: "var(--tm)" }} onClick={() => delTpl(t)}><I n="trash" s={14} /></button>
        </div>))}
      <label className="lbl" htmlFor="tpl-name" style={{ marginTop: 16 }}>שמור את הרשימה הנוכחית ({gear.length} פריטים) כתבנית</label>
      <div className="row">
        <input id="tpl-name" className="inp grow" placeholder="למשל: קמפינג משפחתי" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && save()} />
        <button className="btn primary" disabled={!name.trim() || !gear.length} onClick={save}>שמור</button>
      </div>
      <button className="btn block" style={{ marginTop: 14 }} onClick={onClose}>סגור</button>
    </Sheet>
  );
}

export default function GearTab({ trip, sv, templates, saveTpl, delTpl, weather }) {
  const [ni, setNI] = useState(""), [nc, setNC] = useState(""), [na, setNA] = useState("");
  const [aiItems, setAI] = useState([]), [aiL, setAIL] = useState(false);
  const [status, setStatus] = useState("all"), [who, setWho] = useState("all");
  const [showTpl, setShowTpl] = useState(false);
  const gear = trip.gear || [], people = (trip.participants || []).filter(p => p.name);
  const nameOf = id => people.find(p => p.id === id)?.name;
  const cats = [...new Set(gear.map(g => g.category).filter(Boolean))];

  const upd = (id, patch) => sv({ gear: gear.map(g => g.id === id ? { ...g, ...patch } : g) });
  const add = () => { if (!ni.trim()) return; sv({ gear: [...gear, { id: uid(), name: ni.trim(), category: nc.trim() || "כללי", packed: false, isAI: false, assignee: na }] }); setNI(""); };
  const rm = id => sv({ gear: gear.filter(g => g.id !== id) });
  const aiGear = i => ({ id: uid(), name: i.name, category: i.category || "כללי", packed: false, isAI: true, reason: i.reason || "", assignee: "" });
  const doAI = async () => {
    if (!getApiKey()) { showToast("הגדר מפתח Gemini API בהגדרות ⚙️", "error"); return; }
    setAIL(true); setAI([]);
    try { const res = (await getAIGear(trip, weather)).filter(i => !gear.some(g => g.name === i.name)); setAI(res); showToast(`נמצאו ${res.length} המלצות ציוד`, "success"); }
    catch (e) { showToast("שגיאת AI: " + e.message, "error"); }
    setAIL(false);
  };
  const addOne = item => { sv({ gear: [...gear, aiGear(item)] }); setAI(p => p.filter(i => i.name !== item.name)); };
  const addAll = () => { sv({ gear: [...gear, ...aiItems.filter(i => !gear.some(g => g.name === i.name)).map(aiGear)] }); setAI([]); };
  const applyTpl = t => {
    const fresh = (t.items || []).filter(it => !gear.some(g => g.name === it.name)).map(it => ({ id: uid(), name: it.name, category: it.category || "כללי", packed: false, isAI: false, assignee: "" }));
    if (fresh.length) sv({ gear: [...gear, ...fresh] });
    showToast(fresh.length ? `📋 נוספו ${fresh.length} פריטים מהתבנית` : "כל פריטי התבנית כבר ברשימה", fresh.length ? "success" : "info");
  };

  const byWho = who === "all" ? gear : who === "none" ? gear.filter(g => !nameOf(g.assignee)) : gear.filter(g => g.assignee === who);
  const shown = status === "packed" ? byWho.filter(g => g.packed) : status === "unpacked" ? byWho.filter(g => !g.packed) : byWho;
  const pC = byWho.filter(g => g.packed).length, tC = byWho.length, pr = tC ? Math.round(pC / tC * 100) : 0;
  const grouped = {}; shown.forEach(i => { (grouped[i.category || "כללי"] ||= []).push(i); });

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}><span className="muted" style={{ fontSize: 13 }}>{who === "all" ? "התקדמות אריזה" : who === "none" ? "ציוד משותף" : `הציוד של ${nameOf(who)}`} · {pC} מתוך {tC}</span><span style={{ fontSize: 14, fontWeight: 700, color: pr === 100 ? "var(--g)" : "var(--a)" }}>{pr === 100 && tC ? "🎉 " : ""}{pr}%</span></div>
        <div className="progress"><div style={{ width: `${pr}%`, background: pr === 100 ? "var(--g)" : pr > 50 ? "var(--am)" : "var(--r)" }} /></div>
      </div>

      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn t-p grow" onClick={doAI} disabled={aiL}>{aiL ? <><Spin /> AI חושב...</> : <><I n="star" s={16} />המלצות AI{weather?.length ? " לפי התחזית" : ""}</>}</button>
        <button className="btn" onClick={() => setShowTpl(true)}>📋 תבניות</button>
      </div>
      {aiItems.length > 0 && (<div className="card fadeIn" style={{ background: "var(--ps)", borderColor: "var(--p)", marginBottom: 14 }}>
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}><h4 style={{ fontSize: 14, color: "var(--p)" }}>✨ המלצות AI</h4><button className="btn sm" style={{ background: "var(--p)", color: "#fff", borderColor: "transparent" }} onClick={addAll}>הוסף הכל</button></div>
        {aiItems.map((item, i) => (<div key={i} className="row" style={{ padding: "8px 0", borderBottom: i < aiItems.length - 1 ? "1px solid var(--bd)" : "none" }}>
          <div className="grow"><span style={{ fontSize: 14 }}>{item.name}</span>{item.reason && <div className="muted" style={{ fontSize: 11 }}>{item.reason}</div>}</div>
          <button className="btn sm icon" style={{ background: "var(--p)", color: "#fff", borderColor: "transparent" }} aria-label={`הוסף ${item.name}`} onClick={() => addOne(item)}><I n="plus" s={14} /></button>
        </div>))}
      </div>)}

      {people.length > 1 && (<div className="chips" style={{ marginBottom: 8 }} role="group" aria-label="סינון לפי משתתף">
        <button className={"chip" + (who === "all" ? " on" : "")} aria-pressed={who === "all"} onClick={() => setWho("all")}>👥 כולם</button>
        {people.map(p => <button key={p.id} className={"chip" + (who === p.id ? " on" : "")} aria-pressed={who === p.id} onClick={() => setWho(p.id)}>{p.name} ({gear.filter(g => g.assignee === p.id).length})</button>)}
        <button className={"chip" + (who === "none" ? " on" : "")} aria-pressed={who === "none"} onClick={() => setWho("none")}>משותף</button>
      </div>)}
      <div className="chips" style={{ marginBottom: 12 }} role="group" aria-label="סינון לפי מצב">
        {[["all", `הכל (${tC})`], ["unpacked", `לארוז (${tC - pC})`], ["packed", `נארז ✓ (${pC})`]].map(([id, l]) => <button key={id} className={"chip" + (status === id ? " on" : "")} aria-pressed={status === id} onClick={() => setStatus(id)}>{l}</button>)}
      </div>

      <div className="card" style={{ padding: 10, marginBottom: 16 }}>
        <div className="row"><input className="inp grow" aria-label="פריט חדש" placeholder="פריט חדש..." value={ni} onChange={e => setNI(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} />
          <button className="btn primary icon" onClick={add} disabled={!ni.trim()} aria-label="הוסף פריט"><I n="plus" s={18} /></button></div>
        <div className="row" style={{ marginTop: 8 }}>
          <input className="inp grow" style={{ fontSize: 13, padding: "8px 12px" }} list="gear-cats" aria-label="קטגוריה" placeholder="קטגוריה" value={nc} onChange={e => setNC(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} />
          <datalist id="gear-cats">{cats.map(c => <option key={c} value={c} />)}</datalist>
          {people.length > 1 && <select className="inp" style={{ width: 130, fontSize: 13, padding: "8px 12px 8px 28px" }} aria-label="מי מביא" value={na} onChange={e => setNA(e.target.value)}><option value="">מי מביא? כולם</option>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
        </div>
      </div>

      {shown.length === 0 && <div className="empty"><div className="big">{gear.length ? "✅" : "🎒"}</div><p>{gear.length ? "אין פריטים בסינון הזה" : "הרשימה ריקה — הוסף פריטים או בחר תבנית"}</p></div>}
      {Object.entries(grouped).map(([cat, items]) => (<div key={cat} style={{ marginBottom: 16 }}>
        <h4 className="row" style={{ fontSize: 13, fontWeight: 700, color: "var(--a)", marginBottom: 6, paddingBottom: 4, borderBottom: "1px solid var(--bd)", justifyContent: "space-between" }}><span>{cat}</span><span className="muted" style={{ fontWeight: 500, fontSize: 11 }}>{items.filter(i => i.packed).length}/{items.length}</span></h4>
        {items.map(item => (<div key={item.id} className="row" style={{ padding: "8px 6px", borderRadius: 10, marginBottom: 2, background: item.packed ? "var(--gs)" : "transparent" }}>
          <div className="row grow clickable" role="checkbox" aria-checked={!!item.packed} tabIndex={0} style={{ gap: 10 }} onClick={() => upd(item.id, { packed: !item.packed })} onKeyDown={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); upd(item.id, { packed: !item.packed }); } }}>
            <div className={"check" + (item.packed ? " on" : "")}>{item.packed && <I n="check" s={14} />}</div>
            <div className="grow"><span style={{ fontSize: 14, textDecoration: item.packed ? "line-through" : "none", opacity: item.packed ? .6 : 1 }}>{item.name}</span>{item.isAI && <span className="badge p" style={{ marginRight: 6 }}>AI</span>}
              {item.childNote && <div style={{ fontSize: 11, color: "var(--am)" }}>{item.childNote}</div>}{item.reason && <div className="muted" style={{ fontSize: 11, fontStyle: "italic" }}>{item.reason}</div>}</div>
          </div>
          {people.length > 1 && <select className={"mini-select" + (nameOf(item.assignee) ? " set" : "")} aria-label={`מי מביא את ${item.name}`} value={nameOf(item.assignee) ? item.assignee : ""} onChange={e => upd(item.id, { assignee: e.target.value })}><option value="">כולם</option>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
          <button className="btn ghost sm icon" onClick={() => rm(item.id)} aria-label={`הסר את ${item.name}`} style={{ color: "var(--tm)", opacity: .6 }}><I n="trash" s={14} /></button>
        </div>))}
      </div>))}

      {showTpl && <TemplatesSheet gear={gear} templates={templates} onApply={applyTpl} saveTpl={saveTpl} delTpl={delTpl} onClose={() => setShowTpl(false)} />}
    </div>
  );
}
