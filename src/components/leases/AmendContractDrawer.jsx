import { useState }      from "react";
import { useApp }        from "../../context/AppContext";
import { TODAY }         from "../../utils/dates";
import { useEscapeKey }  from "../../utils/hooks";
import { fmt }           from "../../utils/format";

const TYPES = ["Rent Adjustment", "Lease Extension", "Terms Update", "Other"];

export function AmendContractDrawer({ tenant, contract, onClose }) {
  const { updateContract, setUnits } = useApp();
  useEscapeKey(onClose);

  const [amendType,     setAmendType]     = useState("Rent Adjustment");
  const [newRent,       setNewRent]       = useState(String(contract.rent));
  const [effectiveDate, setEffectiveDate] = useState(TODAY);
  const [notes,         setNotes]         = useState("");
  const [error,         setError]         = useState("");

  const proposed    = parseInt(newRent) || contract.rent;
  const rentChanged = proposed !== contract.rent && amendType === "Rent Adjustment";
  const diff        = proposed - contract.rent;
  const diffPct     = contract.rent > 0 ? ((diff / contract.rent) * 100).toFixed(1) : "0.0";

  const handleAmend = () => {
    if (!notes.trim()) { setError("Please add a note describing the amendment."); return; }
    if (!effectiveDate) { setError("Effective date is required."); return; }

    const histParts = [
      `Amendment — ${amendType}`,
      rentChanged ? `rent ${fmt(contract.rent)} → ${fmt(proposed)}/yr` : null,
      `effective ${effectiveDate}`,
      notes.trim(),
    ].filter(Boolean);

    updateContract({
      ...contract,
      rent: rentChanged ? proposed : contract.rent,
      history: [...(contract.history || []), histParts.join(" — ")],
    });

    if (rentChanged) {
      setUnits((us) => us.map((u) =>
        u.id === contract.unitId ? { ...u, actualRent: proposed } : u
      ));
    }
    onClose();
  };

  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer" style={{ width: 460, maxWidth: "95vw" }}>
        <div className="drw-hd">
          <div className="drw-t">Amend Contract — {tenant.name}</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="drw-bd">
          <div className="sect-hd">Current Contract</div>
          <div className="info-row"><span className="info-lb">Unit</span><span className="info-vl">{contract.unit} · {contract.prop}</span></div>
          <div className="info-row"><span className="info-lb">Lease Period</span><span className="info-vl">{contract.leaseStart} → {contract.leaseEnd}</span></div>
          <div className="info-row"><span className="info-lb">Current Rent</span><span className="info-vl" style={{ fontWeight: 800 }}>{fmt(contract.rent)}/yr</span></div>

          <div style={{ marginTop: 16 }} className="sect-hd">Amendment Details</div>

          <div className="form-row">
            <div className="form-lb">Amendment Type</div>
            <select className="form-in" value={amendType} onChange={(e) => setAmendType(e.target.value)}>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>

          {amendType === "Rent Adjustment" && (
            <div className="form-row">
              <div className="form-lb">New Annual Rent (AED)</div>
              <input
                className="form-in"
                type="number"
                value={newRent}
                onChange={(e) => setNewRent(e.target.value)}
              />
              {rentChanged && (
                <div style={{
                  fontSize: 11, marginTop: 4, fontWeight: 700,
                  color: diff > 0 ? "#C2410C" : "#15803D",
                }}>
                  {diff > 0 ? "▲" : "▼"} AED {Math.abs(diff).toLocaleString()} / yr ({diffPct}%)
                </div>
              )}
            </div>
          )}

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
            <div className="form-lb">Notes (required)</div>
            <textarea
              className="form-in"
              rows={3}
              placeholder="Describe the amendment reason…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{ resize: "vertical" }}
            />
          </div>

          {error && <div style={{ color: "#DC2626", fontSize: 12, marginTop: 8 }}>{error}</div>}
        </div>
        <div className="drw-ft">
          <button className="btn btn-p" onClick={handleAmend}>Save Amendment</button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </>
  );
}
