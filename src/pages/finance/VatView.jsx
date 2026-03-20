import { useState } from "react";
import { useApp }   from "../../context/AppContext";
import { fmt }      from "../../utils/format";
import { TODAY }    from "../../utils/dates";
import { FileVatReturnDrawer } from "../../components/finance/FileVatReturnDrawer";
import {
  ownerQuarterKey, ownerQuarterLabel, ownerQuarterDeadline,
  ownerRecentQuarters, MONTHS_ABB,
} from "../../utils/quarters";

function exportVatStatement(owner, qKey, cheques, filed) {
  const label    = ownerQuarterLabel(qKey);
  const totalBase = cheques.reduce((s, c) => s + (c.amount    || 0), 0);
  const totalVat  = cheques.reduce((s, c) => s + (c.vatAmount || 0), 0);
  const SEP = "─".repeat(64);
  const lines = [
    "VAT RETURN STATEMENT",
    "UAE Federal Tax Authority",
    SEP,
    `Owner:        ${owner.name}`,
    `TRN:          ${owner.trn || "N/A"}`,
    `VAT Period:   ${label}`,
    `Properties:   ${[...new Set(cheques.map((c) => c.prop))].join(", ") || "—"}`,
    ...(filed ? [
      `Filed Date:   ${filed.filedAt}`,
      `FTA Ref.:     ${filed.ref}`,
      `VAT Filed:    AED ${Number(filed.vatFiled).toLocaleString("en-AE")}`,
    ] : []),
    SEP,
    "CHEQUE DETAIL",
    SEP,
    "Chq No.        Tenant                    Unit         Due Date    Base (AED)    VAT (AED)",
    ...cheques.map((c) => [
      (c.no     || "").padEnd(15),
      (c.tenant || "").padEnd(26),
      (c.unit   || "").padEnd(13),
      c.due,
      String((c.amount    || 0).toLocaleString("en-AE")).padStart(12),
      String((c.vatAmount || 0).toLocaleString("en-AE")).padStart(12),
    ].join("  ")),
    SEP,
    `Total Base Rent:     AED ${totalBase.toLocaleString("en-AE")}`,
    `Total VAT Output:    AED ${totalVat.toLocaleString("en-AE")}`,
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `VAT_${owner.trn || owner.name}_${qKey}.txt` });
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

