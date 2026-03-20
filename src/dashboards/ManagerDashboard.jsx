import { useMemo }         from "react";
import { useApp }          from "../context/AppContext";
import { useNav }          from "../context/AppContext";
import { TasksWidget }     from "../components/tasks/TasksWidget";
import { ChequesTable }    from "../components/cheques/ChequesTable";
import { RenewalsTable }   from "../components/renewals/RenewalsTable";
import { StatCard, Badge } from "../components/ui/Badge";
import { fmt }             from "../utils/format";
export function ManagerDashboard() {
  const { cheques, transfers, role, courts } = useApp();
  const { setNav } = useNav();

  const { verifyQ, returned, pending } = useMemo(() => ({
    verifyQ:  cheques.filter((c) => ["Deposited","Pending Verification"].includes(c.status)),
    returned: cheques.filter((c) => c.status === "Returned"),
    pending:  transfers.filter((t) => t.status === "Pending"),
  }), [cheques, transfers]);

  return (
    <>
      <div className="ph">
        <div className="ph-t">Manager Dashboard</div>
        <div className="ph-s">Verification · Legal · Approvals</div>
      </div>

      <TasksWidget role={role} />

      <div className="al al-b">
        ⚠️ You are the account holder for all three properties. Conflict of interest policy applies — you cannot verify or clear cheques on your own properties. Those cheques must be escalated to Admin for approval.
      </div>

      <div className="sg">
        <StatCard icon="✅" iconBg="#ECFDF5" label="Verify Queue"      value={verifyQ.length}  sub="Awaiting your sign-off" />
        <StatCard icon="⚖️" iconBg="#FEF2F2" label="Court Cases"       value={courts.length}  sub="Active RDSC cases" />
        <StatCard icon="🔄" iconBg="#FDF2F8" label="Pending Transfers"  value={pending.length} sub={fmt(pending.reduce((s,t)=>s+t.amount,0))} />
        <StatCard icon="💳" iconBg="#FFFBEB" label="Returned Cheques"   value={returned.length} sub="Penalty review needed" />
      </div>

      {/* Quick Actions */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-h"><span className="card-t">Quick Actions</span></div>
        <div className="qa-bar">
          <button className="btn btn-p" onClick={() => setNav("collections")}>↓ Verify Cheques</button>
          <button className="btn" onClick={() => setNav("transfers")}>Record Transfer</button>
          <button className="btn" onClick={() => setNav("courts")}>Court Cases</button>
          <button className="btn" onClick={() => setNav("renewals")}>Renewals</button>
          <button className="btn" onClick={() => setNav("maintenance")}>Maintenance</button>
        </div>
      </div>

      <ChequesTable
        title="Verification Queue — Click to Clear or Return"
        filter={(c) => ["Deposited","Pending Verification","Returned"].includes(c.status)}
      />

      {/* Courts */}
      <div className="card">
        <div className="card-h"><span className="card-t">Court Cases — RDSC</span></div>
        <div className="tbl">
          <table>
            <thead>
              <tr><th>Tenant</th><th>Property</th><th>Type</th><th>Claim</th><th>Status</th><th>Filing Date</th></tr>
            </thead>
            <tbody>
              {courts.map((c) => (
                <tr key={c.id}>
                  <td><div className="td-m">{c.tenant}</div><div className="td-s">{c.unit}</div></td>
                  <td>{c.property}</td>
                  <td style={{ fontSize: 12 }}>{c.type}</td>
                  <td className="td-a">{fmt(c.claimAED)}</td>
                  <td><Badge s={c.status} /></td>
                  <td style={{ fontWeight: 700, color: "#DC2626" }}>{c.canFile} ← Today</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <RenewalsTable />
    </>
  );
}
