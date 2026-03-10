import { useState } from "react";
import { useApp } from "../context/AppContext";
import { fmt }      from "../utils/format";
import { TODAY, addDays, addMonths, dStr } from "../utils/dates";
import { VTog }     from "../components/ui/Badge";
import { FileVatReturnDrawer }  from "../components/finance/FileVatReturnDrawer";
import { SettleDepositDrawer }  from "../components/finance/SettleDepositDrawer";
import { TransfersView }        from "./TransfersPage";
import { ChequeDrawer }         from "../components/cheques/ChequeDrawer";

function computePaymentInfo(targetId, allCheques) {
  const c = allCheques.find((x) => x.id === targetId);
  if (!c) return null;
  const group = allCheques
    .filter((x) => x.unit === c.unit && x.tenant === c.tenant && !x.replacesId)
    .sort((a, b) => (a.due < b.due ? -1 : 1));
  const idx = group.findIndex((x) => x.id === targetId) + 1;
  return idx > 0 ? { idx, total: group.length } : null;
}

// ── Owner-aware quarter helpers ────────────────────────────────────────────────
const MONTHS_ABB = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// Key format: "YYYY-MM" (0-padded quarter start month)
function ownerQuarterKey(dateStr, periodStart = 1) {
  const d   = new Date(dateStr);
  const m1  = d.getMonth() + 1; // 1-12
  const off = (m1 - periodStart + 12) % 12;
  const qOff     = Math.floor(off / 3) * 3;
  const qStartM1 = ((periodStart - 1 + qOff) % 12) + 1;
  let   qStartY  = d.getFullYear();
  if (qStartM1 > m1) qStartY -= 1;
  return `${qStartY}-${String(qStartM1).padStart(2, "0")}`;
}

function ownerQuarterLabel(qKey) {
  const [year, mStr] = qKey.split("-");
  const startM = parseInt(mStr);
  const endM   = ((startM - 1 + 2) % 12) + 1;
  const endY   = endM < startM ? parseInt(year) + 1 : parseInt(year);
  return `${MONTHS_ABB[startM-1]} – ${MONTHS_ABB[endM-1]} ${endY}`;
}

// Returns "YYYY-MM-DD" of the VAT submission deadline for a given quarter key
function ownerQuarterDeadline(qKey, submissionDays = 28) {
  const [year, mStr] = qKey.split("-");
  const startM = parseInt(mStr);
  const endM   = ((startM - 1 + 2) % 12) + 1; // 1-indexed
  const endY   = endM < startM ? parseInt(year) + 1 : parseInt(year);
  // endM as 0-indexed = next month after quarter end
  const due = new Date(endY, endM, submissionDays);
  return due.toISOString().slice(0, 10);
}

// Last `count` quarters for a given period start month
function ownerRecentQuarters(periodStart = 1, count = 4) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const keys = [ownerQuarterKey(todayStr, periodStart)];
  for (let i = 1; i < count; i++) {
    const [y, m] = keys[keys.length - 1].split("-").map(Number);
    const d = new Date(y, m - 4, 1); // 3 months back from quarter start
    keys.push(ownerQuarterKey(d.toISOString().slice(0, 10), periodStart));
  }
  return [...new Set(keys)];
}

// ── VAT Statement export ───────────────────────────────────────────────────────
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
    ...(filed ? [`VAT Filed:           AED ${Number(filed.vatFiled).toLocaleString("en-AE")}`] : []),
    SEP,
    `Generated: ${new Date().toLocaleDateString("en-GB")} — Alwan Property Management`,
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const a    = Object.assign(document.createElement("a"), {
    href:     URL.createObjectURL(blob),
    download: `VAT_Statement_${owner.name.replace(/\s+/g, "_")}_${qKey}.txt`,
  });
  a.click(); URL.revokeObjectURL(a.href);
}

// ── Collection period generators ───────────────────────────────────────────────
function dailyPeriods(start, end) {
  const rows = [], cur = new Date(start + "T00:00:00"), fin = new Date(end + "T00:00:00");
  while (cur <= fin) {
    const key = dStr(cur);
    rows.push({ key, label: cur.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }), start: key, end: key });
    cur.setDate(cur.getDate() + 1);
  }
  return rows;
}

