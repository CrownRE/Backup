import { useState } from "react";
import { useApp }    from "../../context/AppContext";
import { fmt, fmtTS } from "../../utils/format";

export function MaintenanceDrawer({ property, onClose }) {
  const { logMaintenance, role } = useApp();

  const [date,            setDate]            = useState(new Date().toISOString().split("T")[0]);
  const [description,     setDescription]     = useState("");
  const [provider,        setProvider]        = useState("");
  const [invoiceRef,      setInvoiceRef]      = useState("");
  const [cost,            setCost]            = useState("");
  const [paidFromReserve, setPaidFromReserve] = useState(false);
  const [error,           setError]           = useState("");

  const reserveBalance = property.maintenanceReserveBalance || 0;
  const costNum        = parseFloat(cost) || 0;
  const willGoNegative = paidFromReserve && costNum > reserveBalance;

  const handleSubmit = () => {
    setError("");
    if (!date)                { setError("Date is required."); return; }
    if (!description.trim())  { setError("Description is required."); return; }
    if (!provider.trim())     { setError("Service provider is required."); return; }
    if (!cost || costNum <= 0){ setError("Cost must be greater than 0."); return; }
    if (paidFromReserve && costNum > reserveBalance) { setError("Cost exceeds reserve balance. Use Owner Expense or reduce the amount."); return; }

    logMaintenance(property.id, {
      id:             `ml_${crypto.randomUUID()}`,
      propId:         property.id,
      date,
      description:    description.trim(),
      provider:       provider.trim(),
      invoiceRef:     invoiceRef.trim() || null,
      cost:           costNum,
      paidFromReserve,
      createdBy:      role,
      createdAt:      fmtTS(),
    });
    onClose();
  };

  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer">
        <div className="drw-hd">
          <div className="drw-t">Log Maintenance — {property.name}</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="drw-bd">
          {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}

          <div className="sect-hd">Maintenance Details</div>

          <div className="form-row">
            <div className="form-lb">Date *</div>
            <input className="form-in" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Description *</div>
            <input className="form-in" placeholder="e.g. AC repair Unit 402, lobby plumbing"
              value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Service Provider *</div>
            <input className="form-in" placeholder="e.g. Al Maha HVAC Services"
              value={provider} onChange={(e) => setProvider(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Invoice Ref.</div>
            <input className="form-in" placeholder="e.g. INV-2026-0042 (optional)"
              value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Cost (AED) *</div>
            <input className="form-in" type="number" min="0" placeholder="e.g. 2500"
              value={cost} onChange={(e) => setCost(e.target.value)} />
          </div>

          <div className="sect-hd">Payment Source</div>

          <div style={{ background: "var(--sf2)", border: "1px solid var(--bd)", borderRadius: 8, padding: 10, marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 11, color: "var(--tx3)", fontWeight: 600 }}>Available Reserve Balance</span>
              <span style={{ fontSize: 13, fontWeight: 800, color: reserveBalance > 0 ? "#15803D" : "#DC2626" }}>
                {fmt(reserveBalance)}
              </span>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 12.5 }}>
              <input type="checkbox" checked={paidFromReserve} onChange={(e) => setPaidFromReserve(e.target.checked)}
                style={{ width: 14, height: 14 }} />
              Paid from Maintenance Reserve
            </label>
          </div>

          {willGoNegative && (
            <div className="al al-r" style={{ marginBottom: 10 }}>
              Reserve balance will go negative ({fmt(reserveBalance - costNum)}) after this entry.
              Consider using Owner Expense instead.
            </div>
          )}

          {!paidFromReserve && (
            <div className="al al-b" style={{ marginBottom: 10 }}>
              This will be recorded as an Owner Expense — not deducted from reserve.
            </div>
          )}
        </div>

        <div className="drw-ft">
          <button className="btn btn-p" onClick={handleSubmit}>Log Maintenance</button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </>
  );
}
