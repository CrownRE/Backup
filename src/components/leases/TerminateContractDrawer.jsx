import { useState }         from "react";
import { useApp }           from "../../context/AppContext";
import { TODAY }            from "../../utils/dates";
import { Drawer }           from "../layout/Drawer";
import { ConfirmModal }     from "../ui/Badge";

const TERMINAL_STATUSES = ["Cleared", "Returned", "Cash Paid", "Replaced"];

const REASONS = [
  "Tenant Vacated",
  "Mutual Termination",
  "Non-Payment / Breach",
  "End of Term (Not Renewed)",
  "Property Sold / Transferred",
  "Other",
];

export function TerminateContractDrawer({ tenant, contract, onClose }) {
  const { updateContract, setUnits, cheques } = useApp();
  const [reason,        setReason]        = useState(REASONS[0]);
  const [effectiveDate, setEffectiveDate] = useState(TODAY);
  const [notes,         setNotes]         = useState("");
  const [error,         setError]         = useState("");
  const [confirming,    setConfirming]    = useState(false);

  const handleRequestTerminate = () => {
    setError("");
    if (!effectiveDate) { setError("Effective date is required."); return; }
    if (!contract.unitId) { setError("Invalid contract: no unit assigned."); return; }

    // M4: Block if security deposit not yet settled
    if (contract.securityDeposit > 0 && contract.depositStatus !== "Settled") {
      setError("Settle the security deposit before terminating this contract.");
      return;
    }

    // C5: Block if any non-terminal cheques remain for this contract
    const activeCheques = cheques.filter(
      (c) => c.contractId === contract.id && !TERMINAL_STATUSES.includes(c.status)
    );
    if (activeCheques.length > 0) {
      setError(`${activeCheques.length} cheque(s) still active — resolve them before terminating.`);
      return;
    }

    setConfirming(true);
  };

  const handleTerminate = () => {
    setConfirming(false);
    updateContract({
      ...contract,
      status: "Terminated",
      history: [
        ...(contract.history || []),
        `Terminated — ${reason} — effective ${effectiveDate}${notes.trim() ? ` — ${notes.trim()}` : ""}`,
      ],
    });
    // Release primary unit and any sub-units
    const unitIdsToRelease = new Set([contract.unitId]);
    if (contract.subUnits && Array.isArray(contract.subUnits)) {
      contract.subUnits.forEach((su) => {
        if (su.unitId) unitIdsToRelease.add(su.unitId);
      });
    }

    setUnits((us) => us.map((u) =>
      unitIdsToRelease.has(u.id)
        ? { ...u, status: "Vacant", tenant: "", tenantId: "", actualRent: 0 }
        : u
    ));
    onClose();
  };

  const footer = (
    <>
      <button
        className="btn btn-d"
        onClick={handleRequestTerminate}
      >
        Terminate Contract
      </button>
      <button className="btn" onClick={onClose}>Cancel</button>
    </>
  );

  return (
    <>
    <Drawer
      title={`Terminate Contract — ${tenant.name}`}
      onClose={onClose}
      footer={footer}
      style={{ width: 460, maxWidth: "95vw" }}
    >
          <div style={{
            background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8,
            padding: "10px 14px", marginBottom: 16, fontSize: 12,
          }}>
            <strong style={{ color: "#DC2626" }}>Warning:</strong> This will terminate the contract
            and release the unit back to Vacant. A permanent history entry will be added.
          </div>

          <div className="sect-hd">Contract Summary</div>
          <div className="info-row"><span className="info-lb">Tenant</span><span className="info-vl">{tenant.name}</span></div>
          <div className="info-row"><span className="info-lb">Unit</span><span className="info-vl">{contract.unit} · {contract.prop}</span></div>
          <div className="info-row"><span className="info-lb">Lease Period</span><span className="info-vl">{contract.leaseStart} → {contract.leaseEnd}</span></div>

          <div style={{ marginTop: 16 }} className="sect-hd">Termination Details</div>

          <div className="form-row">
            <div className="form-lb">Reason</div>
            <select className="form-in" value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>

          <div className="form-row">
            <div className="form-lb">Effective Date</div>
            <input
              className="form-in"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
            />
          </div>

          <div className="form-row">
            <div className="form-lb">Notes (optional)</div>
            <textarea
              className="form-in"
              rows={3}
              placeholder="e.g. Tenant vacated early, deposit settlement pending…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{ resize: "vertical" }}
            />
          </div>

          {error && <div className="form-error" style={{ marginTop: 8 }}>{error}</div>}
    </Drawer>

    {confirming && (

      <ConfirmModal
        title="Terminate Contract"
        message={`This will permanently terminate the lease for ${tenant.name} and set ${contract.unit} back to Vacant. A history entry will be added. This cannot be undone.`}
        confirmLabel="Yes, Terminate"
        danger
        onConfirm={handleTerminate}
        onCancel={() => setConfirming(false)}
      />
    )}
    </>
  );
}
