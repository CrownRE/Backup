import { useState }           from "react";
import { useApp }             from "../../context/AppContext";
import { fmt }                from "../../utils/format";
import { TODAY }              from "../../utils/dates";
import { canRevertAmendment } from "../../utils/businessRules";
import { Drawer }             from "../layout/Drawer";

export function RevertAmendmentDrawer({ contract, onClose }) {
  const { updateContract, setUnits } = useApp();
  const [notes, setNotes] = useState("");

  const check = canRevertAmendment(contract);

  const handleRevert = () => {
    updateContract({
      ...contract,
      rent: contract.previousRent,
      previousRent: null,
      history: [
        ...(contract.history || []),
        `Amendment reverted — rent restored to ${fmt(contract.previousRent)}/yr${notes.trim() ? ` — ${notes.trim()}` : ""} — effective ${TODAY}`,
      ],
    });
    setUnits((us) => us.map((u) =>
      u.id === contract.unitId ? { ...u, actualRent: contract.previousRent } : u
    ));
    onClose();
  };

  return (
    <Drawer title="Revert Amendment" onClose={onClose}>
      {!check.ok && (
        <div className="al al-r" style={{ marginBottom: 12 }}>{check.reason}</div>
      )}

      <div className="info-row"><span className="info-lb">Tenant</span>      <span className="info-vl">{contract.tenant}</span></div>
      <div className="info-row"><span className="info-lb">Unit</span>         <span className="info-vl">{contract.unit} · {contract.prop}</span></div>
      <div className="info-row">
        <span className="info-lb">Current Rent</span>
        <span className="info-vl" style={{ fontWeight: 800 }}>{fmt(contract.rent)}/yr</span>
      </div>
      <div className="info-row">
        <span className="info-lb">Revert To</span>
        <span className="info-vl" style={{ fontWeight: 800, color: "#15803D" }}>{fmt(contract.previousRent)}/yr</span>
      </div>

      <div style={{ marginTop: 14, marginBottom: 6, fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase" }}>
        Notes (optional)
      </div>
      <textarea className="form-in" placeholder="Reason for reverting…" rows={2} style={{ marginBottom: 14 }}
        value={notes} onChange={(e) => setNotes(e.target.value)} />

      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn btn-p" onClick={handleRevert} disabled={!check.ok}>
          Revert to {fmt(contract.previousRent)}/yr
        </button>
        <button className="btn" onClick={onClose}>Cancel</button>
      </div>
    </Drawer>
  );
}
