import { useState, useEffect } from "react";
import { useApp }              from "../../context/AppContext";
import { fmt }                 from "../../utils/format";
import { TODAY }               from "../../utils/dates";

const DEDUCTION_CATEGORIES = [
  "Property Damage",
  "Cleaning Fee",
  "Unpaid Utilities",
  "Unpaid Rent",
  "Lock / Key Replacement",
  "Paint & Repair",
  "HVAC Cleaning",
  "Other",
];

function buildStatement(tenant, contract, deductions, totalDeductions, refundAmount) {
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
  const lines = [
    "SECURITY DEPOSIT SETTLEMENT STATEMENT",
    "======================================",
    `Tenant:   ${tenant.name}`,
    `Unit:     ${contract.unit}`,
    `Date:     ${today}`,
    "",
    `Security Deposit Held:    AED ${fmt(contract.securityDeposit)}`,
  ];

  const nonEmpty = deductions.filter((d) => (d.category || d.reason).trim() || parseFloat(d.amount));
  if (nonEmpty.length > 0) {
    lines.push("Deductions:");
    nonEmpty.forEach((d) => {
      const label = d.category === "Other" ? (d.reason || "Other") : (d.category || d.reason || "Deduction");
      lines.push(`  - ${label}:${" ".repeat(Math.max(1, 20 - label.length))}AED ${fmt(parseFloat(d.amount) || 0)}`);
    });
  }

  lines.push(`  Total Deductions:         AED ${fmt(totalDeductions)}`);
  lines.push("");
  lines.push(`Refund Amount:            AED ${fmt(refundAmount)}`);

  return lines.join("\n");
}