function weeklyPeriods(start, end) {
  const rows = [], fin = new Date(end + "T00:00:00");
  const cur = new Date(start + "T00:00:00");
  cur.setDate(cur.getDate() - (cur.getDay() + 6) % 7); // roll back to Monday
  while (cur <= fin) {
    const wStart = dStr(cur);
    const wEndD  = new Date(cur); wEndD.setDate(cur.getDate() + 6);
    const wEnd   = dStr(wEndD);
    const label  = `${cur.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} – ${wEndD.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`;
    rows.push({ key: wStart, label, start: wStart, end: wEnd });
    cur.setDate(cur.getDate() + 7);
  }
  return rows;
}

function monthlyPeriods(start, end) {
  const rows = [], fin = new Date(end + "T00:00:00");
  const cur = new Date(start.slice(0, 7) + "-01T00:00:00");
  while (cur <= fin) {
    const key     = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}`;
    const mStart  = dStr(cur);
    const lastDay = new Date(cur.getFullYear(), cur.getMonth() + 1, 0);
    const mEnd    = dStr(lastDay);
    const label   = cur.toLocaleString("en-GB", { month: "short", year: "numeric" });
    rows.push({ key, label, start: mStart, end: mEnd });
    cur.setMonth(cur.getMonth() + 1);
  }
  return rows;
}

function yearlyPeriods(start, end) {
  const sy = parseInt(start), ey = parseInt(end);
  return Array.from({ length: ey - sy + 1 }, (_, i) => {
    const y = sy + i;
    return { key: String(y), label: String(y), start: `${y}-01-01`, end: `${y}-12-31` };
  });
}

const PERIOD_DEFAULTS = {
  daily:   () => ({ s: addDays(TODAY, -29),                             e: TODAY }),
  weekly:  () => ({ s: addDays(TODAY, -83),                             e: TODAY }),
  monthly: () => ({ s: addMonths(TODAY, -11).slice(0, 7) + "-01",       e: TODAY }),
  yearly:  () => ({ s: `${new Date().getFullYear() - 4}-01-01`,         e: TODAY }),
  custom:  null,
};

// ── Arrears helpers ────────────────────────────────────────────────────────────
// Rolling 12 months: past 6 + current + future 5
function rollingMonths() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const key   = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-GB", { month: "short", year: "numeric" });
    const isFuture = d.getFullYear() > now.getFullYear() ||
      (d.getFullYear() === now.getFullYear() && d.getMonth() > now.getMonth());
    return { key, label, isFuture };
  });
}

// ── WriteOffDrawer ─────────────────────────────────────────────────────────────
function WriteOffDrawer({ cheque, role, onClose }) {
  const { updateCheque } = useApp();
  const outstanding = cheque.amount - (cheque.writtenOffAmount || 0);
  const [amount, setAmount] = useState(String(outstanding));
  const [note,   setNote]   = useState("");
  const [error,  setError]  = useState("");

  const handle = () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0)  { setError("Enter a valid amount."); return; }
    if (amt > outstanding) { setError(`Cannot exceed outstanding ${fmt(outstanding)}.`); return; }
    if (!note.trim())      { setError("Reason is required."); return; }
    updateCheque({
      ...cheque,
      writtenOffAmount: amt,
      writtenOffNote:   note.trim(),
      writtenOffBy:     role,
      writtenOffAt:     TODAY,
    });
    onClose();
  };

  return (
    <>
      <div className="ovl" style={{ zIndex: 60 }} onClick={onClose} />
      <div className="drawer">
        <div className="drw-hd">
          <div className="drw-t">Write Off — {cheque.no}</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="drw-bd">
          {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}
          <div style={{ fontSize: 12, color: "var(--tx2)", marginBottom: 14, lineHeight: 1.6 }}>
            <strong>{cheque.tenant}</strong> · {cheque.unit} · {cheque.prop}<br />
            Due: {cheque.due} · Cheque: {fmt(cheque.amount)}<br />
            Outstanding: <strong style={{ color: "#DC2626" }}>{fmt(outstanding)}</strong>
          </div>
          <div className="form-row">
            <div className="form-lb">Write-off Amount (AED)</div>
            <input
              className="form-in" type="number" min="1" max={outstanding}
              value={amount} onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="form-row">
            <div className="form-lb">Reason</div>
            <input
              className="form-in" placeholder="e.g. Goodwill, court settlement…"
              value={note} onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>
        <div className="drw-ft">
          <button
            className="btn"
            style={{ color: "#DC2626", borderColor: "#FECACA" }}
            onClick={handle}
          >
            Confirm Write-off
          </button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </>
  );
}

// ── DepositStatementModal ──────────────────────────────────────────────────────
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

// ── Main Page ──────────────────────────────────────────────────────────────────
export function FinancePage() {
  const { properties, cheques, updateCheque, tenants, units, owners, vatReturns, contracts, role } = useApp();
  const [viewCheque,    setViewCheque]    = useState(null); // cheque open in inline drawer

  const [vatDrawer,     setVatDrawer]     = useState(null); // { owner, propNames, period, vatCollected }
  const [depositDrawer, setDepositDrawer] = useState(null); // { tenant, contract, unit }
  const [stmtModal,     setStmtModal]     = useState(null); // { tenant, contract }
  const [depositTab,    setDepositTab]    = useState("held"); // "held" | "settled"
  const [financeTab,    setFinanceTab]    = useState("vat"); // "vat" | "deposits" | "transfers" | "arrears"
  const [writeOffFor,   setWriteOffFor]   = useState(null); // cheque object
  const [expandedMonth, setExpandedMonth] = useState(null); // "YYYY-MM"
  const [arrPropFilter,  setArrPropFilter]  = useState("All");
  const [arrOwnerFilter, setArrOwnerFilter] = useState("All");
  const [arrBankFilter,  setArrBankFilter]  = useState("All");

  const [vatDrilldown, setVatDrilldown] = useState(null); // { ownerId, period }

  const clearedCheques = cheques.filter((c) => c.status === "Cleared");

  // Properties with a VAT TRN designated, grouped by TRN owner
  const vatProperties = properties.filter((p) => p.vatTrnOwnerId);
  const vatOwners = owners.filter((o) => vatProperties.some((p) => p.vatTrnOwnerId === o.id));

  // Contracts with security deposits (deposit fields live on contract after refactor)
  const depositContracts = contracts.filter((c) => (c.securityDeposit || 0) > 0);
  const heldContracts    = depositContracts.filter((c) => c.depositStatus !== "Settled");
  const settledContracts = depositContracts.filter((c) => c.depositStatus === "Settled");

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
      {depositDrawer && (
        <SettleDepositDrawer
          tenant={depositDrawer.tenant}
          contract={depositDrawer.contract}
          unit={depositDrawer.unit}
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

      {/* Page header */}
      <div className="ph">
        <div className="ph-t">Finance</div>
        <div className="ph-s">VAT is tracked quarterly per property. Security deposits are settled when a tenant vacates.</div>
      </div>

      <VTog
        opts={[
          { v: "vat",        l: "VAT Accounts" },
          { v: "deposits",   l: "Deposits"      },
          { v: "transfers",  l: "Transfers"     },
          { v: "arrears",    l: "Arrears"       },
        ]}
        val={financeTab}
        set={setFinanceTab}
      />

      {/* ── Section A: VAT Accounts ─────────────────────────────────────── */}
      {financeTab === "vat" && <>
      {/* ── VAT section wrapper open ── */}
      <div style={{ marginBottom: 32 }}>
        <div className="sect-hd" style={{ fontSize: 15, marginBottom: 16 }}>VAT Accounts</div>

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
              {/* Account header */}
              <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--bd)" }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{owner.name}</div>
                <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>
                  TRN: <strong style={{ color: "var(--tx2)" }}>{owner.trn || "—"}</strong>
                  {" · "}Properties: {ownerProps.map((p) => p.name).join(", ")}
                  {" · "}Period starts: <strong style={{ color: "var(--tx2)" }}>{MONTHS_ABB[periodStart - 1]}</strong>
                  {" · "}Deadline: <strong style={{ color: "var(--tx2)" }}>+{submissionDays} days</strong>
                </div>
              </div>

              {/* Quarterly table */}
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
                    const vatCheques = clearedCheques.filter(
                      (c) => ownerProps.some((p) => p.name === c.prop) && ownerQuarterKey(c.due, periodStart) === qKey
                    );
                    const vatCollected = vatCheques.reduce((s, c) => s + (c.vatAmount || 0), 0);
                    const filed        = vatReturns.find((r) => r.ownerId === owner.id && r.period === qKey);
                    const deadline     = ownerQuarterDeadline(qKey, submissionDays);
                    const isOpen       = vatDrilldown?.ownerId === owner.id && vatDrilldown?.period === qKey;
                    const toggleDrill  = () => setVatDrilldown(isOpen ? null : { ownerId: owner.id, period: qKey });

                    return (
                      <>
                        <tr
                          key={qKey}
                          style={{ borderTop: "1px solid var(--bd)", cursor: "pointer" }}
                          onClick={toggleDrill}
                        >
                          <td style={{ padding: "10px 16px", color: "var(--tx)", fontWeight: 600 }}>
                            {isOpen ? "▼ " : "▶ "}{ownerQuarterLabel(qKey)}
                          </td>
                          <td style={{ padding: "10px 16px", color: "var(--tx3)", fontSize: 11 }}>
                            {deadline}
                          </td>
                          <td style={{ padding: "10px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {vatCollected > 0 ? fmt(vatCollected) : <span style={{ color: "var(--tx3)" }}>—</span>}
                          </td>
                          <td style={{ padding: "10px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {filed ? fmt(filed.vatFiled) : <span style={{ color: "var(--tx3)" }}>—</span>}
                          </td>
                          <td style={{ padding: "10px 16px" }}>
                            {filed ? (
                              <span style={{ fontSize: 11, background: "#D1FAE5", color: "#15803D", borderRadius: 4, padding: "2px 8px", fontWeight: 600 }}>Filed ✓</span>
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
                                style={{ fontSize: 11, padding: "4px 12px" }}
                                onClick={() => setVatDrawer({ owner, propNames: ownerProps.map((p) => p.name), period: qKey, vatCollected, cheques: vatCheques })}
                              >
                                File Return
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

      </>}

      {/* ── Section B: Security Deposits ────────────────────────────────── */}
      {financeTab === "deposits" && <div>
        <div className="sect-hd" style={{ fontSize: 15, marginBottom: 12 }}>Security Deposits</div>

        {/* Tabs */}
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
            {heldContracts.length === 0 ? (
              <div style={{ color: "var(--tx3)", fontSize: 13 }}>No held deposits.</div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, background: "var(--sf)", border: "1px solid var(--bd)", borderRadius: 10, overflow: "hidden" }}>
                <thead>
                  <tr style={{ background: "var(--sf2)" }}>
                    <th style={{ padding: "8px 14px", textAlign: "left", color: "var(--tx3)", fontWeight: 600 }}>Tenant</th>
                    <th style={{ padding: "8px 14px", textAlign: "left", color: "var(--tx3)", fontWeight: 600 }}>Unit</th>
                    <th style={{ padding: "8px 14px", textAlign: "left", color: "var(--tx3)", fontWeight: 600 }}>Property</th>
                    <th style={{ padding: "8px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Deposit</th>
                    <th style={{ padding: "8px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {heldContracts.map((c) => {
                    const t    = tenants.find((ten) => ten.id === c.tenantId);
                    const unit = units.find((u) => u.id === c.unitId);
                    return (
                      <tr key={c.id} style={{ borderTop: "1px solid var(--bd)" }}>
                        <td style={{ padding: "10px 14px" }}><strong>{t?.name || c.tenant}</strong></td>
                        <td style={{ padding: "10px 14px", color: "var(--tx2)" }}>{c.unit}</td>
                        <td style={{ padding: "10px 14px", color: "var(--tx2)" }}>{c.prop}</td>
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
                    <th style={{ padding: "8px 14px", textAlign: "left", color: "var(--tx3)", fontWeight: 600 }}>Tenant</th>
                    <th style={{ padding: "8px 14px", textAlign: "left", color: "var(--tx3)", fontWeight: 600 }}>Unit</th>
                    <th style={{ padding: "8px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Deposit</th>
                    <th style={{ padding: "8px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Refunded</th>
                    <th style={{ padding: "8px 14px", textAlign: "left", color: "var(--tx3)", fontWeight: 600 }}>Settled On</th>
                    <th style={{ padding: "8px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600 }}>Statement</th>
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
                          <button
                            className="btn"
                            style={{ fontSize: 11, padding: "4px 12px" }}
                            onClick={() => setStmtModal({ tenant: t || { name: c.tenant }, contract: c })}
                          >
                            View Statement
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
      </div>}

      {/* ── Section C: Transfers ─────────────────────────────────────────── */}
      {financeTab === "transfers" && <TransfersView />}

      {/* ── Section D: Arrears ───────────────────────────────────────────── */}
      {financeTab === "arrears" && (() => {
        // Unique banks from rent cheques
        const rentBanks = [...new Set(
          cheques.filter((c) => !c.isDeposit && !c.isVatCheque).map((c) => c.bank).filter(Boolean)
        )].sort();

        // Owner prop name sets for filtering
        const ownerPropNames = arrOwnerFilter === "All" ? null
          : new Set(properties.filter((p) => p.owners?.some((o) => o.name === arrOwnerFilter)).map((p) => p.name));

        // Base rent cheques (exclude deposits, VAT, and replaced originals)
        const rentCheques = cheques
          .filter((c) => !c.isDeposit && !c.isVatCheque && c.status !== "Replaced")
          .filter((c) => arrPropFilter  === "All" || c.prop === arrPropFilter)
          .filter((c) => arrBankFilter  === "All" || c.bank === arrBankFilter)
          .filter((c) => !ownerPropNames || ownerPropNames.has(c.prop));

        // Monthly rows (12 months rolling)
        let runningArrears = 0;
        const monthRows = rollingMonths().map(({ key, label, isFuture }) => {
          const target = rentCheques
            .filter((c) => c.due.startsWith(key))
            .reduce((s, c) => s + c.amount, 0);

          const collected = rentCheques
            .filter((c) => c.status === "Cleared" && (c.clearedAt || c.due).startsWith(key))
            .reduce((s, c) => s + c.amount, 0);

          const writtenOff = rentCheques
            .filter((c) => c.due.startsWith(key) && (c.writtenOffAmount || 0) > 0)
            .reduce((s, c) => s + (c.writtenOffAmount || 0), 0);

          const receipts = rentCheques
            .filter((c) => c.status === "Cleared" && (c.clearedAt || c.due).startsWith(key))
            .sort((a, b) => (a.monthRef || "").localeCompare(b.monthRef || ""));

          if (!isFuture) runningArrears += target - collected - writtenOff;
          const pct = target > 0 ? Math.round((collected / target) * 100) : null;

          return { key, label, isFuture, target, collected, writtenOff, pct,
                   runningArrears: isFuture ? null : runningArrears, receipts };
        });

        // Open arrears: past-due uncollected cheques
        const openArrears = rentCheques
          .filter((c) => c.due < TODAY &&
            !["Cleared", "Cash Paid", "Replaced", "Partial Paid"].includes(c.status))
          .sort((a, b) => a.due < b.due ? -1 : 1);

        const totalOpenArrears = openArrears.reduce((s, c) => s + (c.totalWithVat || c.amount) - (c.writtenOffAmount || 0), 0);
        const returnedCount    = openArrears.filter((c) => c.status === "Returned").length;
        const writtenOffYear   = rentCheques
          .filter((c) => (c.writtenOffAt || "").startsWith(TODAY.slice(0, 4)))
          .reduce((s, c) => s + (c.writtenOffAmount || 0), 0);

        const pctColor = (p) => p == null ? "var(--tx3)" : p >= 90 ? "#15803D" : p >= 70 ? "#B45309" : "#DC2626";
        const pctBg    = (p) => p == null ? "transparent" : p >= 90 ? "#D1FAE5" : p >= 70 ? "#FEF3C7" : "#FEE2E2";

        return (
          <>
            {/* Filter bar */}
            <div className="card" style={{ padding: "10px 14px", marginBottom: 0 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <select className="form-in" style={{ minWidth: 160 }} value={arrPropFilter} onChange={(e) => setArrPropFilter(e.target.value)}>
                  <option value="All">All Properties</option>
                  {properties.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                </select>
                <select className="form-in" style={{ minWidth: 140 }} value={arrOwnerFilter} onChange={(e) => setArrOwnerFilter(e.target.value)}>
                  <option value="All">All Owners</option>
                  {owners.map((o) => <option key={o.id} value={o.name}>{o.name}</option>)}
                </select>
                <select className="form-in" style={{ minWidth: 160 }} value={arrBankFilter} onChange={(e) => setArrBankFilter(e.target.value)}>
                  <option value="All">All Banks</option>
                  {rentBanks.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <div className="stat-chip"><span className="chip-lb">Open Arrears</span><span className="chip-vl" style={{ color: totalOpenArrears > 0 ? "#DC2626" : "var(--tx)" }}>{fmt(totalOpenArrears)}</span></div>
                <div className="stat-chip"><span className="chip-lb">Returned</span><span className="chip-vl" style={{ color: returnedCount > 0 ? "#DC2626" : "var(--tx)" }}>{returnedCount}</span></div>
                <div className="stat-chip"><span className="chip-lb">Written Off (YTD)</span><span className="chip-vl">{writtenOffYear > 0 ? fmt(writtenOffYear) : "—"}</span></div>
              </div>
            </div>

            {/* Monthly collection table */}
            <div className="card" style={{ marginTop: 12, overflow: "hidden" }}>
              <div className="card-h"><span className="card-t">Monthly Collection Summary</span></div>
              <div className="tbl">
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th style={{ textAlign: "right" }}>Target</th>
                      <th style={{ textAlign: "right" }}>Cleared</th>
                      <th style={{ textAlign: "center" }}>%</th>
                      <th style={{ textAlign: "right" }}>Written Off</th>
                      <th style={{ textAlign: "right" }}>Running Arrears</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthRows.map((r) => (
                      <>
                        <tr
                          key={r.key}
                          style={{
                            background: r.isFuture ? "var(--sf2)" : undefined,
                            cursor: !r.isFuture && r.receipts.length > 0 ? "pointer" : undefined,
                            opacity: r.isFuture ? 0.7 : 1,
                          }}
                          onClick={() => !r.isFuture && r.receipts.length > 0 && setExpandedMonth(expandedMonth === r.key ? null : r.key)}
                        >
                          <td>
                            <span style={{ fontWeight: 600, fontSize: 12 }}>{r.label}</span>
                            {r.isFuture && <span style={{ fontSize: 10, color: "var(--tx3)", marginLeft: 6 }}>forecast</span>}
                            {!r.isFuture && r.receipts.length > 0 && (
                              <span style={{ fontSize: 10, color: "var(--ac)", marginLeft: 6 }}>
                                {expandedMonth === r.key ? "▲" : "▼"} {r.receipts.length} receipt{r.receipts.length !== 1 ? "s" : ""}
                              </span>
                            )}
                          </td>
                          <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 12 }}>
                            {r.target > 0 ? fmt(r.target) : <span style={{ color: "var(--tx3)" }}>—</span>}
                          </td>
                          <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 12 }}>
                            {r.isFuture ? <span style={{ color: "var(--tx3)" }}>—</span>
                              : r.collected > 0 ? fmt(r.collected)
                              : <span style={{ color: "var(--tx3)" }}>—</span>}
                          </td>
                          <td style={{ textAlign: "center" }}>
                            {r.pct != null && !r.isFuture ? (
                              <span style={{
                                fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 4,
                                color: pctColor(r.pct), background: pctBg(r.pct),
                              }}>
                                {r.pct}%
                              </span>
                            ) : <span style={{ color: "var(--tx3)", fontSize: 11 }}>—</span>}
                          </td>
                          <td style={{ textAlign: "right", fontSize: 12, color: "var(--tx3)" }}>
                            {r.writtenOff > 0 ? fmt(r.writtenOff) : "—"}
                          </td>
                          <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 12 }}>
                            {r.runningArrears != null ? (
                              <span style={{ fontWeight: 700, color: r.runningArrears > 0 ? "#DC2626" : "#15803D" }}>
                                {r.runningArrears > 0 ? fmt(r.runningArrears) : "✓ Clear"}
                              </span>
                            ) : <span style={{ color: "var(--tx3)" }}>—</span>}
                          </td>
                        </tr>
                        {/* Expandable receipt log */}
                        {expandedMonth === r.key && (
                          <tr key={`${r.key}-receipts`}>
                            <td colSpan={6} style={{ padding: 0, background: "var(--sf2)" }}>
                              <div style={{ padding: "8px 16px 12px" }}>
                                <div style={{ fontSize: 10, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>
                                  Receipt Log — {r.label}
                                </div>
                                {r.receipts.map((ch) => (
                                  <div key={ch.id} style={{
                                    display: "flex", alignItems: "center", gap: 10,
                                    padding: "5px 0", borderBottom: "1px solid var(--bd)",
                                    fontSize: 11,
                                  }}>
                                    <span
                                      style={{ fontFamily: "monospace", color: "var(--ac)", minWidth: 120, cursor: "pointer", textDecoration: "underline" }}
                                      onClick={() => setViewCheque(cheques.find((x) => x.id === ch.id) || ch)}
                                    >
                                      {ch.monthRef || ch.no}
                                    </span>
                                    <span style={{ flex: 1, color: "var(--tx2)" }}>{ch.prop}</span>
                                    <span style={{ color: "var(--tx2)", minWidth: 60 }}>{ch.unit}</span>
                                    <span style={{ color: "var(--tx3)", minWidth: 80 }}>{ch.due}</span>
                                    <span style={{ color: "var(--tx3)", minWidth: 80 }}>{ch.clearedAt || "—"}</span>
                                    <span style={{ fontWeight: 700, minWidth: 100, textAlign: "right" }}>{fmt(ch.amount)}</span>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Open Arrears list */}
            <div className="card" style={{ marginTop: 12 }}>
              <div className="card-h">
                <span className="card-t">Open Arrears ({openArrears.length})</span>
              </div>
              {openArrears.length === 0 ? (
                <div style={{ padding: "20px 16px", color: "var(--tx3)", fontSize: 13, textAlign: "center" }}>
                  No outstanding arrears for the selected filters.
                </div>
              ) : (
                <div className="tbl">
                  <table>
                    <thead>
                      <tr>
                        <th>Cheque</th>
                        <th>Unit</th>
                        <th>Property</th>
                        <th>Due On</th>
                        <th style={{ textAlign: "right" }}>Amount</th>
                        <th style={{ textAlign: "right" }}>Outstanding</th>
                        <th>Status</th>
                        <th style={{ textAlign: "right" }}>Days</th>
                        {["admin", "manager"].includes(role) && <th>Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {openArrears.map((c) => {
                        const outstanding = c.amount - (c.writtenOffAmount || 0);
                        const days = Math.floor((new Date(TODAY) - new Date(c.due)) / 86400000);
                        return (
                          <tr key={c.id}>
                            <td style={{ fontFamily: "monospace", fontSize: 11 }}>
                              <span
                                style={{ color: "var(--ac)", cursor: "pointer", textDecoration: "underline" }}
                                onClick={() => setViewCheque(cheques.find((x) => x.id === c.id) || c)}
                              >
                                {c.no}
                              </span>
                            </td>
                            <td style={{ fontFamily: "monospace", fontSize: 11 }}>{c.unit}</td>
                            <td style={{ fontSize: 11, color: "var(--tx2)" }}>{c.prop}</td>
                            <td style={{ fontSize: 11 }}>{c.due}</td>
                            <td style={{ textAlign: "right", fontSize: 12, fontVariantNumeric: "tabular-nums" }}>
                              {fmt(c.totalWithVat || c.amount)}
                              {c.vatAmount > 0 && <div style={{ fontSize: 10, color: "var(--tx3)" }}>incl. {fmt(c.vatAmount)} VAT</div>}
                            </td>
                            <td style={{ textAlign: "right", fontSize: 12, fontWeight: 700, fontVariantNumeric: "tabular-nums", color: outstanding > 0 ? "#DC2626" : "#15803D" }}>
                              {outstanding > 0 ? fmt(outstanding) : "Written Off"}
                            </td>
                            <td>
                              <span style={{
                                fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 4,
                                background: c.status === "Returned" ? "#FEE2E2" : "#FEF3C7",
                                color:      c.status === "Returned" ? "#DC2626"  : "#B45309",
                              }}>
                                {c.status}
                              </span>
                            </td>
                            <td style={{ textAlign: "right", fontSize: 11, fontWeight: 700, color: "#DC2626" }}>
                              {days}d
                            </td>
                            {["admin", "manager"].includes(role) && (
                              <td>
                                {outstanding > 0 && (
                                  <button
                                    className="btn"
                                    style={{ fontSize: 10, padding: "2px 8px", color: "#DC2626", borderColor: "#FECACA" }}
                                    onClick={() => setWriteOffFor(c)}
                                  >
                                    Write Off
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Write-off drawer */}
            {writeOffFor && (
              <WriteOffDrawer
                cheque={writeOffFor}
                role={role}
                onClose={() => setWriteOffFor(null)}
              />
            )}
          </>
        );
      })()}


      {viewCheque && (
        <ChequeDrawer
          cheque={viewCheque}
          role={role}
          paymentInfo={computePaymentInfo(viewCheque.id, cheques)}
          onClose={() => setViewCheque(null)}
          onUpdate={(updated) => { updateCheque(updated); setViewCheque(updated); }}
        />
      )}
    </>
  );
}
