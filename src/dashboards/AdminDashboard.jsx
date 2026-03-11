import { useMemo }         from "react";
import { useApp }          from "../context/AppContext";
import { TasksWidget }     from "../components/tasks/TasksWidget";
import { ChequesTable }    from "../components/cheques/ChequesTable";
import { RenewalsTable }   from "../components/renewals/RenewalsTable";
import { StatCard }        from "../components/ui/Badge";
import { fmt, pct }        from "../utils/format";
import { TODAY, TODAY_DISPLAY } from "../utils/dates";

export function AdminDashboard() {
  const { cheques, transfers, role, properties, units } = useApp();

  const { tv, tu, to, ov, dw, pnd } = useMemo(() => ({
    tv:  properties.reduce((s, p) => s + p.value, 0),
    tu:  units.length,
    to:  units.filter((u) => u.status === "Occupied").length,
    ov:  cheques.filter((c) => c.status === "Returned"),
    dw:  cheques.filter((c) => c.due === TODAY),
    pnd: transfers.filter((t) => t.status === "Pending"),
  }), [properties, units, cheques, transfers]);

  return (
    <>
      <div className="ph">
        <div className="ph-t">Admin Dashboard</div>
        <div className="ph-s">{TODAY_DISPLAY} · Sharjah, UAE</div>
      </div>

      <TasksWidget role={role} />

      {ov.length > 0 && (
        <div className="al al-r">
          ⚠️ {ov.length} returned cheque{ov.length > 1 ? "s" : ""} · {fmt(ov.reduce((s, c) => s + c.amount, 0))} total needs resolution.
          {ov.some((c) => c.bounceCount >= 2) && " One or more cheques on 2nd bounce — RDSC escalation triggered."}
        </div>
      )}

      <div className="sg">
        <StatCard icon="🏛"  iconBg="#EEF2FF" label="Properties"       value={properties.length}    sub="Sharjah portfolio" />
        <StatCard icon="📊" iconBg="#ECFDF5" label="Occupancy"         value={pct(to, tu) + "%"}    sub={`${to}/${tu} units`} />
        <StatCard icon="💰" iconBg="#F5F3FF" label="Portfolio Value"   value={fmt(tv)}              sub="Est. total" />
        <StatCard icon="💳" iconBg="#FFFBEB" label="Cheques Today"     value={dw.length}            sub={fmt(dw.reduce((s, c) => s + c.amount, 0))} />
        <StatCard icon="⚠️" iconBg="#FEF2F2" label="Returned"          value={ov.length}            sub="Action required" />
        <StatCard icon="🔄" iconBg="#FDF2F8" label="Pending Transfers" value={pnd.length}           sub={fmt(pnd.reduce((s, t) => s + t.amount, 0))} />
      </div>

      {/* Properties overview */}
      <div className="card">
        <div className="card-h"><span className="card-t">Portfolio</span></div>
        <div className="pg" style={{ margin: 0, padding: 14 }}>
          {properties.map((p) => {
            const tc = { Residential:["#EEF2FF","#3B5BD6"], Commercial:["#ECFDF5","#15803D"], Industrial:["#FFFBEB","#A16207"] };
            const [tbg, col] = tc[p.type] || ["#F3F4F6","#6B7280"];
            const propUnits   = units.filter((u) => u.propId === p.id);
            const propOccupied = propUnits.filter((u) => u.status === "Occupied").length;
            return (
              <div className="pc" key={p.id}>
                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 9px", borderRadius: 20, background: tbg, color: col, display: "inline-block", marginBottom: 8 }}>{p.type}</span>
                <div className="p-nm">{p.name}</div>
                <div className="p-ar">📍 {p.area}</div>
                <div className="o-row"><span>Occupancy</span><span style={{ fontWeight: 800, color: "var(--tx)" }}>{pct(propOccupied, propUnits.length)}%</span></div>
                <div className="o-bar"><div className="o-fill" style={{ width: pct(propOccupied, propUnits.length) + "%" }} /></div>
                <div className="p-meta">
                  <span style={{ fontFamily: "monospace", fontSize: 11, color: "var(--tx3)" }}>{p.bank}</span>
                  <div className="ow-tags">{p.owners.map((o) => <span key={o.name} className="ow-tag">{o.name} {o.pct}%</span>)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="g2">
        <ChequesTable title="Today's Cheques" showViewToggle />
        <RenewalsTable />
      </div>
    </>
  );
}
