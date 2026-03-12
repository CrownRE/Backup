import { useState } from "react";
import { useApp }   from "../../context/AppContext";
import { fmt }      from "../../utils/format";
import { SettleDepositDrawer } from "../../components/finance/SettleDepositDrawer";
import { PropertyFilter }      from "../../components/filters/PropertyFilter";

function DepositStatementModal({ tenant, contract, onClose }) {
  const lines = [
    "SECURITY DEPOSIT SETTLEMENT STATEMENT",
    "======================================",
    `Tenant:   ${tenant.name}`,
    `Unit:     ${contract.unit}`,
    `Settled:  ${contract.depositSettledAt ? new Date(contract.depositSettledAt).toLocaleDateString("en-GB", { day:"2-digit", month:"long", year:"numeric" }) : "—"}`,
    "",
    `Security Deposit Held:    ${fmt(contract.securityDeposit)}`,
  ];
  if (contract.depositDeductions?.length > 0) {
    lines.push("Deductions:");
    contract.depositDeductions.forEach((d) => {
      lines.push(`  - ${d.reason || "Deduction"}:${" ".repeat(Math.max(1, 20 - (d.reason || "Deduction").length))}${fmt(parseFloat(d.amount) || 0)}`);
    });
    const total = contract.depositDeductions.reduce((s, d) => s + (parseFloat(d.amount) || 0), 0);
    lines.push(`  Total Deductions:         ${fmt(total)}`);
  }
  const totalDeductions = (contract.depositDeductions || []).reduce((s, d) => s + (parseFloat(d.amount) || 0), 0);
  const refund   = contract.depositRefundedAmount || 0;
  const retained = contract.securityDeposit - totalDeductions - refund;
  lines.push("");
  lines.push(`Refund Amount:            ${fmt(refund)}`);
  lines.push(`Retained / Forfeited:     ${fmt(Math.max(0, retained))}`);

  return (
    <>
      <div className="ovl" style={{ zIndex: 60 }} onClick={onClose} />
      <div className="drawer" style={{ width: 480 }}>
        <div className="drw-hd">
          <div className="drw-t">Settlement Statement — {tenant.name}</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="drw-bd">
          <textarea
            readOnly
            style={{
              width: "100%", height: 260, fontFamily: "monospace", fontSize: 11,
              background: "var(--sf)", border: "1px solid var(--bd)",
              borderRadius: 6, padding: 10, color: "var(--tx)",
              resize: "none", boxSizing: "border-box",
            }}
            value={lines.join("\n")}
          />
        </div>
        <div className="drw-ft">
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </>
  );
}

