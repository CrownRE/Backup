import { useState }              from "react";
import { useApp }               from "../../context/AppContext";
import { fmt }                  from "../../utils/format";
import { TODAY }                from "../../utils/dates";
import { canReactivateContract } from "../../utils/businessRules";
import { Drawer }               from "../layout/Drawer";

const REACTIVATE_REASONS = [
  "Error / Accidental Termination",
  "Mutual Agreement to Continue",
  "Legal Dispute Resolved",
  "Other",
];

export function ReactivateContractDrawer({ contract, onClose }) {
  const { updateContract, setUnits, contracts, units } = useApp();
  const [reason, setReason] = useState(REACTIVATE_REASONS[0]);
  const [notes,  setNotes]  = useState("");

  const check = canReactivateContract(contract, contracts, units);

  const handleReactivate = () => {
    updateContract({
      ...contract,
      status: "Active",
      history: [
        ...(contract.history || []),
        `Reactivated — ${reason}${notes ? ` — ${notes}` : ""} — effective ${TODAY}`,
      ],
    });
    setUnits((us) => us.map((u) =>
      u.id === contract.unitId
        ? { ...u, status: "Occupied", tenant: contract.tenant, tenantId: contract.tenantId, actualRent: contract.rent }
        : u
    ));
    onClose();
  };

  return (
    <Drawer title="Reactivate Contract" onClose={onClose}>
      {!check.ok && (
        <div className="al al-r" style={{ marginBottom: 12 }}>
          Cannot reactivate: {check.reason}
        </div>
      )}

      <div className="info-row"><span className="info-lb">Tenant</span>      <span className="info-vl">{contract.tenant}</span></div>
      <div className="info-row"><span className="info-lb">Unit</span>         <span className="info-vl">{contract.unit} · {contract.prop}</span></div>
      <div className="info-row"><span className="info-lb">Lease Period</span> <span className="info-vl">{contract.leaseStart} → {contract.leaseEnd}</span></div>
      <div className="info-row"><span className="info-lb">Annual Rent</span>  <span className="info-vl">{fmt(contract.rent)}</span></div>

      <div style={{ marginTop: 14, marginBottom: 6, fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase" }}>
        Reactivation Details
      </div>
      <select className="form-in" style={{ marginBottom: 8 }} value={reason} onChange={(e) => setReason(e.target.value)}>
        {REACTIVATE_REASONS.map((r) => <option key={r}>{r}</option>)}
      </select>
      <textarea className="form-in" placeholder="Notes (optional)" rows={2} style={{ marginBottom: 14 }}
        value={notes} onChange={(e) => setNotes(e.target.value)} />

      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn btn-g" onClick={handleReactivate} disabled={!check.ok}>
          Reactivate Contract
        </button>
        <button className="btn" onClick={onClose}>Cancel</button>
      </div>
    </Drawer>
  );
}
