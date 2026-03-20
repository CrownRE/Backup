import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useApp, useNav } from "../../context/AppContext";
import { Badge, VTog, SortTh, EmptyState } from "../ui/Badge";
import { ChequeDrawer }  from "./ChequeDrawer";
import { fmt }           from "../../utils/format";
import { TODAY, MONTHS, dStr } from "../../utils/dates";
import { isOverdue, canTransition, can } from "../../utils/businessRules";
import { buildChequeHierarchy } from "../../utils/cheques";


const ALL_STATUSES = [
  "Upcoming","Replacement Chq","Given Notice","Collected","Deposited","Pending Verification",
  "Verified","Cleared","Returned","Court Case","Cash Paid","Amended","Replaced","Partial Paid",
];

function ordinal(n) {
  const s = ["th","st","nd","rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function daysDiff(dueDateStr) {
  const due = new Date(dueDateStr + "T00:00:00");
  const now = new Date(TODAY   + "T00:00:00");
  return Math.round((due - now) / 86400000);
}

function isUrgentGivenNotice(c) {
  return c.status === "Given Notice" && c.noticeDeadline && daysDiff(c.noticeDeadline) <= 2;
}

function DaysLabel({ due, status, noticeDeadline }) {
  if (status === "Given Notice" && noticeDeadline) {
    const d = daysDiff(noticeDeadline);
    if (d <= 0) return <span style={{ color: "#DC2626", fontWeight: 800 }}>Deadline reached</span>;
    if (d <= 2) return <span style={{ color: "#D97706", fontWeight: 700 }}>Notice: {d}d left</span>;
    return <span style={{ color: "var(--tx3)" }}>Notice: {d}d left</span>;
  }
  const d = daysDiff(due);
  if (d === 0) return <span style={{ color: "#D97706", fontWeight: 700 }}>Due today</span>;
  if (d > 0  ) return <span style={{ color: "var(--tx3)" }}>in {d}d</span>;
  if (status === "Upcoming")
    return <span style={{ color: "#DC2626", fontWeight: 800 }}>{Math.abs(d)}d overdue</span>;
  return <span style={{ color: "var(--tx3)" }}>{Math.abs(d)}d ago</span>;
}

// ── Range helpers ──────────────────────────────────────────────────────────────
function computeRange(view, viewDate) {
  if (view === "All") return null;
  const d = new Date(viewDate + "T00:00:00");
  if (view === "Day") return { start: viewDate, end: viewDate };
  if (view === "Week") {
    const dow = (d.getDay() + 6) % 7;
    const mon = new Date(d); mon.setDate(d.getDate() - dow);
    const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    return { start: dStr(mon), end: dStr(sun) };
  }
  if (view === "Month") {
    return {
      start: dStr(new Date(d.getFullYear(), d.getMonth(), 1)),
      end:   dStr(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
    };
  }
  return null;
}

function buildRangeLabel(view, viewDate, range) {
  if (!range) return "All";
  if (view === "Day") {
    const d = new Date(viewDate + "T00:00:00");
    return d.toLocaleDateString("en-AE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }
  if (view === "Week") {
    const s = new Date(range.start + "T00:00:00");
    const e = new Date(range.end   + "T00:00:00");
    if (s.getMonth() === e.getMonth())
      return `${s.getDate()} – ${e.getDate()} ${MONTHS[e.getMonth()]} ${e.getFullYear()}`;
    return `${s.getDate()} ${MONTHS[s.getMonth()]} – ${e.getDate()} ${MONTHS[e.getMonth()]} ${e.getFullYear()}`;
  }
  if (view === "Month") {
    const d = new Date(viewDate + "T00:00:00");
    return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }
  return "";
}

/**
 * Memoized row component for cheque display.
 * Prevents unnecessary re-renders when other rows change.
 */
const ChequeRow = React.memo(function ChequeRow({ 
  cheque, 
  isDepositsQueue, 
  bulkSelected, 
  onToggleBulk, 
  onSelect,
  paymentIndexMap,
  filedKeys
}) {
  const overdue = cheque.status === "Upcoming" && isOverdue(cheque.due);
  const urgentNotice = isUrgentGivenNotice(cheque);
  const courtCase = filedKeys.has(`${cheque.tenant}|${cheque.unit}`) && cheque.status === "Returned";
  const displayStatus = courtCase ? "Court Case" : cheque.status;
  const pmt = paymentIndexMap[cheque.id];

  return (
    <tr
      onClick={() => onSelect(cheque)}
      className={courtCase ? "row-court" : overdue || urgentNotice ? "row-urgent" : ""}
    >
      {isDepositsQueue && (
        <td style={{ textAlign: "center", width: 32 }} onClick={(e) => e.stopPropagation()}>
          {!cheque.isDeposit && (
            <input
              type="checkbox"
              checked={bulkSelected.has(cheque.id)}
              onChange={() => onToggleBulk(cheque.id)}
            />
          )}
        </td>
      )}
      <td>
        <div className="td-m">
          {cheque.unit} · {cheque.prop}
          {cheque.isDeposit   && <span className="chip chip-teal">DEPOSIT</span>}
          {overdue            && <span className="chip chip-red">OVERDUE</span>}
          {urgentNotice       && <span className="chip chip-orange">FOLLOW UP</span>}
          {courtCase          && <span className="chip chip-purple">COURT</span>}
        </div>
        <div className="td-s">{cheque.tenant}</div>
        {pmt && (
          <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 1 }}>
            {ordinal(pmt.idx)} of {pmt.total}
          </div>
        )}
      </td>
      <td className="td-a">
        {fmt(cheque.totalWithVat || cheque.amount)}
        {cheque.vatAmount > 0 && (
          <div style={{ fontSize: 10, color: "var(--tx3)", fontWeight: 400, marginTop: 1 }}>
            incl. {fmt(cheque.vatAmount)} VAT
          </div>
        )}
      </td>
      <td>
        <DaysLabel due={cheque.due} status={cheque.status} noticeDeadline={cheque.noticeDeadline} />
        <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 1 }}>
          {cheque.status === "Given Notice" && cheque.noticeDeadline
            ? `deadline: ${cheque.noticeDeadline}`
            : cheque.due}
        </div>
        {cheque.status === "Replaced" && cheque.replacedBy && (
          <div style={{ fontSize: 10, color: "#92400E", marginTop: 1 }}>
            → replaced by {cheque.replacedBy.no} · due {cheque.replacedBy.due}
          </div>
        )}
        {cheque.status === "Partial Paid" && cheque.partialInfo && (
          <div style={{ fontSize: 10, color: "#0369A1", marginTop: 1 }}>
            → {fmt(cheque.partialInfo.paid)} collected · {fmt(cheque.partialInfo.balance)} due {cheque.partialInfo.balanceDue}
          </div>
        )}
      </td>
      <td style={{ fontFamily: "monospace", fontSize: 12 }}>{cheque.no}</td>
      <td><Badge s={displayStatus} /></td>
    </tr>
  );
});

