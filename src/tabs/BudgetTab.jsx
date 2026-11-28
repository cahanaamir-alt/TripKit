import { useEffect, useState } from "react";
import { CURRENCIES, EXP_CATS } from "../lib/constants";
import { calcBalances, fmtD, fmtMoney, getDays, todayStr, uid } from "../lib/utils";
import { I, Sheet } from "../components/ui";

function ExpenseSheet({ exp, people, days, cur, onSave, onDelete, onClose }) {
  const today = todayStr();
  const [f, sF] = useState(() => exp ? { ...exp, amount: String(exp.amount), split: exp.split?.length ? exp.split : people.map(p => p.id) }
    : { title: "", amount: "", cat: "food", paidBy: people[0]?.id || "", split: people.map(p => p.id), date: days.includes(today) ? today : days[0] || today });
  const amt = parseFloat(f.amount);
  const ok = f.title.trim() && amt > 0 && (people.length === 0 || (f.paidBy && f.split.length > 0));
  const toggle = id => sF(p => ({ ...p, split: p.split.includes(id) ? p.split.filter(x => x !== id) : [...p.split, id] }));
  const save = () => { if (!ok) return; onSave({ id: exp?.id || uid(), title: f.title.trim(), amount: Math.round(amt * 100) / 100, cat: f.cat, paidBy: f.paidBy, split: f.split, date: f.date, createdAt: exp?.createdAt || Date.now() }); onClose(); };
  return (
    <Sheet title={exp ? "עריכת הוצאה" : "💸 הוצאה חדשה"} onClose={onClose}>
      <div className="row" style={{ alignItems: "flex-start", gap: 10 }}>
        <div className="field grow"><label className="lbl" htmlFor="ex-title">על מה?</label><input id="ex-title" className="inp" placeholder="למשל: ארוחת ערב" value={f.title} onChange={e => sF({ ...f, title: e.target.value })} autoFocus /></div>
        <div className="field" style={{ width: 120 }}><label className="lbl" htmlFor="ex-amt">סכום ({cur})</label><input id="ex-amt" className="inp" type="number" inputMode="decimal" min="0" step="0.01" dir="ltr" placeholder="0" value={f.amount} onChange={e => sF({ ...f, amount: e.target.value })} onKeyDown={e => e.key === "Enter" && save()} /></div>
      </div>
      <div className="field"><span className="lbl">קטגוריה</span><div className="chips wrap">{EXP_CATS.map(c => <button key={c.id} className={"chip sq" + (f.cat === c.id ? " on" : "")} aria-pressed={f.cat === c.id} onClick={() => sF({ ...f, cat: c.id })}>{c.icon} {c.label}</button>)}</div></div>
      {people.length > 0 && (<>
        <div className="row" style={{ alignItems: "flex-start", gap: 10 }}>
          <div className="field grow"><label className="lbl" htmlFor="ex-by">מי שילם?</label><select id="ex-by" className="inp" value={f.paidBy} onChange={e => sF({ ...f, paidBy: e.target.value })}>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          {days.length > 1 && <div className="field" style={{ width: 150 }}><label className="lbl" htmlFor="ex-date">מתי?</label><select id="ex-date" className="inp" value={f.date} onChange={e => sF({ ...f, date: e.target.value })}>{!days.includes(f.date) && <option value={f.date}>{fmtD(f.date, { day: "numeric", month: "numeric" })}</option>}{days.map((d, i) => <option key={d} value={d}>יום {i + 1} · {fmtD(d, { day: "numeric", month: "numeric" })}</option>)}</select></div>}
        </div>
        {people.length > 1 && (<div className="field"><span className="lbl">מתחלק בין {f.split.length === people.length ? "כולם" : `${f.split.length} משתתפים`}{amt > 0 && f.split.length > 0 ? ` · ${fmtMoney(amt / f.split.length, cur)} לאחד` : ""}</span>
          <div className="chips wrap">{people.map(p => <button key={p.id} className={"chip sq" + (f.split.includes(p.id) ? " on" : "")} aria-pressed={f.split.includes(p.id)} onClick={() => toggle(p.id)}>{f.split.includes(p.id) ? "✓ " : ""}{p.name}</button>)}</div></div>)}
      </>)}
      <div className="row">
        <button className="btn primary grow" disabled={!ok} onClick={save}>{exp ? "שמור" : "הוסף הוצאה"}</button>
        {exp && <button className="btn t-r icon" aria-label="מחק הוצאה" onClick={() => { onDelete(); onClose(); }}><I n="trash" s={16} /></button>}
        <button className="btn" onClick={onClose}>ביטול</button>
      </div>
    </Sheet>
  );
}