export function SettleDepositDrawer({ tenant, contract, unit, onClose, isRevision }) {
  const { updateContract } = useApp();

  const initDeductions = isRevision && contract.depositDeductions?.length
    ? contract.depositDeductions.map((d) => ({
        category: DEDUCTION_CATEGORIES.includes(d.reason) ? d.reason : "Other",
        reason:   DEDUCTION_CATEGORIES.includes(d.reason) ? "" : (d.reason || ""),
        amount:   String(d.amount || ""),
      }))
    : [{ reason: "", amount: "" }];

  const [deductions,       setDeductions]       = useState(initDeductions);
  const [statement,        setStatement]        = useState("");
  const [manualEdit,       setManualEdit]       = useState(false);
  const [error,            setError]            = useState("");
  const [inspectionNotes,  setInspectionNotes]  = useState(isRevision ? (contract.inspectionNotes || "") : "");

  const totalDeductions = deductions.reduce((s, d) => s + (parseFloat(d.amount) || 0), 0);
  const refundAmount    = (contract.securityDeposit || 0) - totalDeductions;

  useEffect(() => {
    if (manualEdit) return;
    setStatement(buildStatement(tenant, contract, deductions, totalDeductions, refundAmount));
  }, [deductions, totalDeductions, refundAmount, manualEdit]);

  const setField = (i, field, val) =>
    setDeductions((ds) => ds.map((d, idx) => idx === i ? { ...d, [field]: val } : d));

  const addRow    = () => setDeductions((ds) => [...ds, { reason: "", amount: "" }]);
  const removeRow = (i) => setDeductions((ds) => ds.filter((_, idx) => idx !== i));

  const handleSettle = () => {
    if (refundAmount < 0) {
      setError("Total deductions exceed the security deposit amount."); return;
    }
    const savedDeductions = deductions
      .filter((d) => (d.category || d.reason).trim() || parseFloat(d.amount))
      .map((d) => ({ ...d, reason: d.category === "Other" ? d.reason : (d.category || d.reason) }));

    updateContract({
      ...contract,
      depositStatus:         isRevision ? "Revised" : "Settled",
      depositDeductions:     savedDeductions,
      depositRefundedAmount: refundAmount,
      depositSettledAt:      isRevision ? contract.depositSettledAt : new Date().toISOString(),
      inspectionNotes:       inspectionNotes.trim() || null,
      ...(isRevision && {
        history: [
          ...(contract.history || []),
          `Settlement revised — refund adjusted to ${fmt(refundAmount)} — ${TODAY}`,
        ],
      }),
    });
    onClose();
  };

  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer" style={{ width: 520 }}>
        <div className="drw-hd">
          <div className="drw-t">{isRevision ? "Revise Settlement" : "Settle Deposit"} — {tenant.name}</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="drw-bd">
          {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}

          <div className="sect-hd">Move-Out Inspection Notes</div>
          <textarea
            className="form-in"
            rows={3}
            placeholder="Condition of unit at handover, items to note, photos taken, etc…"
            value={inspectionNotes}
            onChange={(e) => setInspectionNotes(e.target.value)}
            style={{ resize: "vertical", marginBottom: 14 }}
          />

          <div style={{ display: "flex", gap: 16, marginBottom: 14, fontSize: 12 }}>
            <div>
              <span style={{ color: "var(--tx3)" }}>Deposit Held</span><br />
              <strong style={{ fontSize: 15 }}>AED {fmt(contract.securityDeposit)}</strong>
            </div>
            <div>
              <span style={{ color: "var(--tx3)" }}>Total Deductions</span><br />
              <strong style={{ fontSize: 15, color: totalDeductions > 0 ? "#DC2626" : "var(--tx)" }}>
                AED {fmt(totalDeductions)}
              </strong>
            </div>
            <div>
              <span style={{ color: "var(--tx3)" }}>Refund Amount</span><br />
              <strong style={{ fontSize: 15, color: refundAmount >= 0 ? "#15803D" : "#DC2626" }}>
                AED {fmt(refundAmount)}
              </strong>
            </div>
          </div>

          <div className="sect-hd">Deductions</div>
          {deductions.map((d, i) => (
            <div key={i} style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
              <div style={{ flex: 2, display: "flex", flexDirection: "column", gap: 4 }}>
                <select
                  className="form-in"
                  value={d.category || ""}
                  onChange={(e) => setField(i, "category", e.target.value)}
                >
                  <option value="">Select category…</option>
                  {DEDUCTION_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                {d.category === "Other" && (
                  <input
                    className="form-in"
                    placeholder="Specify reason"
                    value={d.reason}
                    onChange={(e) => setField(i, "reason", e.target.value)}
                  />
                )}
              </div>
              <input
                className="form-in"
                type="number"
                placeholder="AED"
                value={d.amount}
                onChange={(e) => setField(i, "amount", e.target.value)}
                style={{ flex: 1, minWidth: 80 }}
              />
              {deductions.length > 1 && (
                <button className="btn" style={{ fontSize: 12, padding: "4px 8px" }} onClick={() => removeRow(i)}>✕</button>
              )}
            </div>
          ))}
          <button className="btn" style={{ fontSize: 11, marginBottom: 16 }} onClick={addRow}>
            + Add Deduction
          </button>

          <div className="sect-hd" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>Settlement Statement</span>
            {manualEdit && (
              <button
                className="btn"
                style={{ fontSize: 11, padding: "2px 8px" }}
                onClick={() => { setManualEdit(false); }}
              >
                ↺ Reset from fields
              </button>
            )}
          </div>
          <textarea
            style={{
              width: "100%", height: 220, fontFamily: "monospace", fontSize: 11,
              background: "var(--sf)", border: "1px solid var(--bd)",
              borderRadius: 6, padding: 10, color: "var(--tx)",
              resize: "vertical", boxSizing: "border-box",
            }}
            value={statement}
            onChange={(e) => { setManualEdit(true); setStatement(e.target.value); }}
          />
        </div>

        <div className="drw-ft">
          <button className="btn btn-p" onClick={handleSettle}>{isRevision ? "Save Revision" : "Confirm & Settle"}</button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </>
  );
}