export function DepositsView() {
  const { contracts, tenants, units, properties } = useApp();
  const [depositDrawer, setDepositDrawer] = useState(null); // { tenant, contract, unit }
  const [stmtModal,     setStmtModal]     = useState(null); // { tenant, contract }
  const [depositTab,    setDepositTab]    = useState("held");
  const [propFilter,    setPropFilter]    = useState("All");

  const depositContracts = contracts.filter((c) => (c.securityDeposit || 0) > 0);
  const heldContracts    = depositContracts.filter((c) => !["Settled", "Revised"].includes(c.depositStatus));
  const settledContracts = depositContracts.filter((c) => ["Settled", "Revised"].includes(c.depositStatus));

  // Enrich held contracts with derived bank account
  const heldWithBank = heldContracts.map((c) => ({
    ...c,
    bankAccount: properties.find((p) => p.id === c.propId)?.bank || "—",
  }));

  // Dashboard aggregates
  const totalHeld     = heldContracts.reduce((s, c) => s + (c.securityDeposit || 0), 0);
  const depositsByBank = heldWithBank.reduce((acc, c) => {
    if (!acc[c.bankAccount]) acc[c.bankAccount] = { total: 0, count: 0 };
    acc[c.bankAccount].total += c.securityDeposit || 0;
    acc[c.bankAccount].count += 1;
    return acc;
  }, {});

  // Filtered held list
  const filteredHeld = heldWithBank.filter(
    (c) => propFilter === "All" || c.propId === propFilter
  );

  return (
    <>
      {depositDrawer && (
        <SettleDepositDrawer
          tenant={depositDrawer.tenant}
          contract={depositDrawer.contract}
          unit={depositDrawer.unit}
          isRevision={depositDrawer.isRevision}
          onClose={() => setDepositDrawer(null)}
        />
      )}
      {stmtModal && (
        <DepositStatementModal
          tenant={stmtModal.tenant}
          contract={stmtModal.contract}
          onClose={() => setStmtModal(null)}
        />
      )}

      <div>
        <div className="sect-hd" style={{ fontSize: 15, marginBottom: 12 }}>Security Deposits</div>

        {/* Summary dashboard */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>
          <div style={{ background: "var(--sf)", border: "1px solid var(--bd)", borderRadius: 8, padding: "10px 16px", minWidth: 140 }}>
            <div style={{ fontSize: 10, color: "var(--tx3)", fontWeight: 700, textTransform: "uppercase", marginBottom: 4 }}>Total Held</div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{fmt(totalHeld)}</div>
            <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>{heldContracts.length} deposit{heldContracts.length !== 1 ? "s" : ""}</div>
          </div>
          {Object.entries(depositsByBank).map(([bank, { total, count }]) => (
            <div key={bank} style={{ background: "var(--sf)", border: "1px solid var(--bd)", borderRadius: 8, padding: "10px 16px", minWidth: 140 }}>
              <div style={{ fontSize: 10, color: "var(--tx3)", fontWeight: 700, textTransform: "uppercase", marginBottom: 4 }}>{bank}</div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{fmt(total)}</div>
              <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>{count} deposit{count !== 1 ? "s" : ""}</div>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 4, marginBottom: 16 }}>
          {[["held", `Held (${heldContracts.length})`], ["settled", `Settled (${settledContracts.length})`]].map(([id, label]) => (
            <button
              key={id}
              className="btn"
              style={{
                fontSize: 12, padding: "5px 14px",
                background: depositTab === id ? "var(--ac)" : undefined,
                color:      depositTab === id ? "#fff"      : undefined,
                fontWeight: depositTab === id ? 700         : undefined,
              }}
              onClick={() => setDepositTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {depositTab === "held" && (
          <>
            <div style={{ marginBottom: 12 }}>
              <PropertyFilter properties={properties} value={propFilter} onChange={setPropFilter} valueKey="id" />
            </div>
            {filteredHeld.length === 0 ? (
              <div style={{ color: "var(--tx3)", fontSize: 13 }}>
                {heldContracts.length === 0 ? "No held deposits." : "No deposits match the selected property."}
              </div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, background: "var(--sf)", border: "1px solid var(--bd)", borderRadius: 10, overflow: "hidden" }}>
                <thead>
                  <tr style={{ background: "var(--sf2)" }}>
                    <th style={{ padding: "8px 14px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Tenant</th>
                    <th style={{ padding: "8px 14px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Unit</th>
                    <th style={{ padding: "8px 14px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Property</th>
                    <th style={{ padding: "8px 14px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Bank Account</th>
                    <th style={{ padding: "8px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Deposit</th>
                    <th style={{ padding: "8px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHeld.map((c) => {
                    const t    = tenants.find((ten) => ten.id === c.tenantId);
                    const unit = units.find((u) => u.id === c.unitId);
                    return (
                      <tr key={c.id} style={{ borderTop: "1px solid var(--bd)" }}>
                        <td style={{ padding: "10px 14px" }}><strong>{t?.name || c.tenant}</strong></td>
                        <td style={{ padding: "10px 14px", color: "var(--tx2)" }}>{c.unit}</td>
                        <td style={{ padding: "10px 14px", color: "var(--tx2)" }}>{c.prop}</td>
                        <td style={{ padding: "10px 14px", color: "var(--tx2)", fontSize: 11 }}>{c.bankAccount}</td>
                        <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                          {fmt(c.securityDeposit)}
                        </td>
                        <td style={{ padding: "10px 14px", textAlign: "right" }}>
                          <button
                            className="btn btn-p"
                            style={{ fontSize: 11, padding: "4px 12px" }}
                            onClick={() => setDepositDrawer({ tenant: t || { name: c.tenant }, contract: c, unit })}
                          >
                            Settle / Refund
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </>
        )}

        {depositTab === "settled" && (
          <>
            {settledContracts.length === 0 ? (
              <div style={{ color: "var(--tx3)", fontSize: 13 }}>No settled deposits yet.</div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, background: "var(--sf)", border: "1px solid var(--bd)", borderRadius: 10, overflow: "hidden" }}>
                <thead>
                  <tr style={{ background: "var(--sf2)" }}>
                    <th style={{ padding: "8px 14px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Tenant</th>
                    <th style={{ padding: "8px 14px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Unit</th>
                    <th style={{ padding: "8px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Deposit</th>
                    <th style={{ padding: "8px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Refunded</th>
                    <th style={{ padding: "8px 14px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Settled On</th>
                    <th style={{ padding: "8px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {settledContracts.map((c) => {
                    const t = tenants.find((ten) => ten.id === c.tenantId);
                    return (
                      <tr key={c.id} style={{ borderTop: "1px solid var(--bd)" }}>
                        <td style={{ padding: "10px 14px" }}><strong>{t?.name || c.tenant}</strong></td>
                        <td style={{ padding: "10px 14px", color: "var(--tx2)" }}>{c.unit}</td>
                        <td style={{ padding: "10px 14px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                          {fmt(c.securityDeposit)}
                        </td>
                        <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700, color: "#15803D", fontVariantNumeric: "tabular-nums" }}>
                          {fmt(c.depositRefundedAmount || 0)}
                        </td>
                        <td style={{ padding: "10px 14px", color: "var(--tx2)" }}>
                          {c.depositSettledAt ? new Date(c.depositSettledAt).toLocaleDateString("en-GB") : "—"}
                        </td>
                        <td style={{ padding: "10px 14px", textAlign: "right" }}>
                          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                            <button
                              className="btn"
                              style={{ fontSize: 11, padding: "4px 12px", color: "#2563EB", borderColor: "#BFDBFE" }}
                              onClick={() => setDepositDrawer({ tenant: t || { name: c.tenant }, contract: c, unit: units.find((u) => u.id === c.unitId), isRevision: true })}
                            >
                              Revise
                            </button>
                            <button
                              className="btn"
                              style={{ fontSize: 11, padding: "4px 12px" }}
                              onClick={() => setStmtModal({ tenant: t || { name: c.tenant }, contract: c })}
                            >
                              Statement
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>
    </>
  );
}
