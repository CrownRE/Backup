import { useState } from "react";
import { useApp }   from "../../../context/AppContext";
import { fmtTS, fmt } from "../../../utils/format";
import { TODAY }    from "../../../utils/dates";
import { useEscapeKey } from "../../../utils/hooks";

export function ReplacementForm({ cheque, currentUser, onClose, onBack, onUpdate }) {
  const { addCheque } = useApp();
  const [replNo,  setReplNo]  = useState("");
  const [replDue, setReplDue] = useState("");
  const [error,   setError]   = useState("");

  useEscapeKey(onBack);

  function handleSave() {
    if (!replNo.trim()) { setError("Replacement cheque number is required."); return; }
    if (!replDue)       { setError("Replacement due date is required."); return; }
    const ts = fmtTS();
    addCheque({
      id:           `chq_repl_${crypto.randomUUID()}`,
      no:           replNo.trim(),
      tenant:       cheque.tenant,
      unit:         cheque.unit,
      prop:         cheque.prop,
      bank:         cheque.bank,
      amount:       cheque.amount,
      vatAmount:    cheque.vatAmount   || 0,
      totalWithVat: cheque.totalWithVat || cheque.amount,
      due:          replDue,
      status:       "Replacement Chq",
      bounceCount:  0,
      penalty:      0,
      penaltyWaived: false,
      escalationTriggered: false,
      replacesId:   cheque.id,
      history:      [`Replacement for bounced cheque ${cheque.no} — received by ${currentUser} — ${ts}`],
    });
    onUpdate({
      ...cheque,
      status: "Replaced",
      replacedBy: { no: replNo.trim(), due: replDue },
      history: [...cheque.history, `Replaced by cheque ${replNo.trim()} (due ${replDue}) — logged by ${currentUser} — ${ts}`],
    });
    onClose();
  }

  return (
    <div style={{ marginTop: 14, padding: 12, background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
      <div className="sect-hd">Log Replacement Cheque</div>
      <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8 }}>
        A new Replacement Chq will be created for the same amount ({fmt(cheque.amount)}) and linked to this tenant.
      </div>
      {error && <div className="al al-r" style={{ marginBottom: 8 }}>{error}</div>}
      <div className="form-row">
        <div className="form-lb">New Cheque No.</div>
        <input className="form-in" placeholder="e.g. 004521" value={replNo} onChange={(e) => setReplNo(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">New Due Date</div>
        <input type="date" className="form-in" min={TODAY} value={replDue} onChange={(e) => setReplDue(e.target.value)} />
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <button className="btn btn-p" onClick={handleSave} disabled={!replNo.trim() || !replDue}>✓ Submit Replacement</button>
        <button className="btn" onClick={onBack}>Cancel</button>
      </div>
    </div>
  );
}