export default function BudgetTab({ trip, sv }) {
  const [sheet, setSheet] = useState(null); /* null | "new" | expense id */
  const [budget, setBudget] = useState(trip.budget ? String(trip.budget) : "");
  useEffect(() => setBudget(trip.budget ? String(trip.budget) : ""), [trip.budget]);
  const expenses = trip.expenses || [], cur = trip.currency || "₪";
  const people = (trip.participants || []).filter(p => p.name);
  const days = getDays(trip.startDate, trip.endDate || trip.startDate);
  const nameOf = id => people.find(p => p.id === id)?.name || "משתתף שהוסר";
  const { total, by, transfers } = calcBalances(expenses, people);
  const target = Number(trip.budget) || 0, pct = target ? Math.min(100, Math.round(total / target * 100)) : 0;
  const perCat = EXP_CATS.map(c => ({ ...c, sum: expenses.filter(x => (x.cat || "other") === c.id).reduce((s, x) => s + (Number(x.amount) || 0), 0) })).filter(c => c.sum > 0).sort((a, b) => b.sum - a.sum);
  const list = [...expenses].sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));
  const saveExp = x => sv({ expenses: expenses.some(e => e.id === x.id) ? expenses.map(e => e.id === x.id ? x : e) : [...expenses, x] });
  const saveBudget = () => { const n = Math.max(0, parseFloat(budget) || 0); if (n !== target) sv({ budget: n }); };
  const editing = sheet && sheet !== "new" ? expenses.find(e => e.id === sheet) : null;

  return (
    <div>
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div><div className="muted small">סה"כ הוצאות</div><div style={{ fontSize: 28, fontWeight: 700 }}>{fmtMoney(total, cur)}</div>
            {people.length > 1 && total > 0 && <div className="muted small">{fmtMoney(total / people.length, cur)} בממוצע לאדם</div>}</div>
          <div className="row" style={{ gap: 2 }} role="group" aria-label="מטבע">{CURRENCIES.map(c => <button key={c} className={"chip sq" + (cur === c ? " on" : "")} style={{ padding: "4px 9px" }} aria-pressed={cur === c} onClick={() => cur !== c && sv({ currency: c })}>{c}</button>)}</div>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <label className="muted small" htmlFor="bd-target" style={{ whiteSpace: "nowrap" }}>תקציב מתוכנן</label>
          <input id="bd-target" className="inp" style={{ width: 120, padding: "6px 10px", fontSize: 14 }} type="number" inputMode="decimal" min="0" dir="ltr" placeholder="ללא" value={budget} onChange={e => setBudget(e.target.value)} onBlur={saveBudget} onKeyDown={e => e.key === "Enter" && e.target.blur()} />
          {target > 0 && <span className="small" style={{ color: total > target ? "var(--r)" : "var(--g)", fontWeight: 600 }}>{total > target ? `חריגה של ${fmtMoney(total - target, cur)}` : `נותרו ${fmtMoney(target - total, cur)}`}</span>}
        </div>
        {target > 0 && <div className="progress" style={{ marginTop: 8 }}><div style={{ width: `${pct}%`, background: total > target ? "var(--r)" : pct > 80 ? "var(--am)" : "var(--g)" }} /></div>}
        {perCat.length > 0 && <div style={{ marginTop: 12 }}>{perCat.map(c => (
          <div key={c.id} className="row" style={{ fontSize: 12, marginBottom: 4 }}><span style={{ width: 86 }}>{c.icon} {c.label}</span><div className="progress grow" style={{ height: 5 }}><div style={{ width: `${Math.round(c.sum / total * 100)}%`, background: "var(--a)" }} /></div><span className="muted" style={{ width: 78, textAlign: "left" }}>{fmtMoney(c.sum, cur)}</span></div>))}</div>}
      </div>

      <button className="btn primary block" style={{ marginBottom: 14 }} onClick={() => setSheet("new")}><I n="plus" s={16} />הוסף הוצאה</button>

      {people.length > 1 && expenses.length > 0 && (<div className="card" style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>⚖️ התחשבנות</div>
        {people.map(p => { const n = by[p.id].net; return (
          <div key={p.id} className="row" style={{ fontSize: 13, padding: "4px 0" }}><span className="grow">{p.name}</span><span className="muted small">שילם/ה {fmtMoney(by[p.id].paid, cur)}</span>
            <span style={{ width: 96, textAlign: "left", fontWeight: 600, color: Math.abs(n) < 0.005 ? "var(--tm)" : n > 0 ? "var(--g)" : "var(--r)" }}>{Math.abs(n) < 0.005 ? "מאוזן" : (n > 0 ? "+" : "−") + fmtMoney(Math.abs(n), cur)}</span></div>); })}
        <div style={{ borderTop: "1px solid var(--bd)", marginTop: 8, paddingTop: 8 }}>
          {transfers.length === 0 ? <p className="muted small center">✅ כולם מאוזנים — אין מה להעביר</p> : transfers.map((t, i) => (
            <div key={i} className="row" style={{ fontSize: 13, padding: "4px 0" }}><span>💸</span><span className="grow"><b>{nameOf(t.from)}</b> מעביר/ה ל<b>{nameOf(t.to)}</b></span><b style={{ color: "var(--a)" }}>{fmtMoney(t.amount, cur)}</b></div>))}
        </div>
      </div>)}

      {expenses.length === 0
        ? <div className="empty"><div className="big">💰</div><p>עדיין אין הוצאות. הוסיפו כל תשלום — והאפליקציה תחשב מי חייב למי.</p></div>
        : list.map(x => { const c = EXP_CATS.find(k => k.id === x.cat) || EXP_CATS[EXP_CATS.length - 1]; return (
          <button key={x.id} className="menu-item card" style={{ padding: 12, marginBottom: 6, border: "1px solid var(--bd)" }} onClick={() => setSheet(x.id)}>
            <span style={{ fontSize: 22 }}>{c.icon}</span>
            <div className="grow"><div style={{ fontSize: 14, fontWeight: 600 }}>{x.title}</div><div className="muted" style={{ fontSize: 11 }}>{x.date ? fmtD(x.date, { day: "numeric", month: "numeric" }) + " · " : ""}{people.length ? `${nameOf(x.paidBy)} שילם/ה` : c.label}{x.split?.length && x.split.length < people.length ? ` · מתחלק בין ${x.split.filter(i => people.some(p => p.id === i)).length}` : ""}</div></div>
            <b style={{ fontSize: 14 }}>{fmtMoney(Number(x.amount) || 0, cur)}</b>
          </button>); })}

      {sheet && <ExpenseSheet exp={editing} people={people} days={days} cur={cur} onClose={() => setSheet(null)} onSave={saveExp} onDelete={() => sv({ expenses: expenses.filter(e => e.id !== sheet) })} />}
    </div>
  );
}
