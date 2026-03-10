import { useState } from "react";
import { useApp }   from "../../../context/AppContext";
import { fmtTS }    from "../../../utils/format";
import { useEscapeKey } from "../../../utils/hooks";
import { validateAmendment } from "../../../utils/businessRules";

export function AmendForm({ cheque, role, currentUser, onClose, onBack, onUpdate }) {
  const [newDate, setNewDate] = useState(cheque.due);
  const [note,    setNote]    = useState("");
  const [error,   setError]   = useState("");

  useEscapeKey(onBack);

  function handleSave() {
    const check = validateAmendment({ role, note, newDate, originalDate: cheque.due });
    if (!check.ok) { setError(check.reason); return; }
    const ts = fmtTS();
    onUpdate({
      ...cheque,
      due: newDate,
      status: "Amended",
      history: [...cheque.history, `Date amended ${cheque.due} → ${newDate} by ${currentUser}: "${note}" — ${ts}`],
    });
    onClose();
  }

  return (
    <div style={{ marginTop: 14, padding: 12, background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
      <div className="sect-hd">Amendment Details</div>
      {error && <div className="al al-r" style={{ marginBottom: 8 }}>{error}</div>}
      <div className="form-row">
        <div className="form-lb">New Due Date</div>
        <input type="date" className="form-in" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Reason (required)</div>
        <input className="form-in" placeholder="e.g. Tenant requested 7-day delay" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <button className="btn btn-p" onClick={handleSave} disabled={!note.trim()}>Confirm Amendment</button>
        <button className="btn" onClick={onBack}>Cancel</button>
      </div>
    </div>
  );
}
