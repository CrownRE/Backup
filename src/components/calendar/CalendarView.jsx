import { useState, useMemo } from "react";
import { useApp }     from "../../context/AppContext";
import { VTog }       from "../ui/Badge";
import { TENANTS }    from "../../data/tenants";
import { COURTS }     from "../../data/tasks";
import {
  TODAY, MONTHS, DAYS, dStr,
  WEEK_START, MONTH_START, MONTH_END,
} from "../../utils/dates";

function buildEvents(cheques, transfers, role) {
  const evs = [];

  cheques.forEach((c) => {
    if (["Cleared", "Cash Paid"].includes(c.status) && c.due < "2025-03-01") return;
    const color  = c.isDeposit   ? "#059669"
                 : c.isVatCheque ? "#D97706"
                 : "#8B5CF6";
    const prefix = c.isDeposit   ? "Deposit: "
                 : c.isVatCheque ? "VAT: "
                 : "";
    evs.push({ date: c.due, label: `${prefix}${c.no} — ${c.tenant}`, type: "cheque", color, sub: c.status });
  });

  TENANTS.forEach((t) => {
    if (t.daysLeft <= 90) {
      evs.push({ date: t.leaseEnd, label: `Lease: ${t.name}`, type: "renewal", color: "#D97706", sub: `${t.daysLeft}d left` });
    }
  });

  transfers.forEach((t) => {
    evs.push({ date: t.due, label: `Transfer → ${t.to}`, type: "transfer", color: "#EC4899", sub: `AED ${t.amount.toLocaleString()}` });
  });

  if (["manager", "admin"].includes(role)) {
    COURTS.forEach((c) => {
      evs.push({ date: c.canFile, label: `RDSC: ${c.tenant}`, type: "court", color: "#EF4444", sub: c.type });
    });
  }

  return evs;
}

const _now = new Date();

