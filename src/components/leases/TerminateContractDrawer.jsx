import { useState }      from "react";
import { useApp }        from "../../context/AppContext";
import { TODAY }         from "../../utils/dates";
import { useEscapeKey }  from "../../utils/hooks";

const REASONS = [
  "Tenant Vacated",
  "Mutual Termination",
  "Non-Payment / Breach",
  "End of Term (Not Renewed)",
  "Property Sold / Transferred",
  "Other",
];

export function TerminateContractDrawer({ tenant, contract, onClose }) {
  const { updateContract, setUnits } = useApp();
  useEscapeKey(onClose);

  const [reason,        setReason]        = useState(REASONS[0]);
  const [effectiveDate, setEffectiveDate] = useState(TODAY);
  const [notes,         setNotes]         = useState("");
  const [error,         setError]         = useState("");

  const handleTerminate = () => {
    if (!effectiveDate) { setError("Effective date is required."); return; }
    updateContract({
      ...contract,
      status: "Terminated",
      history: [
        ...(contract.history || []),
        `Terminated — ${reason} — effective ${effectiveDate}${notes.trim() ? ` — ${notes.trim()}` : ""}`,
      ],
    });
    setUnits((us) => us.map((u) =>
      u.id === contract.unitId
        ? { ...u, status: "Vacant", tenant: "", actualRent: 0 }
        : u
    ));
    onClose();
  };

  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer" style={{ width: 460, maxWidth: "95vw" }}>
        <div className="drw-hd">
          <div className="drw-t">Terminate Contract — {tenant.name}</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="drw-bd">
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

          {error && <div style={{ color: "#DC2626", fontSize: 12, marginTop: 8 }}>{error}</div>}
        </div>
        <div className="drw-ft">
          <button
            className="btn"
            style={{ background: "#DC2626", borderColor: "#DC2626", color: "#fff", fontWeight: 700 }}
            onClick={handleTerminate}
          >
            Confirm Termination
          </button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </>
  );
}
