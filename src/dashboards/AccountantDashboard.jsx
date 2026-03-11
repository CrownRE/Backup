import { useMemo }      from "react";
import { useApp }       from "../context/AppContext";
import { TasksWidget }  from "../components/tasks/TasksWidget";
import { ChequesTable } from "../components/cheques/ChequesTable";
import { StatCard }     from "../components/ui/Badge";
import { fmt, fmtTS }   from "../utils/format";
import { TODAY }        from "../utils/dates";

export function AccountantDashboard() {
  const { cheques, role, updateCheque } = useApp();

  const { collected, pending, cleared, returned, byBank } = useMemo(() => {
    const collected = cheques.filter((c) => c.status === "Collected");
    const pending   = cheques.filter((c) => c.status === "Pending Verification");
    const cleared   = cheques.filter((c) => c.status === "Cleared");
    const returned  = cheques.filter((c) => c.status === "Returned");

    const byBank = {};
    collected.forEach((c) => {
      if (!byBank[c.bank]) byBank[c.bank] = { cs: [], total: 0 };
      byBank[c.bank].cs.push(c);
      byBank[c.bank].total += c.amount;
    });
    return { collected, pending, cleared, returned, byBank };
  }, [cheques]);

  const handleMarkAllDeposited = (bankCheques) => {
    bankCheques.forEach((c) => updateCheque({
      ...c,
      status:  "Deposited",
      history: [...c.history, `Deposited — ${fmtTS()}`],
    }));
  };

  return (
    <>
      <div className="ph">
        <div className="ph-t">Bank Run Preparation</div>
        <div className="ph-s">{TODAY} · Click cheque to amend, deposit, or mark returned</div>
      </div>

      <TasksWidget role={role} />

      <div className="sg">
        <StatCard icon="🏦" iconBg="#F5F3FF" label="Ready to Deposit"    value={fmt(collected.reduce((s,c)=>s+c.amount,0))} sub={`${collected.length} cheques`} />
        <StatCard icon="⏳" iconBg="#FFFBEB" label="Pending Verification" value={pending.length} sub="Awaiting manager" />
        <StatCard icon="✅" iconBg="#ECFDF5" label="Cleared"              value={cleared.length} sub="All confirmed" />
        <StatCard icon="❌" iconBg="#FEF2F2" label="Returned"             value={returned.length} sub="Action needed" />
      </div>

      {/* Bank-run groups */}
      {Object.entries(byBank).map(([bank, d]) => (
        <div className="card" key={bank}>
          <div className="card-h" style={{ background: "var(--sf2)" }}>
            <div>
              <div className="card-t">{bank}</div>
              <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>{d.cs.length} cheques · {fmt(d.total)}</div>
            </div>
            <button className="btn btn-p" onClick={() => handleMarkAllDeposited(d.cs)}>Mark All Deposited</button>
          </div>
        </div>
      ))}

      <ChequesTable
        title="Deposit & Verification Queue"
        filter={(c) => ["Collected","Deposited","Pending Verification","Returned"].includes(c.status)}
      />
    </>
  );
}
