import { useState, useMemo } from "react";
import { useApp }            from "../context/AppContext";
import { fmt }               from "../utils/format";
import { Badge }             from "../components/ui/Badge";
import { NewOwnerDrawer }    from "../components/owners/NewOwnerDrawer";
import { TODAY }             from "../utils/dates";
import { ownerQuarterKey, ownerQuarterDeadline } from "../utils/quarters";

// Cheque statuses that count as "expected / in-pipeline" income
const PENDING_STATUSES = [
  "Upcoming", "Replacement Chq", "Collected",
  "Deposited", "Pending Verification", "Verified",
];

function initials(name) {
  return name.split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

function computeStats(owner, properties, units, cheques, transfers, maintenanceLogs) {
  const ownerProps = properties.filter((p) =>
    p.owners.some((o) => o.name === owner.name)
  );

  let portfolioValue = 0, capitalInvested = 0, annualRent = 0;
  let clearedIncome  = 0, pendingIncome   = 0, maintenanceCosts = 0, reserveBalance = 0;

  const propRows = ownerProps.map((p) => {
    const stake      = p.owners.find((o) => o.name === owner.name).pct;
    const sf         = stake / 100;
    const propUnits  = units.filter((u) => u.propId === p.id);
    const propChqs   = cheques.filter((c) => c.prop === p.name);
    const logs       = maintenanceLogs[p.id] || [];

    const pValue   = (p.value            || 0) * sf;
    const pCapital = (p.totalInvestment  || 0) * sf;
    const pReserve = (p.maintenanceReserveBalance || 0) * sf;

    const occupied = propUnits.filter((u) => u.status === "Occupied");
    const pRent    = occupied.reduce((s, u) => s + (u.actualRent || u.expectedRent || 0), 0) * sf;

    const pCleared  = propChqs.filter((c) => c.status === "Cleared")
      .reduce((s, c) => s + c.amount, 0) * sf;
    const pPending  = propChqs.filter((c) => PENDING_STATUSES.includes(c.status))
      .reduce((s, c) => s + c.amount, 0) * sf;
    const pMaint    = logs.reduce((s, l) => s + (l.cost || 0), 0) * sf;

    portfolioValue  += pValue;
    capitalInvested += pCapital;
    annualRent      += pRent;
    clearedIncome   += pCleared;
    pendingIncome   += pPending;
    maintenanceCosts += pMaint;
    reserveBalance  += pReserve;

    return { p, stake, sf, pValue, pCapital, pRent, pCleared, pPending, pMaint, propUnits, occupied };
  });

  const firstName = owner.name.split(" ")[0];
  const outgoing  = transfers.filter((t) => t.from === firstName && t.status !== "Transferred");
  const incoming  = transfers.filter((t) => t.to   === firstName && t.status !== "Transferred");

  // Last 6 cleared cheques from any of their properties
  const recentCleared = cheques
    .filter((c) => c.status === "Cleared" && ownerProps.some((p) => p.name === c.prop))
    .slice(0, 6);

  return {
    ownerProps, propRows,
    portfolioValue, capitalInvested, annualRent,
    clearedIncome, pendingIncome, maintenanceCosts, reserveBalance,
    outgoing, incoming,
    outgoingDue: outgoing.reduce((s, t) => s + (t.amount || 0), 0),
    incomingDue: incoming.reduce((s, t) => s + (t.amount || 0), 0),
    recentCleared,
  };
}

// ─── Small inline chip ───────────────────────────────────────────────────────
function Chip({ label, value, valueStyle }) {
  return (
    <div className="stat-chip">
      <span className="chip-lb">{label}</span>
      <span className="chip-vl" style={valueStyle}>{value}</span>
    </div>
  );
}

// ─── Section heading ─────────────────────────────────────────────────────────
function SecHd({ children }) {
  return (
    <div style={{
      fontSize: 11, fontWeight: 700, color: "var(--tx3)",
      textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 8,
    }}>
      {children}
    </div>
  );
}

const EXPENSE_CATS = ["Management Fee", "Commission", "Salary", "Office Rent", "Utilities", "Legal", "Marketing", "Other"];

function CompanyCard({ owner, isOpen, onToggle, onEdit, role, transfers, expenses, addExpense }) {
  const [showExpForm, setShowExpForm] = useState(false);
  const [expDesc,     setExpDesc]     = useState("");
  const [expAmt,      setExpAmt]      = useState("");
  const [expDate,     setExpDate]     = useState(TODAY);
  const [expCat,      setExpCat]      = useState("Management Fee");
  const [expErr,      setExpErr]      = useState("");

  const feesReceived  = transfers.filter((t) => t.to   === owner.name);
  const feesSent      = transfers.filter((t) => t.from === owner.name);
  const companyExps   = (expenses || []).filter((e) => e.propId === "company");
  const totalReceived = feesReceived.reduce((s, t) => s + (t.amount || 0), 0);
  const totalExpenses = companyExps.reduce((s, e) => s + (e.amount || 0), 0);

  const handleAddExpense = () => {
    setExpErr("");
    if (!expDesc.trim()) { setExpErr("Description is required."); return; }
    const amt = parseInt(expAmt);
    if (!amt || amt <= 0) { setExpErr("Amount must be greater than 0."); return; }
    addExpense({
      id:          `exp_${crypto.randomUUID()}`,
      type:        expCat,
      description: expDesc.trim(),
      amount:      amt,
      propId:      "company",
      prop:        owner.name,
      date:        expDate || TODAY,
    });
    setExpDesc(""); setExpAmt(""); setExpDate(TODAY); setExpErr("");
    setShowExpForm(false);
  };

  return (
    <div className="card" style={{ marginBottom: 12, border: "2px solid var(--ac)" }}>
      <div className="card-h" style={{ cursor: "pointer", userSelect: "none" }} onClick={onToggle}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 42, height: 42, borderRadius: 8,
            background: "var(--ac)", color: "var(--acb)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontWeight: 800, fontSize: 18, flexShrink: 0,
          }}>🏢</div>
          <div>
            <div className="card-t">{owner.name}</div>
            <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>
              {owner.phone}{owner.email ? ` · ${owner.email}` : ""}
              <span style={{
                marginLeft: 8, fontSize: 10, fontWeight: 700, padding: "2px 6px",
                borderRadius: 4, background: "var(--ac)", color: "var(--acb)",
              }}>COMPANY</span>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {role === "admin" && (
            <button className="btn" style={{ fontSize: 11 }}
              onClick={(e) => { e.stopPropagation(); onEdit(owner); }}>Edit</button>
          )}
          <span style={{ fontSize: 13, color: "var(--tx3)" }}>{isOpen ? "▲" : "▼"}</span>
        </div>
      </div>

      {/* Summary chips */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", padding: "10px 14px", borderBottom: "1px solid var(--bd)" }}>
        <div className="stat-chip"><span className="chip-lb">Fees Received</span><span className="chip-vl" style={{ color: "#15803D" }}>{fmt(totalReceived)}</span></div>
        <div className="stat-chip"><span className="chip-lb">Company Expenses</span><span className="chip-vl" style={{ color: "#DC2626" }}>{fmt(totalExpenses)}</span></div>
        <div className="stat-chip"><span className="chip-lb">Net</span><span className="chip-vl" style={{ color: totalReceived - totalExpenses >= 0 ? "#15803D" : "#DC2626" }}>{fmt(totalReceived - totalExpenses)}</span></div>
        {owner.bankName && <div className="stat-chip"><span className="chip-lb">Bank</span><span className="chip-vl">{owner.bankName}</span></div>}
      </div>

      {isOpen && (
        <div style={{ padding: "14px 14px 18px" }}>
          {/* Bank account */}
          {(owner.bankName || owner.iban) && (
            <>
              <SecHd>Bank Account</SecHd>
              <div style={{ marginBottom: 16 }}>
                {owner.bankName  && <div className="info-row"><span className="info-lb">Bank</span><span className="info-vl">{owner.bankName}</span></div>}
                {owner.iban      && <div className="info-row"><span className="info-lb">IBAN</span><span className="info-vl" style={{ fontFamily: "monospace" }}>{owner.iban}</span></div>}
                {owner.accountNo && <div className="info-row"><span className="info-lb">Account No.</span><span className="info-vl">{owner.accountNo}</span></div>}
                {owner.swift     && <div className="info-row"><span className="info-lb">SWIFT</span><span className="info-vl">{owner.swift}</span></div>}
              </div>
            </>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            {/* Transfers received */}
            <div>
              <SecHd>Transfers Received</SecHd>
              {feesReceived.length === 0 && <div style={{ fontSize: 11, color: "var(--tx3)" }}>No transfers recorded yet.</div>}
              {feesReceived.map((t) => (
                <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 6, background: "var(--sf2)", border: "1px solid var(--bd)", fontSize: 11, marginBottom: 4 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700 }}>← From {t.from}</div>
                    <div style={{ fontSize: 10, color: "var(--tx3)" }}>{t.prop} · {t.due}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontWeight: 800, color: "#15803D" }}>{fmt(t.amount)}</div>
                    <Badge s={t.status === "Transferred" ? "Transferred" : "Pending"} />
                  </div>
                </div>
              ))}
              {feesSent.length > 0 && (
                <>
                  <SecHd style={{ marginTop: 12 }}>Transfers Sent</SecHd>
                  {feesSent.map((t) => (
                    <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 6, background: "var(--sf2)", border: "1px solid var(--bd)", fontSize: 11, marginBottom: 4 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700 }}>→ To {t.to}</div>
                        <div style={{ fontSize: 10, color: "var(--tx3)" }}>{t.prop} · {t.due}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontWeight: 800, color: "#DC2626" }}>{fmt(t.amount)}</div>
                        <Badge s={t.status === "Transferred" ? "Transferred" : "Pending"} />
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>

            {/* Company expenses */}
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <SecHd>Company Expenses</SecHd>
                {role === "admin" && !showExpForm && (
                  <button className="btn" style={{ fontSize: 10, padding: "2px 8px" }} onClick={() => setShowExpForm(true)}>+ Add</button>
                )}
              </div>

              {showExpForm && (
                <div style={{ marginBottom: 12, padding: "10px 12px", background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
                  <div className="form-row">
                    <div className="form-lb" style={{ fontSize: 11 }}>Category</div>
                    <select className="form-in" style={{ fontSize: 11 }} value={expCat} onChange={(e) => setExpCat(e.target.value)}>
                      {EXPENSE_CATS.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-row">
                    <div className="form-lb" style={{ fontSize: 11 }}>Description *</div>
                    <input className="form-in" style={{ fontSize: 11 }} placeholder="e.g. Office rent Jan 2026"
                      value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
                  </div>
                  <div className="form-row">
                    <div className="form-lb" style={{ fontSize: 11 }}>Amount (AED)</div>
                    <input className="form-in" type="number" min="0" style={{ fontSize: 11 }}
                      value={expAmt} onChange={(e) => setExpAmt(e.target.value)} />
                  </div>
                  <div className="form-row">
                    <div className="form-lb" style={{ fontSize: 11 }}>Date</div>
                    <input className="form-in" type="date" style={{ fontSize: 11 }}
                      value={expDate} onChange={(e) => setExpDate(e.target.value)} />
                  </div>
                  {expErr && <div style={{ fontSize: 11, color: "#DC2626", marginBottom: 6 }}>{expErr}</div>}
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="btn btn-p" style={{ fontSize: 11, padding: "4px 10px" }} onClick={handleAddExpense}>Save</button>
                    <button className="btn" style={{ fontSize: 11, padding: "4px 10px" }} onClick={() => { setShowExpForm(false); setExpErr(""); }}>Cancel</button>
                  </div>
                </div>
              )}

              {companyExps.length === 0 && !showExpForm && <div style={{ fontSize: 11, color: "var(--tx3)" }}>No company expenses yet.</div>}
              {companyExps.slice().reverse().map((e) => (
                <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 6, background: "var(--sf2)", border: "1px solid var(--bd)", fontSize: 11, marginBottom: 4 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700 }}>{e.description}</div>
                    <div style={{ fontSize: 10, color: "var(--tx3)" }}>{e.type} · {e.date}</div>
                  </div>
                  <div style={{ fontWeight: 800, color: "#DC2626", flexShrink: 0 }}>{fmt(e.amount)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function OwnersPage() {
  const { owners, properties, units, cheques, transfers, maintenanceLogs, expenses, addExpense, role } = useApp();
  const [expanded, setExpanded] = useState(null);
  const [showNew,  setShowNew]  = useState(false);
  const [editFor,  setEditFor]  = useState(null);

  const companyOwner  = owners.find((o) => o.isCompany);
  const regularOwners = owners.filter((o) => !o.isCompany);

  // Memoize all owner stats — recalculates only when source data changes
  const statsMap = useMemo(() => {
    const map = new Map();
    regularOwners.forEach((owner) => {
      map.set(owner.id, computeStats(owner, properties, units, cheques, transfers, maintenanceLogs));
    });
    return map;
  }, [regularOwners, properties, units, cheques, transfers, maintenanceLogs]);

  // Page-level totals (non-duplicated — based on full property values, not stake-weighted)
  const totalPortfolio = properties.reduce((s, p) => s + (p.value || 0), 0);
  const totalCleared   = cheques.filter((c) => c.status === "Cleared").reduce((s, c) => s + c.amount, 0);

  return (
    <>
      <div className="ph">
        <div className="ph-t">Owners</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div className="ph-s">
            {regularOwners.length} owners · {properties.length} properties · Portfolio {fmt(totalPortfolio)}
          </div>
          {role === "admin" && (
            <button className="btn btn-p" style={{ fontSize: 12 }} onClick={() => setShowNew(true)}>
              + New Owner
            </button>
          )}
        </div>
      </div>

      {/* ── Company card ── */}
      {companyOwner && (
        <CompanyCard
          owner={companyOwner}
          isOpen={expanded === companyOwner.id}
          onToggle={() => setExpanded(expanded === companyOwner.id ? null : companyOwner.id)}
          onEdit={(o) => setEditFor(o)}
          role={role}
          transfers={transfers}
          expenses={expenses}
          addExpense={addExpense}
        />
      )}

      {regularOwners.map((owner) => {
        const s      = statsMap.get(owner.id);
        const isOpen = expanded === owner.id;

        return (
          <div className="card" key={owner.id} style={{ marginBottom: 12 }}>

            {/* ── Card header ──────────────────────────────────────────── */}
            <div
              className="card-h"
              style={{ cursor: "pointer", userSelect: "none" }}
              onClick={() => setExpanded(isOpen ? null : owner.id)}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{
                  width: 42, height: 42, borderRadius: "50%",
                  background: "var(--acb)", color: "var(--ac)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontWeight: 800, fontSize: 15, flexShrink: 0,
                }}>
                  {initials(owner.name)}
                </div>
                <div>
                  <div className="card-t">{owner.name}</div>
                  <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>
                    {owner.phone}{owner.email ? ` · ${owner.email}` : ""}
                    {owner.trn && (() => {
                      const ps    = owner.vatPeriodStart    || 1;
                      const sd    = owner.vatSubmissionDays || 28;
                      const qKey  = ownerQuarterKey(new Date().toISOString().slice(0, 10), ps);
                      const due   = new Date(ownerQuarterDeadline(qKey, sd));
                      return (
                        <span style={{ marginLeft: 6 }}>
                          · TRN <strong style={{ color: "var(--tx2)" }}>{owner.trn}</strong>
                          {" · "}VAT due{" "}
                          <strong style={{ color: "#D97706" }}>
                            {due.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                          </strong>
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {role === "admin" && (
                  <button
                    className="btn"
                    style={{ fontSize: 11 }}
                    onClick={(e) => { e.stopPropagation(); setEditFor(owner); }}
                  >
                    Edit
                  </button>
                )}
                <span style={{ fontSize: 13, color: "var(--tx3)" }}>{isOpen ? "▲" : "▼"}</span>
              </div>
            </div>

            {/* ── Summary chips ─────────────────────────────────────────── */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", padding: "10px 14px", borderBottom: "1px solid var(--bd)" }}>
              <Chip label="Properties"     value={s.ownerProps.length} />
              <Chip label="Portfolio Value" value={fmt(Math.round(s.portfolioValue))} />
              <Chip label="Capital Invested" value={fmt(Math.round(s.capitalInvested))} />
              <Chip label="Annual Rent"    value={fmt(Math.round(s.annualRent))} />
              <Chip label="Cleared Income" value={fmt(Math.round(s.clearedIncome))} valueStyle={{ color: "#15803D" }} />
              <Chip label="Pending Income" value={fmt(Math.round(s.pendingIncome))} valueStyle={{ color: "#D97706" }} />
              {s.outgoingDue > 0 && (
                <Chip label="Owed (Transfers)" value={fmt(s.outgoingDue)} valueStyle={{ color: "#DC2626" }} />
              )}
              {s.incomingDue > 0 && (
                <Chip label="Receivable" value={fmt(s.incomingDue)} valueStyle={{ color: "#15803D" }} />
              )}
            </div>

            {/* ── Expanded body ─────────────────────────────────────────── */}
            {isOpen && (
              <div style={{ padding: "14px 14px 18px" }}>

                {/* Portfolio table */}
                <SecHd>Portfolio</SecHd>
                <div style={{ overflowX: "auto", marginBottom: 20 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ borderBottom: "2px solid var(--bd)" }}>
                        {["Property", "Stake", "Value (Share)", "Capital (Share)", "Occupancy", "Annual Rent (Share)", "Maint. Costs"].map((h) => (
                          <th key={h} style={{ textAlign: "left", padding: "4px 8px", color: "var(--tx3)", fontWeight: 700, fontSize: 11 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {s.propRows.map(({ p, stake, pValue, pCapital, pRent, pMaint, propUnits, occupied }) => (
                        <tr key={p.id} style={{ borderBottom: "1px solid var(--bd)" }}>
                          <td style={{ padding: "8px 8px" }}>
                            <div style={{ fontWeight: 700 }}>{p.name}</div>
                            <div style={{ fontSize: 10, color: "var(--tx3)" }}>{p.area} · {p.type}</div>
                          </td>
                          <td style={{ padding: "8px 8px" }}>
                            <span style={{ fontWeight: 800, fontSize: 14, color: "var(--ac)" }}>{stake}%</span>
                          </td>
                          <td style={{ padding: "8px 8px" }}>{fmt(Math.round(pValue))}</td>
                          <td style={{ padding: "8px 8px" }}>{fmt(Math.round(pCapital))}</td>
                          <td style={{ padding: "8px 8px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <span>{occupied.length}/{propUnits.length}</span>
                              <div style={{ width: 48, height: 5, background: "var(--bd)", borderRadius: 3, overflow: "hidden" }}>
                                <div style={{
                                  width: propUnits.length ? `${(occupied.length / propUnits.length) * 100}%` : "0%",
                                  height: "100%", background: "var(--ac)", borderRadius: 3,
                                }} />
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: "8px 8px", fontWeight: 700, color: "#15803D" }}>
                            {fmt(Math.round(pRent))}/yr
                          </td>
                          <td style={{ padding: "8px 8px", color: pMaint > 0 ? "#DC2626" : "var(--tx3)" }}>
                            {pMaint > 0 ? fmt(Math.round(pMaint)) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Two-column: Income + Expenses */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>

                  {/* ── Income Collections ─────────────────────────────── */}
                  <div>
                    <SecHd>Income Collections</SecHd>

                    {/* Cleared vs Pending summary tags */}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                      <span style={{ fontSize: 11, padding: "4px 10px", borderRadius: 6, background: "#ECFDF5", color: "#065F46", fontWeight: 700 }}>
                        ✓ Cleared {fmt(Math.round(s.clearedIncome))}
                      </span>
                      <span style={{ fontSize: 11, padding: "4px 10px", borderRadius: 6, background: "#FFFBEB", color: "#92400E", fontWeight: 700 }}>
                        ⏳ Pending {fmt(Math.round(s.pendingIncome))}
                      </span>
                    </div>

                    {/* Recent cleared cheques */}
                    {s.recentCleared.length === 0 ? (
                      <div style={{ fontSize: 11, color: "var(--tx3)" }}>No cleared income recorded yet.</div>
                    ) : (
                      <div style={{ display: "grid", gap: 4 }}>
                        {s.recentCleared.map((c) => {
                          const row   = s.propRows.find((r) => r.p.name === c.prop);
                          const stake = row?.stake || 0;
                          return (
                            <div key={c.id} style={{
                              display: "flex", alignItems: "center", gap: 8,
                              padding: "6px 8px", borderRadius: 6,
                              background: "var(--sf2)", border: "1px solid var(--bd)", fontSize: 11,
                            }}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontWeight: 700, color: "var(--tx)" }}>{c.tenant}</div>
                                <div style={{ fontSize: 10, color: "var(--tx3)" }}>{c.unit} · {c.prop}</div>
                              </div>
                              <div style={{ textAlign: "right", flexShrink: 0 }}>
                                <div style={{ fontWeight: 800, color: "#15803D" }}>
                                  {fmt(Math.round(c.amount * stake / 100))}
                                </div>
                                <div style={{ fontSize: 10, color: "var(--tx3)" }}>
                                  {stake}% of {fmt(c.amount)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* ── Expenses & Transfers ───────────────────────────── */}
                  <div>
                    <SecHd>Expenses &amp; Transfers</SecHd>

                    {/* Maintenance reserve */}
                    <div style={{
                      fontSize: 11, padding: "5px 10px", borderRadius: 6, marginBottom: 10,
                      background: "#EFF6FF", color: "#1E40AF", fontWeight: 700,
                    }}>
                      🔧 Maintenance Reserve {fmt(Math.round(s.reserveBalance))}
                    </div>

                    {/* Maintenance costs logged */}
                    {s.maintenanceCosts > 0 && (
                      <div style={{
                        fontSize: 11, padding: "5px 10px", borderRadius: 6, marginBottom: 10,
                        background: "#FEF2F2", color: "#B91C1C", fontWeight: 700,
                      }}>
                        🔩 Total Maintenance Paid {fmt(Math.round(s.maintenanceCosts))}
                      </div>
                    )}

                    {/* Outgoing pending transfers (owed) */}
                    {s.outgoing.length > 0 && (
                      <div style={{ display: "grid", gap: 4, marginBottom: 6 }}>
                        {s.outgoing.map((t) => (
                          <div key={t.id} style={{
                            display: "flex", alignItems: "center", gap: 8,
                            padding: "6px 8px", borderRadius: 6,
                            background: "var(--sf2)", border: "1px solid var(--bd)", fontSize: 11,
                          }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontWeight: 700, color: "var(--tx)" }}>→ To {t.to}</div>
                              <div style={{ fontSize: 10, color: "var(--tx3)" }}>{t.prop} · Due {t.due}</div>
                            </div>
                            <div style={{ textAlign: "right", flexShrink: 0 }}>
                              <div style={{ fontWeight: 800, color: "#DC2626" }}>{fmt(t.amount)}</div>
                              <Badge s={t.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Incoming pending transfers (receivable) */}
                    {s.incoming.length > 0 && (
                      <div style={{ display: "grid", gap: 4 }}>
                        {s.incoming.map((t) => (
                          <div key={t.id} style={{
                            display: "flex", alignItems: "center", gap: 8,
                            padding: "6px 8px", borderRadius: 6,
                            background: "var(--sf2)", border: "1px solid var(--bd)", fontSize: 11,
                          }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontWeight: 700, color: "var(--tx)" }}>← From {t.from}</div>
                              <div style={{ fontSize: 10, color: "var(--tx3)" }}>{t.prop} · Due {t.due}</div>
                            </div>
                            <div style={{ textAlign: "right", flexShrink: 0 }}>
                              <div style={{ fontWeight: 800, color: "#15803D" }}>{fmt(t.amount)}</div>
                              <Badge s={t.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {s.outgoing.length === 0 && s.incoming.length === 0 && s.maintenanceCosts === 0 && (
                      <div style={{ fontSize: 11, color: "var(--tx3)" }}>No pending expenses or transfers.</div>
                    )}
                  </div>

                </div>
              </div>
            )}
          </div>
        );
      })}

      {owners.length === 0 && (
        <div className="card" style={{ padding: 24, textAlign: "center", color: "var(--tx3)" }}>
          No owners registered yet. Add the first owner to get started.
        </div>
      )}

      {showNew  && <NewOwnerDrawer onClose={() => setShowNew(false)} />}
      {editFor  && <NewOwnerDrawer owner={editFor} onClose={() => setEditFor(null)} />}
    </>
  );
}
