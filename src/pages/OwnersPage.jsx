import { useState }          from "react";
import { useApp }            from "../context/AppContext";
import { fmt }               from "../utils/format";
import { Badge }             from "../components/ui/Badge";
import { NewOwnerDrawer }    from "../components/owners/NewOwnerDrawer";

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

export function OwnersPage() {
  const { owners, properties, units, cheques, transfers, maintenanceLogs, role } = useApp();
  const [expanded, setExpanded] = useState(null);
  const [showNew,  setShowNew]  = useState(false);
  const [editFor,  setEditFor]  = useState(null);

  // Page-level totals (non-duplicated — based on full property values, not stake-weighted)
  const totalPortfolio = properties.reduce((s, p) => s + (p.value || 0), 0);
  const totalCleared   = cheques.filter((c) => c.status === "Cleared").reduce((s, c) => s + c.amount, 0);

  return (
    <>
      <div className="ph">
        <div className="ph-t">Owners</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div className="ph-s">
            {owners.length} registered owners · {properties.length} properties · Portfolio {fmt(totalPortfolio)}
          </div>
          {role === "admin" && (
            <button className="btn btn-p" style={{ fontSize: 12 }} onClick={() => setShowNew(true)}>
              + New Owner
            </button>
          )}
        </div>
      </div>

      {owners.map((owner) => {
        const s      = computeStats(owner, properties, units, cheques, transfers, maintenanceLogs);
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
                      const ps  = owner.vatPeriodStart    || 1;
                      const sd  = owner.vatSubmissionDays || 28;
                      const m1  = new Date().getMonth() + 1;
                      const off = (m1 - ps + 12) % 12;
                      const qOff     = Math.floor(off / 3) * 3;
                      const qStartM1 = ((ps - 1 + qOff) % 12) + 1;
                      let   qStartY  = new Date().getFullYear();
                      if (qStartM1 > m1) qStartY -= 1;
                      const endM = ((qStartM1 - 1 + 2) % 12) + 1;
                      const endY = endM < qStartM1 ? qStartY + 1 : qStartY;
                      const due  = new Date(endY, endM, sd);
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
