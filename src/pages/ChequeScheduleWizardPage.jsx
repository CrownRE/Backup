import { useState, useEffect } from "react";
import { fmt }              from "../utils/format";
import { TODAY, addMonths } from "../utils/dates";

const COUNTS = [1, 2, 4, 6, 12];

function mkRow(type, label, due, amount, method = "cheque") {
  return { id: crypto.randomUUID(), type, label, due, amount, bank: "", chqNo: "", method };
}

const TH = {
  padding: "8px 10px", textAlign: "left", fontSize: 10, fontWeight: 700,
  color: "var(--tx3)", textTransform: "uppercase", letterSpacing: 0.5, whiteSpace: "nowrap",
};
const TD = { padding: "6px 8px", verticalAlign: "middle" };

const CELL_STYLE = {
  fontSize: 11, background: "var(--sf2)", border: "1px solid var(--bd)",
  borderRadius: 4, padding: "3px 6px", color: "var(--tx)", width: "100%", boxSizing: "border-box",
};

function SummaryRow({ label, value, color }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
      <span style={{ color: color || "var(--tx3)" }}>{label}</span>
      <span style={{ fontWeight: 600, color: color || "inherit" }}>{value}</span>
    </div>
  );
}

export function ChequeScheduleWizardPage() {
  const [rent,       setRent]       = useState(96000);
  const [leaseStart, setLeaseStart] = useState(TODAY);
  const [chqCount,   setChqCount]   = useState(4);
  const [deposit,    setDeposit]    = useState(2000);
  const [vatEnabled, setVatEnabled] = useState(false);
  const [vatMode,    setVatMode]    = useState("included");
  const [rows,       setRows]       = useState([]);

  function generate() {
    if (!leaseStart || rent <= 0) return;
    const mpc       = 12 / chqCount;
    const vatAmt    = vatEnabled ? Math.round(rent * 0.05) : 0;
    const totalRent = vatEnabled && vatMode === "included" ? rent + vatAmt : rent;
    const instAmt   = Math.round(totalRent / chqCount);
    const instType  = vatEnabled && vatMode === "included" ? "installment+vat" : "installment";
    const newRows   = [];

    for (let i = 0; i < chqCount; i++) {
      const label = instType === "installment+vat" ? `Installment ${i + 1} + VAT` : `Installment ${i + 1}`;
      newRows.push(mkRow(instType, label, addMonths(leaseStart, i * mpc), instAmt, "cheque"));
    }
    if (deposit > 0) {
      newRows.push(mkRow("securityDeposit", "Security Deposit", leaseStart, deposit, "cash"));
    }
    if (vatEnabled && vatMode === "separate" && vatAmt > 0) {
      newRows.push(mkRow("vat", "VAT (5% annual)", leaseStart, vatAmt, "cheque"));
    }
    setRows(newRows);
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { generate(); }, []);

  function updateRow(id, field, value) {
    setRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  }

  function changeType(id, type) {
    setRows(prev => {
      const instCount = prev.filter(r => r.type === "installment" || r.type === "installment+vat").length;
      return prev.map(r => {
        if (r.id !== id) return r;
        const label  = type === "installment"     ? `Installment ${instCount + 1}`
                     : type === "installment+vat" ? `Installment ${instCount + 1} + VAT`
                     : type === "securityDeposit" ? "Security Deposit"
                     : type === "vat"             ? "VAT (5% annual)"
                     : "Custom Payment";
        const method = type === "securityDeposit" ? "cash" : "cheque";
        return { ...r, type, label, method };
      });
    });
  }

  function addRow() {
    setRows(prev => [...prev, mkRow("custom", "Custom Payment", TODAY, 0, "cheque")]);
  }

  function removeRow(id) {
    setRows(prev => prev.filter(r => r.id !== id));
  }

  const cntIdx = COUNTS.indexOf(chqCount);

  // Summary
  const byType       = t => rows.filter(r => r.type === t);
  const sumAmt       = arr => arr.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const installTotal    = sumAmt(byType("installment"));
  const installVatTotal = sumAmt(byType("installment+vat"));
  const depositTotal    = sumAmt(byType("securityDeposit"));
  const vatTotal        = sumAmt(byType("vat"));
  const customTotal     = sumAmt(byType("custom"));
  const grandTotal      = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const vatAmt          = vatEnabled ? Math.round(rent * 0.05) : 0;
  const expected        = (rent || 0) + (deposit || 0) + (vatEnabled ? vatAmt : 0);
  const balanced        = grandTotal === expected;
  const diff            = grandTotal - expected;

  return (
    <div style={{ padding: "20px 24px 40px", maxWidth: 1200, margin: "0 auto" }}>

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Cheque Schedule Wizard</h2>
        <span style={{
          fontSize: 10, fontWeight: 700, background: "var(--ac)", color: "#fff",
          borderRadius: 4, padding: "2px 7px", letterSpacing: 0.5, textTransform: "uppercase",
        }}>Prototype</span>
      </div>
      <p style={{ margin: "0 0 20px", fontSize: 12, color: "var(--tx3)" }}>
        Configure a full payment schedule — installments, security deposit, VAT — before wiring into lease creation.
      </p>

      {/* Config Panel */}
      <div style={{
        background: "var(--sf)", border: "1px solid var(--bd)", borderRadius: 8,
        padding: "16px 20px", marginBottom: 20,
        display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "14px 24px",
      }}>

        {/* Annual Rent */}
        <div>
          <label style={{ fontSize: 10, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 4 }}>
            Annual Rent (AED)
          </label>
          <input type="number" className="inp" value={rent}
            onChange={e => setRent(Number(e.target.value))}
            style={{ width: "100%", boxSizing: "border-box" }} />
        </div>

        {/* Lease Start */}
        <div>
          <label style={{ fontSize: 10, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 4 }}>
            Lease Start
          </label>
          <input type="date" className="inp" value={leaseStart}
            onChange={e => setLeaseStart(e.target.value)}
            style={{ width: "100%", boxSizing: "border-box" }} />
        </div>

        {/* Installment Count */}
        <div>
          <label style={{ fontSize: 10, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 4 }}>
            Installments
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button className="btn" disabled={cntIdx <= 0}
              onClick={() => setChqCount(COUNTS[cntIdx - 1])}
              style={{ padding: "4px 12px", fontWeight: 700, fontSize: 16, lineHeight: 1 }}>−</button>
            <span style={{ fontSize: 16, fontWeight: 800, minWidth: 20, textAlign: "center" }}>{chqCount}</span>
            <button className="btn" disabled={cntIdx >= COUNTS.length - 1}
              onClick={() => setChqCount(COUNTS[cntIdx + 1])}
              style={{ padding: "4px 12px", fontWeight: 700, fontSize: 16, lineHeight: 1 }}>+</button>
            <span style={{ fontSize: 11, color: "var(--tx3)" }}>
              {chqCount === 1 ? "Annual" : chqCount === 12 ? "Monthly" : `Every ${12 / chqCount} months`}
            </span>
          </div>
        </div>

        {/* Security Deposit */}
        <div>
          <label style={{ fontSize: 10, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 4 }}>
            Security Deposit (AED)
          </label>
          <input type="number" className="inp" value={deposit}
            onChange={e => setDeposit(Number(e.target.value))}
            style={{ width: "100%", boxSizing: "border-box" }} />
        </div>

        {/* VAT */}
        <div>
          <label style={{ fontSize: 10, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 4 }}>
            VAT (5%)
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer" }}>
            <input type="checkbox" checked={vatEnabled} onChange={e => setVatEnabled(e.target.checked)} />
            Apply 5% VAT
            {vatEnabled && <span style={{ color: "var(--tx3)" }}>· {fmt(vatAmt)}</span>}
          </label>
          {vatEnabled && (
            <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
              {["included", "separate"].map(m => (
                <label key={m} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, cursor: "pointer" }}>
                  <input type="radio" name="vatMode" value={m} checked={vatMode === m} onChange={() => setVatMode(m)} />
                  {m === "included" ? "Included in each" : "Separate cheque"}
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Generate Button */}
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <button className="btn btn-p" onClick={generate} style={{ width: "100%", fontSize: 12 }}>
            ↺ Auto-Generate Schedule
          </button>
        </div>

        {/* Deposit bank note */}
        <div style={{ gridColumn: "1 / -1", fontSize: 10, color: "var(--tx3)", borderTop: "1px solid var(--bd)", paddingTop: 8, marginTop: 2 }}>
          Deposit account is auto-derived from the property's connected bank — no entry needed here.
        </div>
      </div>

      {/* Schedule Table */}
      <div style={{ border: "1px solid var(--bd)", borderRadius: 8, overflow: "hidden", marginBottom: 16 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
          <thead>
            <tr style={{ background: "var(--sf2)", borderBottom: "1px solid var(--bd)" }}>
              <th style={{ ...TH, width: 28, textAlign: "center" }}>#</th>
              <th style={{ ...TH, width: 150 }}>Type</th>
              <th style={TH}>Label</th>
              <th style={{ ...TH, width: 110 }}>Cheque No.</th>
              <th style={{ ...TH, width: 130 }}>Due Date</th>
              <th style={{ ...TH, width: 100, textAlign: "right" }}>Amount (AED)</th>
              <th style={{ ...TH, width: 150 }}>Tenant's Bank</th>
              <th style={{ ...TH, width: 100 }}>Method</th>
              <th style={{ ...TH, width: 32 }}></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ padding: 24, textAlign: "center", color: "var(--tx3)", fontSize: 12 }}>
                  No rows yet — click "↺ Auto-Generate Schedule" to populate.
                </td>
              </tr>
            ) : rows.map((r, i) => {
              const typeColor = r.type === "installment"     ? "var(--tx)"
                              : r.type === "installment+vat" ? "#8B5CF6"
                              : r.type === "securityDeposit" ? "#059669"
                              : r.type === "vat"             ? "#D97706"
                              : "var(--ac)";
              return (
                <tr key={r.id} style={{ borderBottom: "1px solid var(--bd)", background: i % 2 === 0 ? "transparent" : "var(--sf)" }}>

                  {/* # */}
                  <td style={{ ...TD, textAlign: "center", color: "var(--tx3)", fontWeight: 700, fontSize: 11 }}>{i + 1}</td>

                  {/* Type */}
                  <td style={TD}>
                    <select value={r.type} onChange={e => changeType(r.id, e.target.value)}
                      style={{ ...CELL_STYLE, fontWeight: 700, color: typeColor }}>
                      <option value="installment">Installment</option>
                      <option value="installment+vat">Installment + VAT</option>
                      <option value="securityDeposit">Security Deposit</option>
                      <option value="vat">VAT</option>
                      <option value="custom">Custom</option>
                    </select>
                  </td>

                  {/* Label */}
                  <td style={TD}>
                    <input type="text" value={r.label} onChange={e => updateRow(r.id, "label", e.target.value)}
                      style={CELL_STYLE} />
                  </td>

                  {/* Cheque No. */}
                  <td style={TD}>
                    <input type="text" value={r.chqNo} onChange={e => updateRow(r.id, "chqNo", e.target.value)}
                      placeholder="e.g. 000123"
                      style={{ ...CELL_STYLE, fontFamily: "monospace" }} />
                  </td>

                  {/* Due */}
                  <td style={TD}>
                    <input type="date" value={r.due} onChange={e => updateRow(r.id, "due", e.target.value)}
                      style={CELL_STYLE} />
                  </td>

                  {/* Amount */}
                  <td style={TD}>
                    <input type="number" value={r.amount} onChange={e => updateRow(r.id, "amount", Number(e.target.value))}
                      style={{ ...CELL_STYLE, textAlign: "right", fontWeight: 700 }} />
                  </td>

                  {/* Tenant's Bank */}
                  <td style={TD}>
                    <input type="text" value={r.bank}
                      onChange={e => updateRow(r.id, "bank", e.target.value)}
                      placeholder={r.method === "cash" ? "Cash (no bank)" : "e.g. Emirates NBD, FAB…"}
                      style={CELL_STYLE} />
                  </td>

                  {/* Method */}
                  <td style={TD}>
                    <select value={r.method} onChange={e => updateRow(r.id, "method", e.target.value)}
                      style={CELL_STYLE}>
                      <option value="cheque">Cheque</option>
                      <option value="cash">Cash</option>
                      <option value="transfer">Transfer</option>
                    </select>
                  </td>

                  {/* Remove */}
                  <td style={{ ...TD, textAlign: "center" }}>
                    <button onClick={() => removeRow(r.id)}
                      style={{ background: "none", border: "none", color: "var(--tx3)", cursor: "pointer", fontSize: 15, padding: "2px 5px", borderRadius: 3, lineHeight: 1 }}
                      title="Remove row">×</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Add Row */}
        <div style={{ padding: "8px 12px", borderTop: rows.length > 0 ? "1px solid var(--bd)" : "none", background: "var(--sf)" }}>
          <button className="btn" onClick={addRow} style={{ fontSize: 11 }}>+ Add Row</button>
        </div>
      </div>

      {/* Summary Footer */}
      <div style={{ background: "var(--sf)", border: "1px solid var(--bd)", borderRadius: 8, padding: "16px 20px" }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>Summary</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "5px 48px", marginBottom: 14 }}>
          {installTotal > 0 && (
            <SummaryRow label={`Installments (${byType("installment").length})`} value={fmt(installTotal)} />
          )}
          {installVatTotal > 0 && (
            <SummaryRow label={`Installments + VAT (${byType("installment+vat").length})`} value={fmt(installVatTotal)} color="#8B5CF6" />
          )}
          {depositTotal > 0 && (
            <SummaryRow label={`Security Deposit (${byType("securityDeposit").length})`} value={fmt(depositTotal)} color="#059669" />
          )}
          {vatTotal > 0 && (
            <SummaryRow label={`VAT (${byType("vat").length})`} value={fmt(vatTotal)} color="#D97706" />
          )}
          {customTotal > 0 && (
            <SummaryRow label={`Custom (${byType("custom").length})`} value={fmt(customTotal)} />
          )}
          {rows.length === 0 && (
            <span style={{ color: "var(--tx3)", fontSize: 12 }}>No rows in schedule.</span>
          )}
        </div>

        <div style={{ borderTop: "1px solid var(--bd)", paddingTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>Grand Total: {fmt(grandTotal)}</div>
            <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>
              Expected: {fmt(expected)}
              {vatEnabled && vatMode === "included" && (
                <span style={{ marginLeft: 8, color: "#D97706" }}>· {fmt(vatAmt)} VAT included within installments</span>
              )}
            </div>
          </div>
          <div style={{
            fontSize: 12, fontWeight: 700, padding: "6px 14px", borderRadius: 6,
            background: balanced ? "#05966920" : "#ef444420",
            color:      balanced ? "#059669"   : "#ef4444",
            border:    `1px solid ${balanced ? "#05966950" : "#ef444450"}`,
          }}>
            {rows.length === 0 ? "—"
              : balanced ? "✓ Balanced"
              : diff > 0  ? `+${fmt(diff)} over`
              :             `${fmt(Math.abs(diff))} under`}
          </div>
        </div>
      </div>
    </div>
  );
}
