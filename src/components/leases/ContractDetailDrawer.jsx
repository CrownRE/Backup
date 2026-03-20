import { useState, useMemo } from "react";
import { useApp, useDark }  from "../../context/AppContext";
import { usePermission }    from "../../hooks/usePermission";
import { fmt }               from "../../utils/format";
import { computePaymentInfo } from "../../utils/cheques";
import { getStatusColor }   from "../../constants/statusColors";
import { fmtTS }             from "../../utils/format";
import { Drawer }           from "../layout/Drawer";
import { ChequeDrawer }     from "../cheques/ChequeDrawer";

const TYPE_LABEL = {
  installment:       "Installment",
  "installment+vat": "Inst. + VAT",
  securityDeposit:   "Deposit",
  vat:               "VAT",
  commission:        "Commission",
  renewal:           "Renewal",
  other:             "Other",
  custom:            "Payment",
};

function typeLabel(c) {
  if (c.isDeposit || c.isDepositCheque) return "Deposit";
  if (c.isVatCheque)  return "VAT";
  if (c.isCompanyCharge) return "Company";
  if (TYPE_LABEL[c.type]) return TYPE_LABEL[c.type];
  if (c.label) return c.label;
  // Infer from cheque fields when type is absent (seed data)
  if (c.vatAmount > 0) return "Inst. + VAT";
  return "Installment";
}

const BULK_VOID_REASONS = [
  "Tenant changing bank account",
  "Lease cancelled before start",
  "Tenant request — new cheques to be issued",
  "Deal did not proceed",
];

