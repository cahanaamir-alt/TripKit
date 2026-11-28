import { calcBalances, fmtMoney } from "../lib/utils";
import { I } from "../components/ui";

export default function PeopleTab({ trip, canEdit, isOwner, onEdit, onShare }) {
  const people = trip.participants || [], gear = trip.gear || [], cur = trip.currency || "₪";
  const { by } = calcBalances(trip.expenses || [], people);
  const hasExp = (trip.expenses || []).length > 0;
  const members = trip.memberEmails || [], viewers = trip.viewerEmails || [];
  return (
    <div>
      <div className="section-title" style={{ marginTop: 0 }}>🧳 מי יוצא לטיול ({people.length})</div>
      {people.map(p => {
        const mine = gear.filter(g => g.assignee === p.id), packed = mine.filter(g => g.packed).length, net = by[p.id]?.net || 0;
        return (
          <div key={p.id} className="card row" style={{ gap: 12, marginBottom: 8 }}>
            <div className="avatar">{p.isChild ? "🧒" : (p.name || "?").trim()[0]}</div>
            <div className="grow">
              <div style={{ fontSize: 15, fontWeight: 600 }}>{p.name || "ללא שם"}{p.isChild && <span className="badge soon" style={{ marginRight: 6 }}>גיל {p.age || "?"}</span>}</div>
              <div className="row wrap muted" style={{ fontSize: 12, marginTop: 2, gap: 10 }}>
                {mine.length > 0 && <span style={packed === mine.length ? { color: "var(--g)" } : undefined}>🎒 {packed}/{mine.length} נארז</span>}
                {hasExp && Math.abs(net) >= 0.005 && <span style={{ color: net > 0 ? "var(--g)" : "var(--r)" }}>{net > 0 ? "מגיע לו/ה " : "חייב/ת "}{fmtMoney(Math.abs(net), cur)}</span>}
                {hasExp && Math.abs(net) < 0.005 && <span>⚖️ מאוזן</span>}
              </div>
            </div>
          </div>
        );
      })}
      {canEdit && <button className="btn block" onClick={onEdit}><I n="edit" s={16} />ערוך משתתפים ופרטי טיול</button>}

      <div className="section-title">🔗 למי יש גישה לטיול ({members.length})</div>
      <div className="card" style={{ padding: "4px 14px" }}>
        {members.map(em => (
          <div key={em} className="row" style={{ padding: "9px 0", borderBottom: "1px solid var(--bd)" }}>
            <span className="grow" dir="ltr" style={{ fontSize: 13, textAlign: "right", overflow: "hidden", textOverflow: "ellipsis" }}>{em}</span>
            <span className={"badge" + (em === trip.ownerEmail ? "" : " past")}>{em === trip.ownerEmail ? "יוצר" : viewers.includes(em) ? "צפייה" : "עריכה"}</span>
          </div>))}
        <button className="menu-item" style={{ color: "var(--a)", fontSize: 14, fontWeight: 600 }} onClick={onShare}><I n="share" s={16} />{isOwner ? "הזמן אנשים ונהל הרשאות" : "פרטי שיתוף"}</button>
      </div>
    </div>
  );
}