export function VatView() {
  const { properties, cheques, owners, vatReturns } = useApp();
  const [vatDrawer,    setVatDrawer]    = useState(null); // { owner, propNames, period, vatCollected, cheques }
  const [vatDrilldown, setVatDrilldown] = useState(null); // { ownerId, period }

  const clearedCheques = cheques.filter((c) => c.status === "Cleared");
  const vatProperties  = properties.filter((p) => p.vatTrnOwnerId);
  const vatOwners      = owners.filter((o) => vatProperties.some((p) => p.vatTrnOwnerId === o.id));

  const vatClearedAll = cheques.filter((c) => c.status === "Cleared" && (c.vatAmount || 0) > 0);
  const vatByBank     = Object.entries(
    vatClearedAll.reduce((acc, c) => {
      if (!acc[c.bank]) acc[c.bank] = { total: 0, count: 0 };
      acc[c.bank].total += c.vatAmount;
      acc[c.bank].count += 1;
      return acc;
    }, {})
  );
  const totalVatAll   = vatClearedAll.reduce((s, c) => s + c.vatAmount, 0);

  return (
    <>
      {vatDrawer && (
        <FileVatReturnDrawer
          owner={vatDrawer.owner}
          propNames={vatDrawer.propNames}
          period={vatDrawer.period}
          vatCollected={vatDrawer.vatCollected}
          cheques={vatDrawer.cheques}
          onExport={exportVatStatement}
          onClose={() => setVatDrawer(null)}
        />
      )}

      <div style={{ marginBottom: 32 }}>
        <div className="sect-hd" style={{ fontSize: 15, marginBottom: 16 }}>VAT Accounts</div>

        {vatByBank.length > 0 && (
          <div style={{ marginBottom: 24, background: "var(--sf)", border: "1px solid var(--bd)", borderRadius: 10, overflow: "hidden" }}>
            <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--bd)", fontWeight: 700, fontSize: 13 }}>
              VAT in Bank Accounts
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ background: "var(--sf2)" }}>
                  <th style={{ padding: "7px 16px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Bank Account</th>
                  <th style={{ padding: "7px 16px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>VAT Collected (AED)</th>
                  <th style={{ padding: "7px 16px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Cheques</th>
                </tr>
              </thead>
              <tbody>
                {vatByBank.map(([bank, { total, count }]) => (
                  <tr key={bank} style={{ borderTop: "1px solid var(--bd)" }}>
                    <td style={{ padding: "8px 16px", fontWeight: 600 }}>{bank}</td>
                    <td style={{ padding: "8px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "#D97706", fontWeight: 700 }}>
                      {fmt(total)}
                    </td>
                    <td style={{ padding: "8px 16px", textAlign: "right", color: "var(--tx3)" }}>{count}</td>
                  </tr>
                ))}
                <tr style={{ borderTop: "2px solid var(--bd)", background: "var(--sf2)" }}>
                  <td style={{ padding: "8px 16px", fontWeight: 700 }}>Total</td>
                  <td style={{ padding: "8px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 800 }}>
                    {fmt(totalVatAll)}
                  </td>
                  <td style={{ padding: "8px 16px", textAlign: "right", fontWeight: 700, color: "var(--tx3)" }}>
                    {vatClearedAll.length}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {vatOwners.length === 0 && (
          <div style={{ color: "var(--tx3)", fontSize: 13, padding: "16px 0" }}>
            No properties have a VAT TRN designated. Edit a property to assign one.
          </div>
        )}

        {vatOwners.map((owner) => {
          const ownerProps     = vatProperties.filter((p) => p.vatTrnOwnerId === owner.id);
          const periodStart    = owner.vatPeriodStart    || 1;
          const submissionDays = owner.vatSubmissionDays || 28;
          const quarters       = ownerRecentQuarters(periodStart);

          return (
            <div key={owner.id} style={{ marginBottom: 24, background: "var(--sf)", border: "1px solid var(--bd)", borderRadius: 10, overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--bd)" }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{owner.name}</div>
                <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>
                  TRN: <strong style={{ color: "var(--tx2)" }}>{owner.trn || "—"}</strong>
                  {" · "}Properties: {ownerProps.map((p) => p.name).join(", ")}
                  {" · "}Period starts: <strong style={{ color: "var(--tx2)" }}>{MONTHS_ABB[periodStart - 1]}</strong>
                  {" · "}Deadline: <strong style={{ color: "var(--tx2)" }}>+{submissionDays} days</strong>
                </div>
              </div>

              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ background: "var(--sf2)" }}>
                    <th style={{ padding: "8px 16px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Period</th>
                    <th style={{ padding: "8px 16px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Due By</th>
                    <th style={{ padding: "8px 16px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>VAT Output (Cleared)</th>
                    <th style={{ padding: "8px 16px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>VAT Filed</th>
                    <th style={{ padding: "8px 16px", textAlign: "left",  color: "var(--tx3)", fontWeight: 600 }}>Status</th>
                    <th style={{ padding: "8px 16px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {quarters.map((qKey) => {
                    const vatCheques   = clearedCheques.filter(
                      (c) => ownerProps.some((p) => p.name === c.prop) && ownerQuarterKey(c.due, periodStart) === qKey
                    );
                    const vatCollected = vatCheques.reduce((s, c) => s + (c.vatAmount || 0), 0);
                    const filed        = vatReturns.find((r) => r.ownerId === owner.id && r.period === qKey);
                    const deadline     = ownerQuarterDeadline(qKey, submissionDays);
                    const isOverdue    = !filed && vatCollected > 0 && deadline < TODAY;
                    const filedVariance = filed ? filed.vatFiled - vatCollected : 0;
                    const hasVariance   = filed && Math.abs(filedVariance) > 1;
                    const isOpen       = vatDrilldown?.ownerId === owner.id && vatDrilldown?.period === qKey;
                    const toggleDrill  = () => setVatDrilldown(isOpen ? null : { ownerId: owner.id, period: qKey });

                    return (
                      <>
                        <tr
                          key={qKey}
                          style={{
                            borderTop: "1px solid var(--bd)",
                            cursor: "pointer",
                            background: isOverdue ? "#FFF1F2" : undefined,
                          }}
                          onClick={toggleDrill}
                        >
                          <td style={{ padding: "10px 16px", color: "var(--tx)", fontWeight: 600 }}>
                            {isOpen ? "▼ " : "▶ "}{ownerQuarterLabel(qKey)}
                          </td>
                          <td style={{ padding: "10px 16px", fontSize: 11 }}>
                            <span style={{ color: isOverdue ? "#DC2626" : "var(--tx3)", fontWeight: isOverdue ? 700 : 400 }}>
                              {deadline}
                            </span>
                          </td>
                          <td style={{ padding: "10px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {vatCollected > 0 ? fmt(vatCollected) : <span style={{ color: "var(--tx3)" }}>—</span>}
                          </td>
                          <td style={{ padding: "10px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {filed ? (
                              <span style={{ color: hasVariance ? "#DC2626" : "inherit" }}>{fmt(filed.vatFiled)}</span>
                            ) : <span style={{ color: "var(--tx3)" }}>—</span>}
                          </td>
                          <td style={{ padding: "10px 16px" }}>
                            {filed && !hasVariance ? (
                              <span style={{ fontSize: 11, background: "#D1FAE5", color: "#15803D", borderRadius: 4, padding: "2px 8px", fontWeight: 600 }}>Filed ✓</span>
                            ) : filed && hasVariance ? (
                              <span style={{ fontSize: 11, background: "#FEE2E2", color: "#DC2626", borderRadius: 4, padding: "2px 8px", fontWeight: 600 }}>
                                Filed · Variance {fmt(Math.abs(filedVariance))}
                              </span>
                            ) : isOverdue ? (
                              <span style={{ fontSize: 11, background: "#FEE2E2", color: "#DC2626", borderRadius: 4, padding: "2px 8px", fontWeight: 700 }}>Overdue</span>
                            ) : vatCollected > 0 ? (
                              <span style={{ fontSize: 11, background: "#FEF3C7", color: "#B45309", borderRadius: 4, padding: "2px 8px", fontWeight: 600 }}>Pending</span>
                            ) : (
                              <span style={{ fontSize: 11, color: "var(--tx3)" }}>No VAT</span>
                            )}
                          </td>
                          <td style={{ padding: "10px 16px", textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                            {!filed && vatCollected > 0 && (
                              <button
                                className="btn btn-p"
                                style={{ fontSize: 11, padding: "4px 12px", background: isOverdue ? "#DC2626" : undefined, borderColor: isOverdue ? "#DC2626" : undefined }}
                                onClick={() => setVatDrawer({ owner, propNames: ownerProps.map((p) => p.name), period: qKey, vatCollected, cheques: vatCheques })}
                              >
                                {isOverdue ? "File Now" : "File Return"}
                              </button>
                            )}
                            {filed && (
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8 }}>
                                <span style={{ fontSize: 11, color: "var(--tx3)" }}>
                                  {new Date(filed.filedAt).toLocaleDateString("en-GB")} · {filed.ref}
                                </span>
                                <button
                                  className="btn"
                                  style={{ fontSize: 11, padding: "3px 10px" }}
                                  onClick={() => exportVatStatement(owner, qKey, vatCheques, filed)}
                                >
                                  📄 Statement
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr key={`${qKey}-drill`} style={{ background: "var(--sf2)" }}>
                            <td colSpan={6} style={{ padding: "12px 20px" }}>
                              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", marginBottom: 8, textTransform: "uppercase", letterSpacing: ".06em" }}>
                                VAT Cheques — {ownerQuarterLabel(qKey)}
                              </div>
                              {vatCheques.length === 0 ? (
                                <div style={{ fontSize: 11, color: "var(--tx3)" }}>No cleared VAT cheques this quarter.</div>
                              ) : (
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                                  <thead>
                                    <tr>
                                      {["Chq No.", "Tenant", "Unit", "Property", "Due Date", "Base (AED)", "VAT (AED)"].map((h) => (
                                        <th key={h} style={{ textAlign: h.includes("AED") ? "right" : "left", padding: "4px 10px", color: "var(--tx3)", fontWeight: 600 }}>{h}</th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {vatCheques.map((c) => (
                                      <tr key={c.id} style={{ borderTop: "1px solid var(--bd)" }}>
                                        <td style={{ padding: "5px 10px", fontFamily: "monospace" }}>{c.no}</td>
                                        <td style={{ padding: "5px 10px" }}>{c.tenant}</td>
                                        <td style={{ padding: "5px 10px" }}>{c.unit}</td>
                                        <td style={{ padding: "5px 10px", color: "var(--tx3)" }}>{c.prop}</td>
                                        <td style={{ padding: "5px 10px" }}>{c.due}</td>
                                        <td style={{ padding: "5px 10px", textAlign: "right" }}>{fmt(c.amount)}</td>
                                        <td style={{ padding: "5px 10px", textAlign: "right", color: "#D97706", fontWeight: 600 }}>{fmt(c.vatAmount || 0)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </>
  );
}
