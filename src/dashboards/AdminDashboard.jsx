import { useMemo, useState }  from "react";
import { useApp }             from "../context/AppContext";
import { useNav }             from "../context/AppContext";
import { TasksWidget }        from "../components/tasks/TasksWidget";
import { ChequesTable }       from "../components/cheques/ChequesTable";
import { RenewalsTable }      from "../components/renewals/RenewalsTable";
import { StatCard, MiniSparkline } from "../components/ui/Badge";
import { fmt, pct }           from "../utils/format";
import { TODAY, TODAY_DISPLAY, dStr, daysUntil } from "../utils/dates";

const PERIOD_OPTS = [
  { v: "month",   l: "This Month" },
  { v: "quarter", l: "This Quarter" },
  { v: "ytd",     l: "YTD" },
];

function periodRange(period) {
  const now = new Date(TODAY + "T00:00:00");
  const y = now.getFullYear(), m = now.getMonth();
  if (period === "month")   return { start: dStr(new Date(y, m, 1)),                end: dStr(new Date(y, m + 1, 0)) };
  if (period === "quarter") return { start: dStr(new Date(y, Math.floor(m / 3) * 3, 1)), end: dStr(new Date(y, Math.floor(m / 3) * 3 + 3, 0)) };
  return { start: dStr(new Date(y, 0, 1)), end: dStr(new Date(y, 11, 31)) };
}

function last6Months() {
  const now = new Date(TODAY + "T00:00:00");
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
}

export function AdminDashboard() {
  const { cheques, transfers, role, properties, units, contracts, openNewLease } = useApp();
  const { setNav } = useNav();

  const [period, setPeriod] = useState("month");
  const range = useMemo(() => periodRange(period), [period]);

  const { tv, tu, to, ov, periodCheques, pnd, expiringCount } = useMemo(() => ({
    tv:            properties.reduce((s, p) => s + p.value, 0),
    tu:            units.length,
    to:            units.filter((u) => u.status === "Occupied").length,
    ov:            cheques.filter((c) => c.status === "Returned"),
    periodCheques: cheques.filter((c) => c.due >= range.start && c.due <= range.end),
    pnd:           transfers.filter((t) => t.status === "Pending"),
    expiringCount: contracts.filter((c) => c.status === "Active" && daysUntil(c.leaseEnd) <= 30).length,
  }), [properties, units, cheques, transfers, contracts, range]);

  // 6-month sparkline data
  const sparkData = useMemo(() => {
    const months = last6Months();
    return {
      cleared:  months.map((m) => cheques.filter((c) => c.status === "Cleared"  && (c.clearedAt || "").startsWith(m)).reduce((s, c) => s + c.amount, 0)),
      returned: months.map((m) => cheques.filter((c) => c.status === "Returned" && c.due.startsWith(m)).length),
      occupancy: months.map(() => to > 0 ? Math.round((to / tu) * 100) : 0), // static, same each month
    };
  }, [cheques, to, tu]);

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

      {/* Period selector */}
      <div className="period-row">
        <span style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)" }}>Period:</span>
        {PERIOD_OPTS.map((o) => (
          <button
            key={o.v}
            className={`btn${period === o.v ? " btn-p" : ""}`}
            style={{ fontSize: 11 }}
            onClick={() => setPeriod(o.v)}
          >
            {o.l}
          </button>
        ))}
      </div>

      <div className="sg">
        <StatCard icon="🏛"  iconBg="#EEF2FF" label="Properties"     value={properties.length} sub="Sharjah portfolio" />
        <StatCard icon="📊" iconBg="#ECFDF5" label="Occupancy"       value={pct(to, tu) + "%"} sub={`${to}/${tu} units`}
          sparkline={<MiniSparkline data={sparkData.occupancy} color="#15803D" />} />
        <StatCard icon="💰" iconBg="#F5F3FF" label="Portfolio Value" value={fmt(tv)}            sub="Est. total" />
        <StatCard icon="💳" iconBg="#FFFBEB" label="Cheques (Period)" value={periodCheques.length}
          sub={fmt(periodCheques.reduce((s, c) => s + (c.totalWithVat || c.amount), 0))}
          sparkline={<MiniSparkline data={sparkData.cleared} color="#4A6CF7" />} />
        <StatCard icon="⚠️" iconBg="#FEF2F2" label="Returned"        value={ov.length}          sub="Action required"
          sparkline={<MiniSparkline data={sparkData.returned} color="#DC2626" />} />
        <StatCard icon="🔄" iconBg="#FDF2F8" label="Pending Transfers" value={pnd.length}       sub={fmt(pnd.reduce((s, t) => s + t.amount, 0))} />
        {expiringCount > 0 && <StatCard icon="📋" iconBg="#FEF3C7" label="Expiring Soon" value={expiringCount} sub="Active leases within 30 days" />}
      </div>

      {/* Quick Actions */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-h"><span className="card-t">Quick Actions</span></div>
        <div className="qa-bar">
          <button className="btn btn-p" onClick={() => openNewLease && openNewLease()}>+ New Lease</button>
          <button className="btn" onClick={() => setNav("properties")}>+ New Property</button>
          <button className="btn" onClick={() => setNav("transfers")}>Record Transfer</button>
          <button className="btn" onClick={() => setNav("finance")}>Finance / VAT</button>
          <button className="btn" onClick={() => setNav("maintenance")}>Log Maintenance</button>
        </div>
      </div>

      {/* Properties overview */}
      <div className="card">
        <div className="card-h"><span className="card-t">Portfolio</span></div>
        <div className="pg" style={{ margin: 0, padding: 14 }}>
          {properties.map((p) => {
            const tc = { Residential: ["#EEF2FF","#3B5BD6"], Commercial: ["#ECFDF5","#15803D"], Industrial: ["#FFFBEB","#A16207"] };
            const [tbg, col] = tc[p.type] || ["#F3F4F6","#6B7280"];
            const propUnits    = units.filter((u) => u.propId === p.id);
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