export function ContractDetailDrawer({ contract, tenant, onClose }) {
  const { cheques, expenses, role, updateCheque } = useApp();
  const { dark } = useDark();
  const { canVoidCheque } = usePermission();
  const [openCheque, setOpenCheque] = useState(null);
  const [bulkVoidMode, setBulkVoidMode] = useState(false);
  const [bulkNote, setBulkNote] = useState("");

  const contractCheques = useMemo(
    () => cheques.filter(c =>
      c.contractId === contract.id ||
      (!c.contractId && c.tenant === contract.tenant &&
        c.due >= contract.leaseStart && c.due <= contract.leaseEnd)
    ),
    [cheques, contract.id, contract.tenant, contract.leaseStart, contract.leaseEnd]
  );

  const voidableCheques = useMemo(
    () => contractCheques.filter(c => ["Upcoming", "Replacement Chq", "Collected"].includes(c.status)),
    [contractCheques]
  );

  const handleBulkVoid = () => {
    const ts = fmtTS();
    voidableCheques.forEach(c => {
      updateCheque({
        ...c,
        status: "Voided",
        history: [...(c.history || []), `Returned to tenant by Admin: ${bulkNote} — ${ts}`],
      });
    });
    setBulkVoidMode(false);
    setBulkNote("");
  };

  const attestationExpenses = useMemo(
    () => expenses.filter(e => e.tenantId === contract.tenantId && e.type === "Attestation"),
    [expenses, contract.tenantId]
  );

  // Build unit label
  const unitLabel = [contract.unit, ...(contract.additionalUnitNames || []), ...(contract.subUnits?.map(s => s.unit) || [])].filter(Boolean).join(", ");

  return (
    <>
      <Drawer
        title={`Contract — ${tenant?.name || contract.tenant}`}
        onClose={onClose}
        footer={<button className="btn" onClick={onClose}>Close</button>}
      >
        {/* Contract Summary */}
        <div style={{ marginBottom: 16 }}>
          <div className="sect-hd">Contract Info</div>
          <div className="info-row"><span className="info-lb">Unit</span>       <span className="info-vl">{unitLabel}</span></div>
          <div className="info-row"><span className="info-lb">Property</span>  <span className="info-vl">{contract.prop}</span></div>
          <div className="info-row"><span className="info-lb">Period</span>     <span className="info-vl">{contract.leaseStart} → {contract.leaseEnd}</span></div>
          <div className="info-row"><span className="info-lb">Rent</span>       <span className="info-vl" style={{ fontWeight: 700 }}>{fmt(contract.rent)}</span></div>
          <div className="info-row"><span className="info-lb">Contract #</span> <span className="info-vl">{contract.contractNo || "—"}</span></div>
          <div className="info-row">
            <span className="info-lb">Status</span>
            <span className="info-vl">
              <span style={{
                fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 10,
                background: getStatusColor(contract.status, dark) + "22",
                color: getStatusColor(contract.status, dark),
              }}>{contract.status}</span>
            </span>
          </div>
        </div>

        {/* Payment Schedule */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <div className="sect-hd" style={{ margin: 0 }}>Payment Schedule ({contractCheques.length})</div>
          {canVoidCheque && voidableCheques.length > 0 && !bulkVoidMode && (
            <button className="btn" style={{ fontSize: 11, color: "#6B7280", borderColor: "#D1D5DB" }}
              onClick={() => setBulkVoidMode(true)}>
              Return All to Tenant ({voidableCheques.length})
            </button>
          )}
        </div>
        {bulkVoidMode && (
          <div style={{ border: "1px solid var(--bd)", borderRadius: 6, padding: 12, marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: "var(--tx2)", marginBottom: 8 }}>
              Void {voidableCheques.length} cheque{voidableCheques.length !== 1 ? "s" : ""} (Upcoming / Collected) — select reason:
            </div>
            <select className="form-in" style={{ marginBottom: 8 }}
              value={bulkNote} onChange={(e) => setBulkNote(e.target.value)}>
              <option value="">— Select reason —</option>
              {BULK_VOID_REASONS.map(r => <option key={r}>{r}</option>)}
            </select>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn" style={{ background: "#6B7280", color: "#fff", border: "none" }}
                disabled={!bulkNote} onClick={handleBulkVoid}>
                Void All
              </button>
              <button className="btn" onClick={() => { setBulkVoidMode(false); setBulkNote(""); }}>Cancel</button>
            </div>
          </div>
        )}
        <div style={{ border: "1px solid var(--bd)", borderRadius: 8, overflow: "hidden", marginBottom: 16 }}>
          {contractCheques.length === 0 && (
            <div style={{ padding: "12px 14px", fontSize: 12, color: "var(--tx3)" }}>No payments found.</div>
          )}
          {contractCheques.map((c, i) => {
            const amount = c.totalWithVat || c.amount;
            const statusColor = getStatusColor(c.status, dark);
            return (
              <div
                key={c.id}
                style={{
                  display: "flex", alignItems: "center", gap: 8,
                  padding: "7px 10px",
                  borderBottom: i < contractCheques.length - 1 ? "1px solid var(--bd)" : "none",
                  fontSize: 11,
                  background: i % 2 === 0 ? "transparent" : "var(--sf)",
                  cursor: "pointer",
                }}
                onClick={() => setOpenCheque(c)}
              >
                <span style={{ fontWeight: 700, color: "var(--ac)", minWidth: 22 }}>{i + 1}</span>
                <span style={{ flex: 1, color: "var(--tx3)", fontSize: 10 }}>
                  {typeLabel(c)}{c.label && c.label !== typeLabel(c) ? ` — ${c.label}` : ""}
                </span>
                <span style={{ color: "var(--tx3)", fontSize: 10, minWidth: 80 }}>{c.due}</span>
                <div style={{ minWidth: 72, textAlign: "right" }}>
                  <strong style={{ color: "var(--tx)" }}>{fmt(amount)}</strong>
                  {c.vatAmount > 0 && (
                    <div style={{ fontSize: 9, color: "var(--tx3)", fontWeight: 400 }}>
                      {fmt(c.amount)} + {fmt(c.vatAmount)} VAT
                    </div>
                  )}
                </div>
                <span style={{
                  fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 8,
                  background: statusColor + "22", color: statusColor, minWidth: 60, textAlign: "center",
                }}>{c.status}</span>
                <span style={{ fontSize: 12, color: "var(--tx3)" }}>↗</span>
              </div>
            );
          })}
        </div>

        {/* Attestation Expenses */}
        {attestationExpenses.length > 0 && (
          <>
            <div className="sect-hd">Attestation Expenses</div>
            <div style={{ border: "1px solid var(--bd)", borderRadius: 8, overflow: "hidden", marginBottom: 16 }}>
              {attestationExpenses.map((e, i) => (
                <div key={e.id} style={{
                  display: "flex", alignItems: "center", gap: 8,
                  padding: "7px 10px",
                  borderBottom: i < attestationExpenses.length - 1 ? "1px solid var(--bd)" : "none",
                  fontSize: 11,
                }}>
                  <span style={{ flex: 1, color: "var(--tx3)", fontSize: 10 }}>{e.description || "Attestation fee"}</span>
                  <span style={{ color: "var(--tx3)", fontSize: 10 }}>{e.date}</span>
                  <strong style={{ color: "var(--tx)" }}>{fmt(e.amount)}</strong>
                  <span style={{
                    fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 8,
                    background: "#D1FAE522", color: "#059669",
                  }}>Paid</span>
                </div>
              ))}
            </div>
          </>
        )}
      </Drawer>

      {/* Nested ChequeDrawer */}
      {openCheque && (
        <ChequeDrawer
          cheque={openCheque}
          role={role}
          paymentInfo={computePaymentInfo(openCheque.id, cheques)}
          onClose={() => setOpenCheque(null)}
          onUpdate={(updated) => { updateCheque(updated); setOpenCheque(updated); }}
        />
      )}
    </>
  );
}
