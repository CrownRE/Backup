import { useState } from "react";
import { fmtTS, fmt } from "../../../utils/format";
import { useEscapeKey } from "../../../utils/hooks";

export function CashSwapForm({ cheque, mode, currentUser, onClose, onBack, onUpdate }) {
  const [cashRef, setCashRef] = useState("");
  const [error,   setError]   = useState("");

  useEscapeKey(onBack);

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
    <div style={{ marginTop: 14, padding: 12, background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
      <div className="sect-hd">{mode === "cash" ? "Switch to Cash Payment" : "Cash Substitute for Returned Cheque"}</div>
      {error && <div className="al al-r" style={{ marginBottom: 8 }}>{error}</div>}
      <div className="form-row">
        <div className="form-lb">Payment Reference</div>
        <input className="form-in" placeholder="Cash receipt / transfer ref" value={cashRef} onChange={(e) => setCashRef(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Amount</div>
        <input className="form-in" value={fmt(cheque.amount)} readOnly style={{ opacity: 0.7 }} />
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <button className="btn btn-g" onClick={handleSave} disabled={!cashRef.trim()}>Confirm Cash</button>
        <button className="btn" onClick={onBack}>Cancel</button>
      </div>
    </div>
  );
}
