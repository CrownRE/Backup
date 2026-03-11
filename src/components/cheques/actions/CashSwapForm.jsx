import { useState } from "react";
import { fmtTS, fmt } from "../../../utils/format";
import { ActionFormShell } from "../ActionFormShell";

export function CashSwapForm({ cheque, mode, currentUser, onClose, onBack, onUpdate }) {
  const [cashRef, setCashRef] = useState("");
  const [error,   setError]   = useState("");

  function handleSave() {
    if (!cashRef.trim()) { setError("Payment reference required."); return; }
    const ts = fmtTS();
    const label = mode === "cash"
      ? `Switched to Cash by ${currentUser} — Ref: ${cashRef} — ${ts}`
      : `Cash substitute received by ${currentUser} — Ref: ${cashRef} — ${ts}`;
    onUpdate({ ...cheque, status: "Cash Paid", history: [...cheque.history, label] });
    onClose();
  }

  return (
    <ActionFormShell
      title={mode === "cash" ? "Switch to Cash Payment" : "Cash Substitute for Returned Cheque"}
      error={error}
      onBack={onBack}
      saveButton={<button className="btn btn-g" onClick={handleSave} disabled={!cashRef.trim()}>Confirm Cash</button>}
    >
      <div className="form-row">
        <div className="form-lb">Payment Reference</div>
        <input className="form-in" placeholder="Cash receipt / transfer ref" value={cashRef} onChange={(e) => setCashRef(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Amount</div>
        <input className="form-in" value={fmt(cheque.amount)} readOnly style={{ opacity: 0.7 }} />
      </div>
    </ActionFormShell>
  );
}
