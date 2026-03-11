import { useState } from "react";
import { fmtTS }    from "../../../utils/format";
import { validateAmendment } from "../../../utils/businessRules";
import { ActionFormShell } from "../ActionFormShell";

export function AmendForm({ cheque, role, currentUser, onClose, onBack, onUpdate }) {
  const [newDate, setNewDate] = useState(cheque.due);
  const [note,    setNote]    = useState("");
  const [error,   setError]   = useState("");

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
    <ActionFormShell
      title="Amendment Details"
      error={error}
      onBack={onBack}
      saveButton={<button className="btn btn-p" onClick={handleSave} disabled={!note.trim()}>Confirm Amendment</button>}
    >
      <div className="form-row">
        <div className="form-lb">New Due Date</div>
        <input type="date" className="form-in" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Reason (required)</div>
        <input className="form-in" placeholder="e.g. Tenant requested 7-day delay" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </ActionFormShell>
  );
}
