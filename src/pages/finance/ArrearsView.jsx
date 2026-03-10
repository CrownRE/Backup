import { useState } from "react";
import { useApp }   from "../../context/AppContext";
import { fmt }      from "../../utils/format";
import { TODAY }    from "../../utils/dates";
import { ChequeDrawer } from "../../components/cheques/ChequeDrawer";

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

function computePaymentInfo(targetId, allCheques) {
  const c = allCheques.find((x) => x.id === targetId);
  if (!c) return null;
  const group = allCheques
    .filter((x) => x.unit === c.unit && x.tenant === c.tenant && !x.replacesId)
    .sort((a, b) => (a.due < b.due ? -1 : 1));
  const idx = group.findIndex((x) => x.id === targetId) + 1;
  return idx > 0 ? { idx, total: group.length } : null;
}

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
            <input className="form-in" type="number" min="1" max={outstanding} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Reason</div>
            <input className="form-in" placeholder="e.g. Goodwill, court settlement…" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <div className="drw-ft">
          <button className="btn" style={{ color: "#DC2626", borderColor: "#FECACA" }} onClick={handle}>
            Confirm Write-off
          </button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </>
  );
}

export function ArrearsView() {
  const { cheques, updateCheque, properties, owners, role } = useApp();
  const [writeOffFor,    setWriteOffFor]    = useState(null);
  const [expandedMonth,  setExpandedMonth]  = useState(null);
  const [arrPropFilter,  setArrPropFilter]  = useState("All");
  const [arrOwnerFilter, setArrOwnerFilter] = useState("All");
  const [arrBankFilter,  setArrBankFilter]  = useState("All");
  const [viewCheque,     setViewCheque]     = useState(null);

  const rentBanks = [...new Set(
    cheques.filter((c) => !c.isDeposit && !c.isVatCheque).map((c) => c.bank).filter(Boolean)
  )].sort();

  const ownerPropNames = arrOwnerFilter === "All" ? null
    : new Set(properties.filter((p) => p.owners?.some((o) => o.name === arrOwnerFilter)).map((p) => p.name));

  const rentCheques = cheques
    .filter((c) => !c.isDeposit && !c.isVatCheque && c.status !== "Replaced")
    .filter((c) => arrPropFilter  === "All" || c.prop === arrPropFilter)
    .filter((c) => arrBankFilter  === "All" || c.bank === arrBankFilter)
    .filter((c) => !ownerPropNames || ownerPropNames.has(c.prop));

  let runningArrears = 0;
  const monthRows = rollingMonths().map(({ key, label, isFuture }) => {
    const target = rentCheques.filter((c) => c.due.startsWith(key)).reduce((s, c) => s + c.amount, 0);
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

  const openArrears = rentCheques
    .filter((c) => c.due < TODAY && !["Cleared", "Cash Paid", "Replaced", "Partial Paid"].includes(c.status))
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
                    style={{ background: r.isFuture ? "var(--sf2)" : undefined, cursor: !r.isFuture && r.receipts.length > 0 ? "pointer" : undefined, opacity: r.isFuture ? 0.7 : 1 }}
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
                        <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 4, color: pctColor(r.pct), background: pctBg(r.pct) }}>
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
                  {expandedMonth === r.key && (
                    <tr key={`${r.key}-receipts`}>
                      <td colSpan={6} style={{ padding: 0, background: "var(--sf2)" }}>
                        <div style={{ padding: "8px 16px 12px" }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>
                            Receipt Log — {r.label}
                          </div>
                          {r.receipts.map((ch) => (
                            <div key={ch.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "5px 0", borderBottom: "1px solid var(--bd)", fontSize: 11 }}>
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
        <div className="card-h"><span className="card-t">Open Arrears ({openArrears.length})</span></div>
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
                      <td style={{ textAlign: "right", fontSize: 11, fontWeight: 700, color: "#DC2626" }}>{days}d</td>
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

      {writeOffFor && (
        <WriteOffDrawer cheque={writeOffFor} role={role} onClose={() => setWriteOffFor(null)} />
      )}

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