export function CalendarView() {
  const { cheques, transfers, role } = useApp();

  const [view,     setView]     = useState("Month");
  const [year,     setYear]     = useState(_now.getFullYear());
  const [month,    setMonth]    = useState(_now.getMonth());
  const [dayDate,  setDayDate]  = useState(TODAY);
  const [weekDate, setWeekDate] = useState(WEEK_START);

  const [expStart,  setExpStart]  = useState(MONTH_START);
  const [expEnd,    setExpEnd]    = useState(MONTH_END);
  const [expTypes,  setExpTypes]  = useState({ cheques: true, transfers: false, renewals: false });
  const [gotoDate,  setGotoDate]  = useState(TODAY);

  const events   = useMemo(() => buildEvents(cheques, transfers, role), [cheques, transfers, role]);
  const eventsOn = (ds) => events.filter((e) => e.date === ds);

  // ── Month navigation ─────────────────────────────────────────────────────────
  const prevM = () => { if (month === 0) { setMonth(11); setYear((y) => y - 1); } else setMonth((m) => m - 1); };
  const nextM = () => { if (month === 11) { setMonth(0); setYear((y) => y + 1); } else setMonth((m) => m + 1); };

  // ── Week navigation ──────────────────────────────────────────────────────────
  const prevW = () => { const d = new Date(weekDate + "T00:00:00"); d.setDate(d.getDate() - 7); setWeekDate(dStr(d)); };
  const nextW = () => { const d = new Date(weekDate + "T00:00:00"); d.setDate(d.getDate() + 7); setWeekDate(dStr(d)); };

  // ── Day navigation ───────────────────────────────────────────────────────────
  const prevD = () => { const d = new Date(dayDate + "T00:00:00"); d.setDate(d.getDate() - 1); setDayDate(dStr(d)); };
  const nextD = () => { const d = new Date(dayDate + "T00:00:00"); d.setDate(d.getDate() + 1); setDayDate(dStr(d)); };

  const navPrev = view === "Day" ? prevD : view === "Week" ? prevW : prevM;
  const navNext = view === "Day" ? nextD : view === "Week" ? nextW : nextM;

  const navLabel = useMemo(() => {
    if (view === "Day") {
      const d = new Date(dayDate + "T00:00:00");
      return d.toLocaleDateString("en-AE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    }
    if (view === "Week") {
      const s = new Date(weekDate + "T00:00:00");
      const e = new Date(weekDate + "T00:00:00"); e.setDate(e.getDate() + 6);
      if (s.getMonth() === e.getMonth())
        return `${s.getDate()} – ${e.getDate()} ${MONTHS[e.getMonth()]} ${e.getFullYear()}`;
      return `${s.getDate()} ${MONTHS[s.getMonth()]} – ${e.getDate()} ${MONTHS[e.getMonth()]} ${e.getFullYear()}`;
    }
    return `${MONTHS[month]} ${year}`;
  }, [view, dayDate, weekDate, month, year]);

  // ── Go to specific date ──────────────────────────────────────────────────────
  const handleGoto = (d) => {
    setGotoDate(d);
    if (!d) return;
    const dt = new Date(d + "T00:00:00");
    if (view === "Day") {
      setDayDate(d);
    } else if (view === "Week") {
      const dow = (dt.getDay() + 6) % 7;
      const mon = new Date(dt); mon.setDate(dt.getDate() - dow);
      setWeekDate(dStr(mon));
    } else {
      setYear(dt.getFullYear());
      setMonth(dt.getMonth());
    }
  };

  // ── Month grid ───────────────────────────────────────────────────────────────
  const firstDay = new Date(year, month, 1);
  const startDow = (firstDay.getDay() + 6) % 7;
  const daysInM  = new Date(year, month + 1, 0).getDate();
  const cells    = [];
  for (let i = 0; i < startDow; i++) cells.push({ date: new Date(year, month, 1 - startDow + i), cur: false });
  for (let d = 1; d <= daysInM; d++) cells.push({ date: new Date(year, month, d), cur: true });
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1].date;
    cells.push({ date: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1), cur: false });
  }

  // ── Week dates (dynamic, based on weekDate) ───────────────────────────────────
  const weekDates = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekDate + "T00:00:00");
      d.setDate(d.getDate() + i);
      return dStr(d);
    }),
  [weekDate]);

  // ── Click on day → switch to day view ────────────────────────────────────────
  const openDayView = (ds) => {
    setDayDate(ds);
    setGotoDate(ds);
    setView("Day");
  };

  // ── Export ───────────────────────────────────────────────────────────────────
  const toggleExpType = (key) => setExpTypes((prev) => ({ ...prev, [key]: !prev[key] }));

  const exportCSV = () => {
    const filtered = events.filter((e) => {
      if (e.date < expStart || e.date > expEnd) return false;
      if (e.type === "court"    && !["admin", "manager"].includes(role)) return false;
      if (e.type === "cheque"   && !expTypes.cheques)   return false;
      if (e.type === "transfer" && !expTypes.transfers) return false;
      if (e.type === "renewal"  && !expTypes.renewals)  return false;
      return true;
    });
    const rows = [["Date","Type","Event","Detail"]].concat(
      filtered.map((e) => [e.date, e.type, `"${e.label}"`, e.sub])
    );
    const csv = rows.map((r) => r.join(",")).join("\n");
    const a   = Object.assign(document.createElement("a"), {
      href:     URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
      download: `alwan_calendar_${expStart}_${expEnd}.csv`,
    });
    a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Toolbar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
        {/* Nav: ‹ label › */}
        <div className="cal-nav">
          <button className="cal-nav-btn" onClick={navPrev}>‹</button>
          <span className="cal-month">{navLabel}</span>
          <button className="cal-nav-btn" onClick={navNext}>›</button>
        </div>

        {/* Go to specific date */}
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 11, color: "var(--tx3)", fontWeight: 600 }}>Go to:</span>
          <input
            type="date"
            className="form-in"
            style={{ width: 140, padding: "4px 8px", fontSize: 11 }}
            value={gotoDate}
            onChange={(e) => handleGoto(e.target.value)}
          />
        </div>

        <VTog opts={["Day","Week","Month"]} val={view} set={setView} />
      </div>

      {/* Export row */}
      <div className="exp-row" style={{ flexWrap: "wrap", gap: 10 }}>
        <span style={{ fontSize: 11, color: "var(--tx3)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em" }}>Export:</span>
        <input type="date" className="form-in" style={{ width: 130, padding: "5px 8px", fontSize: 11 }} value={expStart} onChange={(e) => setExpStart(e.target.value)} />
        <span style={{ fontSize: 11, color: "var(--tx3)" }}>→</span>
        <input type="date" className="form-in" style={{ width: 130, padding: "5px 8px", fontSize: 11 }} value={expEnd}   onChange={(e) => setExpEnd(e.target.value)} />
        {[["cheques","Cheques"],["transfers","Transfers"],["renewals","Renewals"]].map(([k, lbl]) => (
          <label key={k} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, cursor: "pointer", whiteSpace: "nowrap" }}>
            <input type="checkbox" checked={expTypes[k]} onChange={() => toggleExpType(k)} />
            {lbl}
          </label>
        ))}
        <button className="btn btn-p" style={{ fontSize: 11, padding: "5px 12px" }} onClick={exportCSV}>📥 Export CSV</button>
      </div>

      {/* MONTH */}
      {view === "Month" && (
        <div className="cal-grid">
          {DAYS.map((d) => <div key={d} className="cal-dh">{d}</div>)}
          {cells.map((cell, i) => {
            const ds  = dStr(cell.date);
            const evs = eventsOn(ds);
            return (
              <div
                key={i}
                className={`cal-dc ${!cell.cur ? "other-m" : ""} ${ds === TODAY ? "today" : ""}`}
                onClick={() => cell.cur && openDayView(ds)}
                style={{ cursor: cell.cur ? "pointer" : "default" }}
              >
                <div className="cal-dn">{cell.date.getDate()}</div>
                {evs.slice(0, 3).map((e, j) => (
                  <span key={j} className="cal-dot" style={{ background: e.color + "22", color: e.color }}>● {e.label}</span>
                ))}
                {evs.length > 3 && <span style={{ fontSize: 9, color: "var(--tx3)" }}>+{evs.length - 3} more</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* WEEK */}
      {view === "Week" && (
        <div className="wk-grid">
          {weekDates.map((ds, i) => {
            const evs = eventsOn(ds);
            const d   = new Date(ds + "T00:00:00");
            return (
              <div key={ds} className="wk-col">
                <div
                  className={`wk-hd ${ds === TODAY ? "today" : ""}`}
                  onClick={() => openDayView(ds)}
                  style={{ cursor: "pointer" }}
                >
                  <div className="wk-date">{d.getDate()}</div>
                  <div className="wk-day">{DAYS[i]}</div>
                </div>
                <div style={{ padding: 4 }}>
                  {evs.length === 0 && <div style={{ fontSize: 10, color: "var(--tx3)", padding: "6px 4px" }}>—</div>}
                  {evs.map((e, j) => (
                    <div key={j} className="wk-ev" style={{ background: e.color + "20", color: e.color }}>{e.label}</div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DAY */}
      {view === "Day" && (
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--tx)", marginBottom: 12 }}>{navLabel}</div>
          {eventsOn(dayDate).length === 0 && <div style={{ color: "var(--tx3)", fontSize: 13 }}>No events on this day.</div>}
          {eventsOn(dayDate).map((e, i) => (
            <div key={i} className="day-ev">
              <div className="day-ev-dot" style={{ background: e.color }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--tx)" }}>{e.label}</div>
                <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>{e.sub}</div>
                <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 8, background: e.color + "20", color: e.color, display: "inline-block", marginTop: 4 }}>{e.type}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
