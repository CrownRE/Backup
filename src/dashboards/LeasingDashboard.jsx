import { useMemo }       from "react";
import { useApp }        from "../context/AppContext";
import { TasksWidget }   from "../components/tasks/TasksWidget";
import { ChequesTable }  from "../components/cheques/ChequesTable";
import { RenewalsTable } from "../components/renewals/RenewalsTable";
import { StatCard }      from "../components/ui/Badge";
import { fmt }           from "../utils/format";
import { TODAY, TODAY_DISPLAY, daysUntil } from "../utils/dates";

export function LeasingDashboard() {
  const { cheques, role, contracts } = useApp();

  const { toCollect, collected, returned, renewing } = useMemo(() => ({
    toCollect: cheques.filter((c) => c.due === TODAY && c.status === "Upcoming"),
    collected: cheques.filter((c) => c.status === "Collected"),
    returned:  cheques.filter((c) => c.status === "Returned"),
    renewing:  contracts.filter((c) => c.status === "Active" && (daysUntil(c.leaseEnd) ?? Infinity) <= 60),
  }), [cheques, contracts]);

  return (
    <>
      <div className="ph">
        <div className="ph-t">Collection Dashboard</div>
        <div className="ph-s">{TODAY_DISPLAY} · Click any cheque row to take action</div>
      </div>

      <TasksWidget role={role} />

      <div className="al al-a">
        📋 Daily handoff report due at 17:00 — log all collected cheques before leaving.
      </div>

      <div className="sg">
        <StatCard icon="💳" iconBg="#F5F3FF" label="Collect Today"  value={toCollect.length} sub={fmt(toCollect.reduce((s,c)=>s+c.amount,0))} />
        <StatCard icon="✅" iconBg="#ECFDF5" label="Collected"      value={collected.length} sub="Ready for deposit" />
        <StatCard icon="⚠️" iconBg="#FEF2F2" label="Returned"       value={returned.length}  sub="Needs resolution" />
        <StatCard icon="🔁" iconBg="#FFFBEB" label="Renewals ≤60d"  value={renewing.length}  sub="Initiate contact" />
      </div>

      <ChequesTable
        title="Today's Collection Queue"
        filter={(c) => ["Upcoming","Collected","Returned","Given Notice"].includes(c.status) && (c.due === TODAY || c.status === "Returned" || c.status === "Given Notice" || (c.status === "Upcoming" && c.due < TODAY))}
        showViewToggle
      />

      <RenewalsTable />
    </>
  );
}
