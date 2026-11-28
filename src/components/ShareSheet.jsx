import { useState } from "react";
import { db, FieldValue } from "@backend";
import { uid } from "../lib/utils";
import { I, Sheet, showToast } from "./ui";

const ROLES = [["edit", "✏️ עריכה"], ["view", "👁️ צפייה בלבד"]];

/* Sharing: by email (edit / view-only) or by invite link. Only the owner manages access; everyone else can leave. */
export default function ShareSheet({ trip, user, isOwner, onClose, onLeave }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("edit");
  const [msg, setMsg] = useState("");
  const ref = db.collection("trips").doc(trip.id);
  const viewers = trip.viewerEmails || [];
  const fail = e => { console.error(e); showToast("הפעולה נכשלה: " + (e.code || e.message), "error"); };

  const add = () => {
    const em = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { setMsg("כתובת אימייל לא תקינה"); return; }
    if (trip.memberEmails?.includes(em)) { setMsg("כבר משותף!"); return; }
    setEmail(""); setMsg(`✅ שותף עם ${em}`);
    ref.update({ memberEmails: FieldValue.arrayUnion(em), ...(role === "view" ? { viewerEmails: FieldValue.arrayUnion(em) } : {}) }).catch(e => { console.error(e); setMsg("שגיאה בשיתוף: " + (e.code || e.message)); });
  };
  const setMemberRole = (em, r) => ref.update({ viewerEmails: r === "view" ? FieldValue.arrayUnion(em) : FieldValue.arrayRemove(em) }).catch(fail);
  const remove = em => ref.update({ memberEmails: FieldValue.arrayRemove(em), viewerEmails: FieldValue.arrayRemove(em) }).catch(fail);

  const link = trip.shareToken ? `${location.origin}${location.pathname}#join=${trip.id}.${trip.shareToken}.${trip.linkRole === "view" ? "v" : "e"}` : "";
  const makeLink = r => ref.update({ shareToken: uid().replace(/-/g, ""), linkRole: r }).catch(fail);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); showToast("🔗 הקישור הועתק", "success"); }
    catch { window.prompt("העתק את הקישור:", link); }
  };
  const nativeShare = () => navigator.share({ title: trip.name, text: `הצטרפו לטיול "${trip.name}" ב-TripKit`, url: link }).catch(() => {});

  return (
    <Sheet title="🔗 שיתוף טיול" onClose={onClose}>
      {isOwner ? (<>
        <span className="lbl">הוספה לפי אימייל (חשבון Google)</span>
        <div className="row" style={{ marginBottom: 8 }}>
          <input className="inp grow" dir="ltr" type="email" aria-label="אימייל" placeholder="email@gmail.com" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} />
          <button className="btn primary" onClick={add}>הוסף</button>
        </div>
        <div className="row" style={{ marginBottom: 8 }}>{ROLES.map(([id, l]) => <button key={id} className={"chip sq" + (role === id ? " on" : "")} aria-pressed={role === id} onClick={() => setRole(id)}>{l}</button>)}</div>
        {msg && <p style={{ fontSize: 13, color: msg.startsWith("✅") ? "var(--g)" : "var(--am)", marginBottom: 8 }}>{msg}</p>}

        <div className="card" style={{ background: "var(--s2)", margin: "14px 0" }}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>קישור הזמנה</div>
          {link ? (<>
            <p className="muted small" style={{ marginBottom: 8 }}>כל מי שמחזיק בקישור ומתחבר עם Google יצטרף ב{trip.linkRole === "view" ? "הרשאת צפייה בלבד" : "הרשאת עריכה"}.</p>
            <input className="inp" dir="ltr" readOnly value={link} onFocus={e => e.target.select()} style={{ fontSize: 11, marginBottom: 8 }} aria-label="קישור הזמנה" />
            <div className="row wrap">
              <button className="btn sm t-a" onClick={copy}><I n="copy" s={14} />העתק</button>
              {navigator.share && <button className="btn sm t-a" onClick={nativeShare}><I n="share" s={14} />שלח</button>}
              <button className="btn sm" onClick={() => makeLink(trip.linkRole === "view" ? "edit" : "view")}>החלף ל{trip.linkRole === "view" ? "עריכה" : "צפייה"}</button>
              <button className="btn sm t-r" onClick={() => ref.update({ shareToken: "" }).then(() => showToast("הקישור בוטל")).catch(fail)}>בטל קישור</button>
            </div>
          </>) : (<>
            <p className="muted small" style={{ marginBottom: 8 }}>צור קישור ושלח אותו בוואטסאפ — בלי להקליד כתובות אימייל.</p>
            <div className="row">{ROLES.map(([id, l]) => <button key={id} className="btn sm grow" onClick={() => makeLink(id)}>קישור ל{id === "view" ? "צפייה" : "עריכה"}</button>)}</div>
          </>)}
        </div>
      </>) : <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>רק יוצר הטיול יכול להוסיף או להסיר משתתפים.</p>}

      <span className="lbl">למי יש גישה</span>
      {(trip.memberEmails || []).map(em => {
        const owner = em === trip.ownerEmail, view = viewers.includes(em);
        return (
          <div key={em} className="row" style={{ padding: "8px 0", borderBottom: "1px solid var(--bd)" }}>
            <span className="grow" dir="ltr" style={{ fontSize: 13, textAlign: "right", overflow: "hidden", textOverflow: "ellipsis" }}>{em}</span>
            {owner ? <span className="badge">יוצר</span>
              : isOwner ? (<>
                <select className={"mini-select" + (view ? "" : " set")} aria-label={`הרשאה עבור ${em}`} value={view ? "view" : "edit"} onChange={e => setMemberRole(em, e.target.value)}><option value="edit">עריכה</option><option value="view">צפייה</option></select>
                <button className="btn ghost sm icon" style={{ color: "var(--r)" }} aria-label={`הסר את ${em}`} onClick={() => remove(em)}><I n="x" s={14} /></button>
              </>) : <span className="badge past">{view ? "צפייה" : "עריכה"}{em === user.email ? " · אני" : ""}</span>}
          </div>
        );
      })}
      {!isOwner && <button className="btn t-r block" style={{ marginTop: 14 }} onClick={() => { onClose(); onLeave(); }}>👋 עזוב את הטיול</button>}
      <button className="btn block" style={{ marginTop: 10 }} onClick={onClose}>סגור</button>
    </Sheet>
  );
}