/**
 * Memoized sub-row component for substituted cheques.
 */
const SubChequeRow = React.memo(function SubChequeRow({ 
  cheque, 
  isDepositsQueue,
  filedKeys
}) {
  const displayStatus = filedKeys.has(`${cheque.tenant}|${cheque.unit}`) && cheque.status === "Returned" 
    ? "Court Case" 
    : cheque.status;

  return (
    <tr style={{ background: "var(--sf2)", opacity: 0.9 }}>
      {isDepositsQueue && <td />}
      <td>
        <div className="td-m" style={{ fontSize: 11, paddingLeft: 14 }}>↳ {cheque.unit} · {cheque.prop}</div>
        <div className="td-s">{cheque.tenant}</div>
      </td>
      <td className="td-a">
        {fmt(cheque.totalWithVat || cheque.amount)}
        {cheque.vatAmount > 0 && (
          <div style={{ fontSize: 10, color: "var(--tx3)", fontWeight: 400, marginTop: 1 }}>
            incl. {fmt(cheque.vatAmount)} VAT
          </div>
        )}
      </td>
      <td>
        <DaysLabel due={cheque.due} status={cheque.status} noticeDeadline={cheque.noticeDeadline} />
        <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 1 }}>{cheque.due}</div>
      </td>
      <td style={{ fontFamily: "monospace", fontSize: 12 }}>{cheque.no}</td>
      <td><Badge s={displayStatus} /></td>
    </tr>
  );
});

