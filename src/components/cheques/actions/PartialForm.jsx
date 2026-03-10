import { useState } from "react";
import { useApp }   from "../../../context/AppContext";
import { fmtTS, fmt } from "../../../utils/format";
import { TODAY }    from "../../../utils/dates";
import { useEscapeKey } from "../../../utils/hooks";

export function PartialForm({ cheque, currentUser, onClose, onBack, onUpdate }) {
  const { addCheque } = useApp();
  const [partialAmt, setPartialAmt] = useState("");
  const [balanceDue, setBalanceDue] = useState("");
  const [error,      setError]      = useState("");

  useEscapeKey(onBack);

  function handleSave() {
    const amt = parseInt(partialAmt, 10);
    if (!amt || amt <= 0)        { setError("Partial amount must be greater than 0."); return; }
    if (amt >= cheque.amount)    { setError(`Partial amount must be less than the full amount (${fmt(cheque.amount)}).`); return; }
    if (!balanceDue)             { setError("Balance due date is required."); return; }
    const ts      = fmtTS();
    const balance = cheque.amount - amt;
    addCheque({
      id: `chq_part_${crypto.randomUUID()}`, no: `PART_${cheque.no}`,
      tenant: cheque.tenant, unit: cheque.unit, prop: cheque.prop, bank: cheque.bank,
      amount: amt, vatAmount: 0, totalWithVat: amt,
      due: TODAY, status: "Collected",
      bounceCount: 0, penalty: 0, penaltyWaived: false, escalationTriggered: false,
      replacesId: cheque.id,
      history: [`Partial payment ${fmt(amt)} collected — balance ${fmt(balance)} due ${balanceDue} — by ${currentUser} — ${ts}`],
    });
    addCheque({
      id: `chq_bal_${crypto.randomUUID()}`, no: `BAL_${cheque.no}`,
      tenant: cheque.tenant, unit: cheque.unit, prop: cheque.prop, bank: cheque.bank,
      amount: balance, vatAmount: 0, totalWithVat: balance,
      due: balanceDue, status: "Upcoming",
      bounceCount: 0, penalty: 0, penaltyWaived: false, escalationTriggered: false,
      replacesId: cheque.id,
      history: [`Balance from partial payment on ${cheque.no} — ${fmt(balance)} due ${balanceDue} — logged by ${currentUser} — ${ts}`],
    });
    onUpdate({
      ...cheque,
      status: "Partial Paid",
      partialInfo: { paid: amt, balance, balanceDue },
      history: [...cheque.history, `Partial payment: ${fmt(amt)} collected, ${fmt(balance)} balance due ${balanceDue} — by ${currentUser} — ${ts}`],
    });
    onClose();
  }

  const amt     = parseInt(partialAmt, 10);
  const balance = !isNaN(amt) && amt > 0 && amt < cheque.amount ? cheque.amount - amt : null;

  return (
    <div style={{ marginTop: 14, padding: 12, background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
      <div className="sect-hd">Partial Payment</div>
      <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8 }}>
        Total due: {fmt(cheque.amount)}. Enter the amount collected — the remaining balance will become a new Upcoming cheque.
      </div>
      {error && <div className="al al-r" style={{ marginBottom: 8 }}>{error}</div>}
      <div className="form-row">
        <div className="form-lb">Amount Collected (AED)</div>
        <input
          className="form-in" type="number" min="1" max={cheque.amount - 1}
          placeholder={`e.g. ${Math.floor(cheque.amount / 2)}`}
          value={partialAmt} onChange={(e) => setPartialAmt(e.target.value)}
        />
      </div>
      {balance !== null && (
        <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8, padding: "6px 8px", background: "var(--sf)", borderRadius: 6 }}>
          Balance: {fmt(balance)} → new Upcoming cheque
        </div>
      )}
      <div className="form-row">
        <div className="form-lb">Balance Due Date</div>
        <input type="date" className="form-in" min={TODAY} value={balanceDue} onChange={(e) => setBalanceDue(e.target.value)} />
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <button
          className="btn btn-p" onClick={handleSave}
          disabled={!partialAmt || parseInt(partialAmt) <= 0 || parseInt(partialAmt) >= cheque.amount || !balanceDue}
        >
          ✓ Record Partial Payment
        </button>
        <button className="btn" onClick={onBack}>Cancel</button>
      </div>
    </div>
  );
}
