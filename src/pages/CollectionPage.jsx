import { useState } from "react";
import { useApp }   from "../context/AppContext";
import { fmt }      from "../utils/format";
import { TODAY, addDays, addMonths, dStr } from "../utils/dates";
import { ChequeDrawer } from "../components/cheques/ChequeDrawer";

function computePaymentInfo(targetId, allCheques) {
  const c = allCheques.find((x) => x.id === targetId);
  if (!c) return null;
  const group = allCheques
    .filter((x) => x.unit === c.unit && x.tenant === c.tenant && !x.replacesId)
    .sort((a, b) => (a.due < b.due ? -1 : 1));
  const idx = group.findIndex((x) => x.id === targetId) + 1;
  return idx > 0 ? { idx, total: group.length } : null;
}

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
  cur.setDate(cur.getDate() - (cur.getDay() + 6) % 7);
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
    const key    = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}`;
    const mStart = dStr(cur);
    const lastDay = new Date(cur.getFullYear(), cur.getMonth() + 1, 0);
    const mEnd   = dStr(lastDay);
    const label  = cur.toLocaleString("en-GB", { month: "short", year: "numeric" });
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

const PERIOD_MODES = ["daily", "weekly", "monthly", "yearly", "custom"];

export function CollectionPage() {
  const { cheques, updateCheque, properties, owners, role } = useApp();

  const [viewCheque,      setViewCheque]      = useState(null);
  const [collPeriod,      setCollPeriod]      = useState("monthly");
  const [collStart,       setCollStart]       = useState(addMonths(TODAY, -11).slice(0, 7) + "-01");
  const [collEnd,         setCollEnd]         = useState(TODAY);
  const [expandedColl,    setExpandedColl]    = useState(null);
  const [collPropFilter,  setCollPropFilter]  = useState("All");
  const [collOwnerFilter, setCollOwnerFilter] = useState("All");
  const [collBankFilter,  setCollBankFilter]  = useState("All");

  const rentBanks = [...new Set(
    cheques.filter((c) => !c.isDeposit && !c.isVatCheque).map((c) => c.bank).filter(Boolean)
  )].sort();

  const ownerPropNames = collOwnerFilter === "All" ? null
    : new Set(properties.filter((p) => p.owners?.some((o) => o.name === collOwnerFilter)).map((p) => p.name));

  const rentCheques = cheques
    .filter((c) => !c.isDeposit && !c.isVatCheque && c.status !== "Replaced")
    .filter((c) => collPropFilter  === "All" || c.prop === collPropFilter)
    .filter((c) => collBankFilter  === "All" || c.bank === collBankFilter)
    .filter((c) => !ownerPropNames || ownerPropNames.has(c.prop));

  const periods =
    collPeriod === "daily"   ? dailyPeriods(collStart, collEnd) :
    collPeriod === "weekly"  ? weeklyPeriods(collStart, collEnd) :
    collPeriod === "monthly" ? monthlyPeriods(collStart, collEnd) :
    collPeriod === "yearly"  ? yearlyPeriods(collStart.slice(0, 4), collEnd.slice(0, 4)) :
    dailyPeriods(collStart, collEnd);

  const collRows = periods.map((p, idx) => {
    const due         = rentCheques.filter((c) => c.due >= p.start && c.due <= p.end);
    const target      = due.reduce((s, c) => s + c.amount, 0);
    const cleared     = rentCheques.filter((c) =>
      c.status === "Cleared" && (c.clearedAt || c.due) >= p.start && (c.clearedAt || c.due) <= p.end
    );
    const collected   = cleared.reduce((s, c) => s + c.amount, 0);
    const uncollected = due.filter((c) => c.status !== "Cleared");
    const pct         = target > 0 ? Math.round((collected / target) * 100) : null;
    const isFuture    = p.end > TODAY;
    return { ...p, seq: idx + 1, target, collected, uncollected, cleared, pct, isFuture };
  });

  const grandTarget    = collRows.reduce((s, r) => s + r.target,    0);
  const grandCollected = collRows.reduce((s, r) => s + r.collected, 0);
  const grandPct       = grandTarget > 0 ? Math.round((grandCollected / grandTarget) * 100) : null;

  const pctColor = (p) => p == null ? "var(--tx3)" : p >= 90 ? "#15803D" : p >= 70 ? "#B45309" : "#DC2626";
  const pctBg    = (p) => p == null ? "transparent" : p >= 90 ? "#D1FAE5" : p >= 70 ? "#FEF3C7" : "#FEE2E2";

  const switchPeriod = (mode) => {
    setCollPeriod(mode);
    if (mode !== "custom" && PERIOD_DEFAULTS[mode]) {
      const { s, e } = PERIOD_DEFAULTS[mode]();
      setCollStart(s);
      setCollEnd(e);
    }
    setExpandedColl(null);
  };

  return (
    <>
      <div className="ph">
        <div className="ph-t">Collection</div>
        <div className="ph-s">Rent collection summary by period across all properties.</div>
      </div>

      {/* Period selector + date range */}
      <div className="card" style={{ padding: "10px 14px", marginBottom: 0 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 4 }}>
            {PERIOD_MODES.map((m) => (
              <button
                key={m}
                className={`btn ${collPeriod === m ? "btn-p" : ""}`}
                style={{ fontSize: 11, padding: "4px 10px", textTransform: "capitalize" }}
                onClick={() => switchPeriod(m)}
              >
                {m}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center", marginLeft: "auto" }}>
            <span style={{ fontSize: 11, color: "var(--tx3)" }}>From</span>
            <input
              className="form-in"
              type="date"
              style={{ width: 140 }}
              value={collStart}
              onChange={(e) => { setCollStart(e.target.value); setExpandedColl(null); }}
            />
            <span style={{ fontSize: 11, color: "var(--tx3)" }}>To</span>
            <input
              className="form-in"
              type="date"
              style={{ width: 140 }}
              value={collEnd}
              onChange={(e) => { setCollEnd(e.target.value); setExpandedColl(null); }}
            />
          </div>
        </div>

        {/* Filter bar */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
          <select className="form-in" style={{ minWidth: 160 }} value={collPropFilter} onChange={(e) => setCollPropFilter(e.target.value)}>
            <option value="All">All Properties</option>
            {properties.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
          </select>
          <select className="form-in" style={{ minWidth: 140 }} value={collOwnerFilter} onChange={(e) => setCollOwnerFilter(e.target.value)}>
            <option value="All">All Owners</option>
            {owners.map((o) => <option key={o.id} value={o.name}>{o.name}</option>)}
          </select>
          <select className="form-in" style={{ minWidth: 160 }} value={collBankFilter} onChange={(e) => setCollBankFilter(e.target.value)}>
            <option value="All">All Banks</option>
            {rentBanks.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>

        {/* Summary chips */}
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <div className="stat-chip"><span className="chip-lb">Total Target</span><span className="chip-vl">{grandTarget > 0 ? fmt(grandTarget) : "—"}</span></div>
          <div className="stat-chip"><span className="chip-lb">Total Cleared</span><span className="chip-vl" style={{ color: "#15803D" }}>{grandCollected > 0 ? fmt(grandCollected) : "—"}</span></div>
          <div className="stat-chip">
            <span className="chip-lb">Overall %</span>
            <span className="chip-vl" style={{ color: pctColor(grandPct) }}>
              {grandPct != null ? `${grandPct}%` : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Collection table */}
      <div className="card" style={{ marginTop: 12, overflow: "hidden" }}>
        <div className="card-h"><span className="card-t">Collection Summary ({collRows.length} periods)</span></div>
        <div className="tbl">
          <table>
            <thead>
              <tr>
                <th style={{ width: 36, textAlign: "center" }}>#</th>
                <th>Period</th>
                <th style={{ textAlign: "right" }}>Target</th>
                <th style={{ textAlign: "right" }}>Cleared</th>
                <th style={{ textAlign: "center" }}>%</th>
                <th style={{ textAlign: "right" }}>Uncleared</th>
                <th style={{ width: 28 }} />
              </tr>
            </thead>
            <tbody>
              {collRows.map((r) => {
                const isExpanded = expandedColl === r.key;
                const canExpand  = r.uncollected.length > 0 || r.cleared.length > 0;
                return (
                  <>
                    <tr
                      key={r.key}
                      style={{
                        background: r.isFuture ? "var(--sf2)" : undefined,
                        opacity: r.isFuture ? 0.7 : 1,
                        cursor: canExpand ? "pointer" : undefined,
                        fontStyle: r.isFuture ? "italic" : undefined,
                      }}
                      onClick={() => canExpand && setExpandedColl(isExpanded ? null : r.key)}
                    >
                      <td style={{ textAlign: "center", fontSize: 11, color: "var(--tx3)", fontStyle: "normal" }}>{r.seq}</td>
                      <td>
                        <span style={{ fontWeight: 600, fontSize: 12 }}>{r.label}</span>
                        {r.isFuture && <span style={{ fontSize: 10, color: "var(--tx3)", marginLeft: 6 }}>forecast</span>}
                      </td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 12 }}>
                        {r.target > 0 ? fmt(r.target) : <span style={{ color: "var(--tx3)" }}>—</span>}
                      </td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 12 }}>
                        {r.collected > 0 ? fmt(r.collected) : <span style={{ color: "var(--tx3)" }}>—</span>}
                      </td>
                      <td style={{ textAlign: "center" }}>
                        {r.pct != null ? (
                          <span style={{
                            fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 4,
                            color: pctColor(r.pct), background: pctBg(r.pct),
                          }}>
                            {r.pct}%
                          </span>
                        ) : <span style={{ color: "var(--tx3)", fontSize: 11 }}>—</span>}
                      </td>
                      <td style={{ textAlign: "right", fontSize: 12 }}>
                        {r.uncollected.length > 0 ? (
                          <span style={{ color: "#DC2626", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                            {fmt(r.uncollected.reduce((s, c) => s + c.amount, 0))}
                          </span>
                        ) : (
                          r.target > 0 ? <span style={{ color: "#15803D", fontWeight: 700 }}>✓</span>
                                       : <span style={{ color: "var(--tx3)" }}>—</span>
                        )}
                      </td>
                      <td style={{ textAlign: "center", fontSize: 11, color: "var(--ac)" }}>
                        {canExpand ? (isExpanded ? "▲" : "▼") : null}
                      </td>
                    </tr>

                    {/* Expanded drill-down */}
                    {isExpanded && (
                      <tr key={`${r.key}-detail`}>
                        <td colSpan={7} style={{ padding: 0, background: "var(--sf2)" }}>
                          <div style={{ padding: "10px 16px 14px" }}>

                            {/* A. Cleared Payments */}
                            {r.cleared.length > 0 && (
                              <>
                                <div style={{ fontSize: 10, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>
                                  Cleared Payments ({r.cleared.length})
                                </div>
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11, marginBottom: 12 }}>
                                  <thead>
                                    <tr style={{ borderBottom: "1px solid var(--bd)" }}>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>#</th>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Ref</th>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Property</th>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Unit</th>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Due On</th>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Cleared On</th>
                                      <th style={{ textAlign: "right", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Amount</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {r.cleared.map((ch, ci) => {
                                      const origNo = ch.replacesId ? rentCheques.find((c) => c.id === ch.replacesId)?.no : null;
                                      return (
                                        <tr key={ch.id} style={{ borderBottom: "1px solid var(--bd)" }}>
                                          <td style={{ padding: "4px 6px", color: "var(--tx3)" }}>{ci + 1}</td>
                                          <td style={{ padding: "4px 6px", fontFamily: "monospace" }}>
                                            <span
                                              style={{ color: "var(--ac)", cursor: "pointer", textDecoration: "underline" }}
                                              onClick={() => setViewCheque(cheques.find((x) => x.id === ch.id) || ch)}
                                            >
                                              {ch.monthRef || ch.no}
                                            </span>
                                            {origNo && <div style={{ fontSize: 9, color: "var(--tx3)", fontFamily: "sans-serif" }}>replaces {origNo}</div>}
                                          </td>
                                          <td style={{ padding: "4px 6px", color: "var(--tx2)" }}>{ch.prop}</td>
                                          <td style={{ padding: "4px 6px", color: "var(--tx2)" }}>{ch.unit}</td>
                                          <td style={{ padding: "4px 6px", color: "var(--tx3)" }}>{ch.due}</td>
                                          <td style={{ padding: "4px 6px", color: "var(--tx2)" }}>{ch.clearedAt || "—"}</td>
                                          <td style={{ padding: "4px 6px", textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmt(ch.amount)}</td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </>
                            )}

                            {/* B. Uncollected */}
                            {r.uncollected.length > 0 && (
                              <>
                                <div style={{ fontSize: 10, fontWeight: 700, color: "#DC2626", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>
                                  Uncleared ({r.uncollected.length})
                                </div>
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                                  <thead>
                                    <tr style={{ borderBottom: "1px solid var(--bd)" }}>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Cheque</th>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Property</th>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Unit</th>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Due On</th>
                                      <th style={{ textAlign: "right", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Amount</th>
                                      <th style={{ textAlign: "left", padding: "3px 6px", color: "var(--tx3)", fontWeight: 600 }}>Status</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {r.uncollected.map((ch) => {
                                      const replacements = ch.status === "Partial Paid"
                                        ? rentCheques.filter((c) => c.replacesId === ch.id)
                                        : [];
                                      const allCleared = replacements.length > 0 && replacements.every((c) => c.status === "Cleared");
                                      const latestClear = allCleared
                                        ? replacements.reduce((max, c) => (c.clearedAt || "") > max ? (c.clearedAt || "") : max, "")
                                        : null;
                                      return (
                                        <tr key={ch.id} style={{ borderBottom: "1px solid var(--bd)" }}>
                                          <td style={{ padding: "4px 6px", fontFamily: "monospace" }}>
                                            <span
                                              style={{ color: "var(--ac)", cursor: "pointer", textDecoration: "underline" }}
                                              onClick={() => setViewCheque(cheques.find((x) => x.id === ch.id) || ch)}
                                            >
                                              {ch.no}
                                            </span>
                                          </td>
                                          <td style={{ padding: "4px 6px", color: "var(--tx2)" }}>{ch.prop}</td>
                                          <td style={{ padding: "4px 6px", color: "var(--tx2)" }}>{ch.unit}</td>
                                          <td style={{ padding: "4px 6px", color: "var(--tx2)" }}>{ch.due}</td>
                                          <td style={{ padding: "4px 6px", textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmt(ch.amount)}</td>
                                          <td style={{ padding: "4px 6px" }}>
                                            <span style={{
                                              fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 4,
                                              background: ch.status === "Returned" ? "#FEE2E2" : "#FEF3C7",
                                              color:      ch.status === "Returned" ? "#DC2626"  : "#B45309",
                                            }}>
                                              {ch.status}
                                            </span>
                                            {allCleared && latestClear && (
                                              <div style={{ fontSize: 9, color: "#15803D", marginTop: 2 }}>balance cleared {latestClear}</div>
                                            )}
                                            {replacements.length > 0 && !allCleared && (
                                              <div style={{ fontSize: 9, color: "#B45309", marginTop: 2 }}>balance replaced</div>
                                            )}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
              {collRows.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: "24px 16px", textAlign: "center", color: "var(--tx3)", fontSize: 13 }}>
                    No data for the selected period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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