export function ChequesTable({ title, filter, showViewToggle, pageId }) {
  const { cheques, updateCheque, role, tenants, courts, properties } = useApp();
  const { navParam } = useNav();

  const [view,         setView]        = useState("Day");
  const [viewDate,     setViewDate]    = useState(TODAY);
  const [selected,     setSelected]    = useState(null);

  useEffect(() => {
    if (navParam?.openChequeId) {
      const ch = cheques.find((c) => c.id === navParam.openChequeId);
      if (ch) setSelected(ch);
    }
  }, [navParam]);

  const [sort,         setSort]        = useState({ k: "due", d: "asc" });
  const [hideOverdue,  setHideOverdue] = useState(true);
  const [groupByBank,  setGroupByBank] = useState(false);
  const [hiddenBanks,  setHiddenBanks] = useState(new Set());
  const [statusFilter, setStatusFilter]= useState("");
  const [dateFrom,     setDateFrom]    = useState("");
  const [dateTo,       setDateTo]      = useState("");
  const [showFilters,  setShowFilters] = useState(false);
  // Bulk deposit selection (deposits queue only)
  const [bulkSelected, setBulkSelected] = useState(new Set());
  const [bulkResult,   setBulkResult]   = useState(null);

  const isDepositsQueue = pageId === "deposits";

  const viewRange  = computeRange(view, viewDate);
  const rangeLabel = buildRangeLabel(view, viewDate, viewRange);

  const navigate = (dir) => {
    const d = new Date(viewDate + "T00:00:00");
    if (view === "Day")   d.setDate(d.getDate()  + dir);
    if (view === "Week")  d.setDate(d.getDate()  + dir * 7);
    if (view === "Month") d.setMonth(d.getMonth() + dir);
    setViewDate(dStr(d));
  };

  // Tenant phone lookup map
  const phoneMap = useMemo(() => {
    const m = {};
    (tenants || []).forEach((t) => { m[t.name] = t.phone; });
    return m;
  }, [tenants]);

  // Set of "tenant|unit" keys for filed court cases
  const filedKeys = useMemo(() =>
    new Set(
      (courts || [])
        .filter((c) => c.status === "Filed")
        .map((c) => `${c.tenant}|${c.unit}`)
    ),
  [courts]);

  // Payment position map: { [chequeId]: { idx, total } }
  const paymentIndexMap = useMemo(() => {
    const byKey = {};
    cheques.forEach((c) => {
      if (c.replacesId) return; // sub-payments don't count as standalone
      const key = `${c.tenant}|${c.unit}`;
      if (!byKey[key]) byKey[key] = [];
      byKey[key].push(c);
    });
    const map = {};
    Object.values(byKey).forEach((group) => {
      const sorted = [...group].sort((a, b) => a.due < b.due ? -1 : 1);
      sorted.forEach((c, i) => { map[c.id] = { idx: i + 1, total: sorted.length }; });
    });
    return map;
  }, [cheques]);

  const isCourtCase = (c) => filedKeys.has(`${c.tenant}|${c.unit}`) && c.status === "Returned";
  const getDisplayStatus = (c) => isCourtCase(c) ? "Court Case" : c.status;

  const filtered = useMemo(() => {
    const isOv = (c) =>
      (c.status === "Upcoming" && isOverdue(c.due)) ||
      (c.status === "Given Notice" && !isUrgentGivenNotice(c));

    const courtCase = (c) => filedKeys.has(`${c.tenant}|${c.unit}`) && c.status === "Returned";

    let list = cheques.filter(filter || (() => true));

    if (showViewToggle && viewRange) {
      const needsAction = (c) => isOv(c) || c.status === "Returned" || isUrgentGivenNotice(c);
      list = list.filter((c) => (c.due >= viewRange.start && c.due <= viewRange.end) || needsAction(c));
    }
    if (hideOverdue)  list = list.filter((c) => !isOv(c));
    if (statusFilter) list = list.filter((c) => (courtCase(c) ? "Court Case" : c.status) === statusFilter);
    if (dateFrom)     list = list.filter((c) => c.due >= dateFrom);
    if (dateTo)       list = list.filter((c) => c.due <= dateTo);

    return [...list].sort((a, b) => {
      const av = a[sort.k], bv = b[sort.k];
      return sort.d === "asc" ? (av > bv ? 1 : -1) : (av < bv ? 1 : -1);
    });
  }, [cheques, filter, viewRange, showViewToggle, sort, hideOverdue, statusFilter, dateFrom, dateTo, filedKeys]);

  const allBanks = useMemo(() => {
    if (!groupByBank) return [];
    return [...new Set(filtered.map((c) => c.bank))].sort();
  }, [filtered, groupByBank]);

  const toggleBank = (bank) => setHiddenBanks((prev) => {
    const next = new Set(prev);
    if (next.has(bank)) next.delete(bank); else next.add(bank);
    return next;
  });

  const groups = useMemo(() => {
    if (!groupByBank) return [{ bank: null, items: filtered }];
    const map = {};
    filtered.forEach((c) => {
      if (!map[c.bank]) map[c.bank] = [];
      map[c.bank].push(c);
    });
    return Object.entries(map)
      .filter(([bank]) => !hiddenBanks.has(bank))
      .map(([bank, items]) => ({ bank, items }));
  }, [filtered, groupByBank, hiddenBanks]);

  const updateAndSync = (updated) => { updateCheque(updated); setSelected(updated); };

  const handleBulkDeposit = () => {
    const toDeposit = [];
    const errors = [];

    bulkSelected.forEach((id) => {
      const c = cheques.find((ch) => ch.id === id);
      if (!c) return;

      // Check transition validity
      const t = canTransition(c.status, "Deposited");
      if (!t.ok) {
        errors.push(`${c.no}: ${t.reason}`);
        return;
      }

      // Check permission
      if (!can(role, "canDeposit")) {
        errors.push(`${c.no}: Insufficient permissions to deposit.`);
        return;
      }

      toDeposit.push(c);
    });

    if (errors.length > 0) {
      alert("Cannot deposit some cheques:\n\n" + errors.join("\n"));
      return;
    }

    const succeeded = [];
    const failed    = [];
    toDeposit.forEach((c) => {
      try {
        updateCheque({ ...c, status: "Deposited" });
        succeeded.push(c.no);
      } catch {
        failed.push(c.no);
      }
    });
    setBulkSelected(new Set());
    setBulkResult({ succeeded: succeeded.length, failed });
  };

  const toggleBulk = useCallback((id) => setBulkSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  }), []);

  const toggleBulkAll = () => {
    const rentItems = filtered.filter((c) => !c.isDeposit);
    if (bulkSelected.size === rentItems.length) {
      setBulkSelected(new Set());
    } else {
      setBulkSelected(new Set(rentItems.map((c) => c.id)));
    }
  };

  const hasFilters = !hideOverdue || statusFilter || dateFrom || dateTo;

  // ── Export ───────────────────────────────────────────────────────────────────
  const exportCheques = (format) => {
    // No tenant column in exports
    const headers = ["Unit", "Property", "Amount (AED)", "VAT (AED)", "Total incl. VAT (AED)", "Due Date", "Cheque No.", "Payment", "Status"];
    const toRow   = (c) => {
      const pmt = paymentIndexMap[c.id];
      const pmtStr = pmt ? `${ordinal(pmt.idx)} of ${pmt.total}` : "";
      return [c.unit, c.prop, c.amount, c.vatAmount || 0, c.totalWithVat || c.amount, c.due, c.no, pmtStr, c.status];
    };

    // Respect bank visibility
    const visibleItems = groupByBank ? groups.flatMap((g) => g.items) : filtered;

    // Sort: due date → bank → property → unit
    const sorted = [...visibleItems].sort((a, b) => {
      if (a.due  !== b.due)  return a.due  < b.due  ? -1 : 1;
      if (a.bank !== b.bank) return a.bank < b.bank ? -1 : 1;
      if (a.prop !== b.prop) return a.prop < b.prop ? -1 : 1;
      return a.unit < b.unit ? -1 : 1;
    });

    // Group: date → bank → items[]
    const dateMap = {};
    sorted.forEach((c) => {
      if (!dateMap[c.due])        dateMap[c.due]        = {};
      if (!dateMap[c.due][c.bank]) dateMap[c.due][c.bank] = [];
      dateMap[c.due][c.bank].push(c);
    });

    // Bank rep lookup: bank account → representative name (from PROPERTIES)
    const bankRepMap = {};
    properties.forEach((p) => {
      if (p.bank && p.bankRepresentative?.name) bankRepMap[p.bank] = p.bankRepresentative.name;
    });
    const bankLabel = (bank) => bankRepMap[bank] ? `${bankRepMap[bank]} — ${bank}` : bank;

    const fname   = `cheques_${viewRange?.start || "all"}`;
    const fmtDate = (ds) => new Date(ds + "T00:00:00").toLocaleDateString("en-AE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    // Split items into cheque vs cash payments
    const sumGrp = (items) => {
      const chequeItems = items.filter((c) => c.status !== "Cash Paid");
      const cashItems   = items.filter((c) => c.status === "Cash Paid");
      return {
        chequeCount: chequeItems.length,
        chequeAmt:   chequeItems.reduce((s, c) => s + (c.totalWithVat || c.amount), 0),
        cashCount:   cashItems.length,
        cashAmt:     cashItems.reduce((s, c) => s + (c.totalWithVat || c.amount), 0),
        vat:         items.reduce((s, c) => s + (c.vatAmount || 0), 0),
        total:       items.reduce((s, c) => s + (c.totalWithVat || c.amount), 0),
        n:           items.length,
      };
    };

    const summaryLine = (s) => {
      const parts = [`Cheques: <strong>${s.chequeCount}</strong> (${fmt(s.chequeAmt)})`];
      if (s.cashCount > 0) parts.push(`Cash: <strong>${s.cashCount}</strong> (${fmt(s.cashAmt)})`);
      parts.push(`VAT: <strong>${fmt(s.vat)}</strong>`);
      parts.push(`Grand Total: <strong>${fmt(s.total)}</strong>`);
      return parts.join(" &nbsp;&#124;&nbsp; ");
    };

    if (format === "csv") {
      const csvHdr   = ["Due Date", "Bank Representative", "Bank Account", ...headers];
      const csvRows  = sorted.map((c) => [c.due, bankRepMap[c.bank] || "", c.bank, ...toRow(c)]);
      const csvMeta  = [
        `"Crown Real Estate Sharjah"`,
        `"Cheques — Bank Run Summary"`,
        `"${rangeLabel}"`,
        `"Generated: ${new Date().toLocaleDateString("en-AE", { day: "2-digit", month: "long", year: "numeric" })}"`,
        "",
      ].join("\n");
      const csv      = csvMeta + [csvHdr, ...csvRows].map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: `${fname}.csv` });
      a.click(); URL.revokeObjectURL(a.href);
      return;
    }

    // ── Word / HTML ───────────────────────────────────────────────────────────
    const thRow = headers.map((h) => `<th>${h}</th>`).join("");
    let bodyHtml = "";

    for (const [dateStr, bankMap] of Object.entries(dateMap)) {
      bodyHtml += `<h3 style="margin:16pt 0 4pt;font-size:12pt;border-bottom:2px solid #1e293b;padding-bottom:3pt;color:#1e293b">${fmtDate(dateStr)}</h3>`;
      for (const [bank, items] of Object.entries(bankMap)) {
        const s        = sumGrp(items);
        const bankRows = items.map((c) => `<tr>${toRow(c).map((v) => `<td>${v}</td>`).join("")}</tr>`).join("");
        bodyHtml += `<p style="margin:8pt 0 2pt;font-size:11pt;font-weight:bold">&#127974; ${bankLabel(bank)}</p>`;
        bodyHtml += `<p style="margin:0 0 4pt;font-size:9.5pt;color:#334155;background:#f8fafc;padding:4px 10px;border-left:3px solid #3b82f6">${summaryLine(s)}</p>`;
        bodyHtml += `<table style="margin-bottom:10pt"><thead><tr>${thRow}</tr></thead><tbody>${bankRows}</tbody></table>`;
      }
    }

    const overall = sumGrp(visibleItems);
    const html = [
      `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">`,
      `<head><meta charset="utf-8"><style>`,
      `body{font-family:Arial,sans-serif;font-size:11pt}`,
      `h2{font-size:14pt;margin:0 0 6pt}h3{font-size:12pt}`,
      `p{margin:2pt 0;font-size:10pt}`,
      `table{border-collapse:collapse;width:100%}`,
      `th,td{border:1px solid #ccc;padding:4px 8px;text-align:left;font-size:9pt}`,
      `th{background:#f2f2f2;font-weight:bold}`,
      `.sum{margin-top:14pt;padding:8pt 10pt;background:#f1f5f9;border:1px solid #cbd5e1;font-size:10pt}`,
      `</style></head><body>`,
      `<p style="font-size:9pt;color:#64748b;margin:0 0 2pt;text-transform:uppercase;letter-spacing:.05em">Crown Real Estate Sharjah</p>`,
      `<h2>Cheques &#8212; Bank Run Summary</h2>`,
      `<p style="font-size:11pt;font-weight:bold;margin-bottom:2pt">${rangeLabel}</p>`,
      `<p style="font-size:9pt;color:#64748b;margin-bottom:10pt">Generated: ${new Date().toLocaleDateString("en-AE", { day: "2-digit", month: "long", year: "numeric" })}</p>`,
      bodyHtml,
      `<div class="sum">`,
      `<p><strong>Overall Summary</strong></p>`,
      `<p>${summaryLine(overall)}</p>`,
      `</div></body></html>`,
    ].join("");

    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["\ufeff", html], { type: "application/msword" })), download: `${fname}.doc` });
    a.click(); URL.revokeObjectURL(a.href);
  };

  const emptyMsg = view === "Day"   ? `on ${rangeLabel}`
                 : view === "Week"  ? `this week (${rangeLabel})`
                 : view === "Month" ? `in ${rangeLabel}`
                 : "for this filter";

  return (
    <>
      {bulkResult && (
        <div className={`al al-${bulkResult.failed.length > 0 ? "r" : "b"}`} style={{ marginBottom: 8 }}>
          {bulkResult.succeeded} cheque{bulkResult.succeeded !== 1 ? "s" : ""} deposited.
          {bulkResult.failed.length > 0 && ` Failed: ${bulkResult.failed.join(", ")}.`}
          <button className="btn" style={{ marginLeft: 10, fontSize: 11 }} onClick={() => setBulkResult(null)}>✕</button>
        </div>
      )}
      <div className="card">
        {/* Header */}
        <div className="card-h">
          <span className="card-t">
            {title || "Cheques"}
            {filtered.length > 0 && (
              <span style={{ fontSize: 11, color: "var(--tx3)", fontWeight: 400, marginLeft: 6 }}>
                ({filtered.length})
              </span>
            )}
          </span>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {isDepositsQueue && bulkSelected.size > 0 && (
              <button
                className="btn btn-p"
                style={{ fontSize: 11 }}
                onClick={handleBulkDeposit}
              >
                ↓ Mark Deposited ({bulkSelected.size})
              </button>
            )}
            {showViewToggle && (
              <>
                <button className="btn" style={{ fontSize: 11 }} onClick={() => exportCheques("csv")}>↓ CSV</button>
                <button className="btn" style={{ fontSize: 11 }} onClick={() => exportCheques("word")}>↓ Word</button>
              </>
            )}
            <button
              className={`btn${hasFilters ? " btn-p" : ""}`}
              style={{ fontSize: 11 }}
              onClick={() => setShowFilters((v) => !v)}
            >
              {hasFilters ? "● " : ""}Filters {showFilters ? "▲" : "▼"}
            </button>
            <button
              className={`btn${groupByBank ? " btn-p" : ""}`}
              style={{ fontSize: 11 }}
              onClick={() => setGroupByBank((v) => !v)}
            >
              By Bank
            </button>
            {showViewToggle && <VTog opts={["Day","Week","Month","All"]} val={view} set={setView} />}
          </div>
        </div>

        {/* Range navigation bar */}
        {showViewToggle && view !== "All" && (
          <div style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "7px 14px", borderBottom: "1px solid var(--bd)",
            background: "var(--sf2)",
          }}>
            {viewDate !== TODAY
              ? <button className="btn" style={{ fontSize: 11 }} onClick={() => setViewDate(TODAY)}>↩ Today</button>
              : <div style={{ width: 64 }} />
            }
            <button className="btn" style={{ padding: "2px 10px", fontWeight: 700 }} onClick={() => navigate(-1)}>‹</button>
            <div style={{ flex: 1, textAlign: "center", fontWeight: 700, fontSize: 13, color: "var(--tx)" }}>
              {rangeLabel}
            </div>
            <button className="btn" style={{ padding: "2px 10px", fontWeight: 700 }} onClick={() => navigate(1)}>›</button>
            <div style={{ width: 64 }} />
          </div>
        )}

        {/* Bank visibility filter */}
        {groupByBank && allBanks.length > 0 && (
          <div style={{
            display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap",
            padding: "6px 14px", borderBottom: "1px solid var(--bd)", background: "var(--sf2)",
          }}>
            <span style={{ fontSize: 11, color: "var(--tx3)", fontWeight: 700, whiteSpace: "nowrap" }}>Show banks:</span>
            {allBanks.map((bank) => (
              <button
                key={bank}
                className={`btn${hiddenBanks.has(bank) ? "" : " btn-p"}`}
                style={{ fontSize: 11 }}
                onClick={() => toggleBank(bank)}
              >
                {bank}
              </button>
            ))}
          </div>
        )}

        {/* Filter bar */}
        {showFilters && (
          <div style={{
            padding: "8px 14px", borderBottom: "1px solid var(--bd)",
            background: "var(--sf2)", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center",
          }}>
            <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, cursor: "pointer", whiteSpace: "nowrap" }}>
              <input type="checkbox" checked={hideOverdue} onChange={(e) => setHideOverdue(e.target.checked)} />
              Hide overdue
            </label>
            <select
              className="form-in"
              style={{ fontSize: 11, padding: "3px 6px", height: 28, minWidth: 140 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {ALL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <input
                className="form-in" type="date"
                style={{ fontSize: 11, padding: "3px 6px", height: 28 }}
                value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
              />
              <span style={{ fontSize: 11, color: "var(--tx3)" }}>→</span>
              <input
                className="form-in" type="date"
                style={{ fontSize: 11, padding: "3px 6px", height: 28 }}
                value={dateTo} onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
            {hasFilters && (
              <button
                className="btn"
                style={{ fontSize: 11 }}
                onClick={() => { setHideOverdue(true); setStatusFilter(""); setDateFrom(""); setDateTo(""); }}
              >
                Clear
              </button>
            )}
          </div>
        )}

        {/* Table */}
        <div className="tbl">
          <table>
            <thead>
              <tr>
                {isDepositsQueue && (
                  <th style={{ width: 32, textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={bulkSelected.size > 0 && bulkSelected.size === filtered.filter((c) => !c.isDeposit).length}
                      onChange={toggleBulkAll}
                      title="Select all rent cheques"
                    />
                  </th>
                )}
                <SortTh label="Unit / Property" k="unit" sort={sort} setSort={setSort} />
                <SortTh label="Amount (incl. VAT)" k="amount" sort={sort} setSort={setSort} />
                <SortTh label="Due"      k="due"    sort={sort} setSort={setSort} />
                <th>Cheque No.</th>
                <th>Status</th>
              </tr>
            </thead>

            {filtered.length === 0 && (
              <tbody>
                <tr>
                  <td colSpan={isDepositsQueue ? 6 : 5}>
                    <EmptyState icon="🧾" message={`No cheques ${emptyMsg}`} />
                  </td>
                </tr>
              </tbody>
            )}

            {groups.map(({ bank, items }, gi) => (
              <tbody key={bank || `g${gi}`}>
                {bank && (
                  <tr style={{ background: "var(--sf2)" }}>
                    <td colSpan={isDepositsQueue ? 6 : 5} style={{ padding: "6px 10px", fontWeight: 700, fontSize: 12, color: "var(--ac)" }}>
                      🏦 {bank} · {items.length} cheque{items.length !== 1 ? "s" : ""} · {fmt(items.reduce((s, c) => s + c.amount, 0))}
                    </td>
                  </tr>
                )}

                {(() => {
                  const { subsByParent, rootItems } = buildChequeHierarchy(items);

                  return rootItems.flatMap((c) => {
                    const subs = subsByParent[c.id] || [];
                    return [
                      <ChequeRow
                        key={c.id}
                        cheque={c}
                        isDepositsQueue={isDepositsQueue}
                        bulkSelected={bulkSelected}
                        onToggleBulk={toggleBulk}
                        onSelect={setSelected}
                        paymentIndexMap={paymentIndexMap}
                        filedKeys={filedKeys}
                      />,
                      ...subs.map((sub) => (
                        <SubChequeRow
                          key={sub.id}
                          cheque={sub}
                          isDepositsQueue={isDepositsQueue}
                          filedKeys={filedKeys}
                        />
                      )),
                    ];
                  });
                })()}
              </tbody>
            ))}
          </table>
        </div>
      </div>

      {selected && (
        <ChequeDrawer
          cheque={selected}
          role={role}
          paymentInfo={paymentIndexMap[selected.id]}
          onClose={() => setSelected(null)}
          onUpdate={updateAndSync}
        />
      )}
    </>
  );
}
