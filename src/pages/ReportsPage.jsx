import { useState, useMemo }  from "react";
import { useApp }             from "../context/AppContext";
import { StatCard, VTog }     from "../components/ui/Badge";
import { fmt }                from "../utils/format";
import { TODAY }              from "../utils/dates";
import { filterPropertiesForOwner, getOwnerStake } from "../utils/businessRules";
import { ROLES }              from "../constants/roles";

export function ReportsPage() {
  const { cheques, properties, units, contracts, tenants, role, ownerName } = useApp();

  // ── Owner filter — for "owner" role, pre-select the Topbar-chosen identity ─
  const currentRoleData = ROLES.find((r) => r.id === role);
  const myOwnerName     = role === "owner"
    ? (ownerName || currentRoleData?.user || "")
    : "";

  const [selectedOwner,  setSelectedOwner]  = useState(myOwnerName);
  const [viewMode,       setViewMode]       = useState("summary"); // "summary" | "property" | "rentroll" | "aging" | "forecast"
  const [selectedPropId, setSelectedPropId] = useState("");
  const [periodYear,     setPeriodYear]     = useState("");
  const [periodQ,        setPeriodQ]        = useState("");

  // ── Forecast Chart Settings ───────────────────────────────────────────────
  const [forecastChartType, setForecastChartType] = useState("bar"); // "bar" | "line"
  const [forecastFilterMode, setForecastFilterMode] = useState("all"); // "all" | "owner" | "property" | "bank"
  const [forecastFilterValue, setForecastFilterValue] = useState(""); // Selected owner/property/bank name

  // ── Available years ───────────────────────────────────────────────────────
  const availableYears = useMemo(() => {
    const years = new Set();
    cheques.forEach((c) => { if (c.due) years.add(c.due.slice(0, 4)); });
    return Array.from(years).sort().reverse();
  }, [cheques]);

  // ── Period filter ─────────────────────────────────────────────────────────
  const inPeriod = (dueDateStr) => {
    if (!dueDateStr) return true;
    if (periodYear && !dueDateStr.startsWith(periodYear)) return false;
    if (periodYear && periodQ) {
      const month = parseInt(dueDateStr.slice(5, 7));
      const qMap  = { Q1: [1,2,3], Q2: [4,5,6], Q3: [7,8,9], Q4: [10,11,12] };
      return qMap[periodQ].includes(month);
    }
    return true;
  };

  const periodLabel    = periodYear
    ? (periodQ ? `${periodQ} ${periodYear}` : `FY ${periodYear}`)
    : "All Time";
  // Fraction of annual rent that falls within the selected period
  const periodFraction = periodQ ? 0.25 : 1;

  // ── Owner names ───────────────────────────────────────────────────────────
  const ownerNames = useMemo(() => {
    const names = new Set();
    properties.forEach((p) => p.owners.forEach((o) => names.add(o.name)));
    return Array.from(names).sort();
  }, [properties]);

  // ── Filtered properties ───────────────────────────────────────────────────
  const filteredProps = useMemo(
    () => selectedOwner ? filterPropertiesForOwner(properties, selectedOwner) : properties,
    [properties, selectedOwner]
  );
  const filteredPropNames = filteredProps.map((p) => p.name);

  const getStake = (propName) => {
    if (!selectedOwner) return 1;
    const prop = properties.find((p) => p.name === propName);
    return prop ? getOwnerStake(prop, selectedOwner) / 100 : 0;
  };

  // Period-filtered cheques for relevant properties
  const relevantCheques = cheques.filter(
    (c) => filteredPropNames.includes(c.prop) && inPeriod(c.due)
  );

  // ── Summary totals (staked for owner view) ────────────────────────────────
  const totalCollected = relevantCheques
    .filter((c) => c.status === "Cleared")
    .reduce((s, c) => s + c.amount * getStake(c.prop), 0);

  const totalPending = relevantCheques
    .filter((c) => ["Deposited", "Pending Verification", "Verified"].includes(c.status))
    .reduce((s, c) => s + c.amount * getStake(c.prop), 0);

  const returnedCheques = relevantCheques.filter((c) => c.status === "Returned");
  const totalReturned   = returnedCheques.reduce((s, c) => s + c.amount * getStake(c.prop), 0);

  const periodForecast = filteredProps.reduce((sum, p) => {
    const stake    = selectedOwner ? getOwnerStake(p, selectedOwner) / 100 : 1;
    const propRent = units
      .filter((u) => u.propId === p.id && u.status === "Occupied")
      .reduce((s, u) => s + (u.actualRent || u.expectedRent || 0), 0);
    return sum + propRent * stake * periodFraction;
  }, 0);

  // ── Monthly chart ─────────────────────────────────────────────────────────
  const chartMonths = useMemo(() => {
    if (periodYear) {
      const qMonths = periodQ
        ? { Q1: [0,1,2], Q2: [3,4,5], Q3: [6,7,8], Q4: [9,10,11] }[periodQ]
        : [0,1,2,3,4,5,6,7,8,9,10,11];
      return qMonths.map((m) => {
        const d     = new Date(parseInt(periodYear), m, 1);
        const key   = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const label = d.toLocaleDateString("en-AE", { month: "short", year: periodQ ? undefined : "2-digit" });
        return { key, label };
      });
    }
    const now = new Date(TODAY);
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d     = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key   = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-AE", { month: "short", year: "2-digit" });
      months.push({ key, label });
    }
    return months;
  }, [periodYear, periodQ]);

  const monthlyData = useMemo(() => {
    return chartMonths.map(({ key, label }) => {
      const amount = relevantCheques
        .filter((c) => c.status === "Cleared" && c.due.startsWith(key))
        .reduce((s, c) => {
          if (!selectedOwner) return s + c.amount;
          const prop  = properties.find((p) => p.name === c.prop);
          const stake = prop ? getOwnerStake(prop, selectedOwner) / 100 : 0;
          return s + c.amount * stake;
        }, 0);
      return { key, label, amount };
    });
  }, [relevantCheques, chartMonths, selectedOwner, properties]);

  const maxMonthAmount = Math.max(...monthlyData.map((m) => m.amount), 1);

  // ── Forecast Chart Data (Due vs Collected vs Cleared) ─────────────────────
  const forecastMonths = useMemo(() => {
    // If period filter is set, show that period, otherwise show next 12 months
    if (periodYear) {
      const months = [];
      const monthIndices = periodQ
        ? { Q1: [0,1,2], Q2: [3,4,5], Q3: [6,7,8], Q4: [9,10,11] }[periodQ]
        : [0,1,2,3,4,5,6,7,8,9,10,11];
      
      monthIndices.forEach((m) => {
        const d = new Date(parseInt(periodYear), m, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const label = d.toLocaleDateString("en-AE", { month: "short", year: "2-digit" });
        months.push({ key, label, year: d.getFullYear(), month: d.getMonth() + 1 });
      });
      return months;
    }
    
    // Default: Generate next 12 months including current month
    const months = [];
    const now = new Date(TODAY);
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-AE", { month: "short", year: "2-digit" });
      months.push({ key, label, year: d.getFullYear(), month: d.getMonth() + 1 });
    }
    return months;
  }, [periodYear, periodQ]);

  const forecastData = useMemo(() => {
    return forecastMonths.map(({ key, label }) => {
      // Filter cheques based on forecast filter mode
      let filteredCheques = cheques.filter((c) => !c.isDeposit && !c.isVatCheque);

      if (forecastFilterMode === "owner" && forecastFilterValue) {
        // Filter by owner - only cheques from properties where this owner has stake
        const ownerProps = properties.filter((p) => 
          p.owners.some((o) => o.name === forecastFilterValue)
        ).map((p) => p.name);
        filteredCheques = filteredCheques.filter((c) => ownerProps.includes(c.prop));
      } else if (forecastFilterMode === "property" && forecastFilterValue) {
        // Filter by specific property
        filteredCheques = filteredCheques.filter((c) => c.prop === forecastFilterValue);
      } else if (forecastFilterMode === "bank" && forecastFilterValue) {
        // Filter by bank account
        filteredCheques = filteredCheques.filter((c) => c.bank === forecastFilterValue);
      } else if (selectedOwner) {
        // Default owner filter from main filter
        const ownerProps = properties.filter((p) => 
          p.owners.some((o) => o.name === selectedOwner)
        ).map((p) => p.name);
        filteredCheques = filteredCheques.filter((c) => ownerProps.includes(c.prop));
      }

      // Due: All cheques with due date in this month
      const dueCheques = filteredCheques.filter(
        (c) => c.due && c.due.startsWith(key)
      );
      const due = dueCheques.reduce((s, c) => s + c.amount, 0);

      // Cleared: Cheques with "Cleared" status
      const clearedCheques = filteredCheques.filter(
        (c) => c.due && c.due.startsWith(key) && c.status === "Cleared"
      );
      const cleared = clearedCheques.reduce((s, c) => s + c.amount, 0);

      // In Pipeline: Cheques in collection pipeline (NOT cleared)
      const pipelineCheques = filteredCheques.filter(
        (c) => c.due && c.due.startsWith(key) &&
               ["Deposited", "Pending Verification", "Verified", "Collected"].includes(c.status)
      );
      const inPipeline = pipelineCheques.reduce((s, c) => s + c.amount, 0);

      // Collected = Cleared + In Pipeline (total that's been collected/processed)
      const collected = cleared + inPipeline;

      return { key, label, due, collected, cleared, inPipeline };
    });
  }, [cheques, forecastMonths, forecastFilterMode, forecastFilterValue, selectedOwner, properties, periodYear, periodQ]);

  // ── Available filter options ──────────────────────────────────────────────
  const bankOptions = useMemo(() => {
    const banks = new Set();
    cheques.forEach((c) => { if (c.bank) banks.add(c.bank); });
    return Array.from(banks).sort();
  }, [cheques]);

  const propertyOptions = useMemo(() => {
    return properties.map((p) => p.name).sort();
  }, [properties]);

  const maxForecastAmount = Math.max(
    ...forecastData.map((m) => Math.max(m.due, m.collected, m.cleared)),
    1
  );

  // ── Per-property rows (100% figures + owner share) ────────────────────────
  const propertyRows = filteredProps.map((p) => {
    const propUnits     = units.filter((u) => u.propId === p.id);
    const occupied      = propUnits.filter((u) => u.status === "Occupied").length;
    const stake         = selectedOwner ? getOwnerStake(p, selectedOwner) / 100 : 1;
    const ownerStakePct = selectedOwner ? getOwnerStake(p, selectedOwner) : 100;
    // 100% (full) figures — rent scaled to the selected period
    const annualRentFull = propUnits
      .filter((u) => u.status === "Occupied")
      .reduce((s, u) => s + (u.actualRent || u.expectedRent || 0), 0);
    const periodRentFull = Math.round(annualRentFull * periodFraction);
    const propCheques    = cheques.filter((c) => c.prop === p.name && inPeriod(c.due));
    const collectedFull  = propCheques
      .filter((c) => c.status === "Cleared")
      .reduce((s, c) => s + c.amount, 0);
    const pendingFull    = propCheques
      .filter((c) => ["Deposited", "Pending Verification", "Verified"].includes(c.status))
      .reduce((s, c) => s + c.amount, 0);
    const shareIncome    = Math.round(collectedFull * stake);
    return { p, occupied, total: propUnits.length, periodRentFull, collectedFull, pendingFull, ownerStakePct, shareIncome, stake };
  });

  // ── Per-property detail ───────────────────────────────────────────────────
  const propForDetail = selectedPropId
    ? filteredProps.find((p) => p.id === selectedPropId)
    : filteredProps[0];

  const propDetailCheques = propForDetail
    ? cheques.filter((c) => c.prop === propForDetail.name && inPeriod(c.due))
    : [];

  // ── Status colour map ─────────────────────────────────────────────────────
  const STATUS_COLOR = {
    Cleared:                 "#15803D",
    Deposited:               "#D97706",
    "Pending Verification":  "#D97706",
    Verified:                "#D97706",
    Upcoming:                "#64748b",
    Returned:                "#DC2626",
    "Given Notice":          "#C2410C",
    "Cash Paid":             "#6d28d9",
    Collected:               "#1d4ed8",
    Amended:                 "#64748b",
  };

  // ── Export Report ─────────────────────────────────────────────────────────
  const exportReport = () => {
    const genDate   = new Date().toLocaleDateString("en-AE", { day: "2-digit", month: "long", year: "numeric" });
    const ownerLine = selectedOwner ? `Owner: ${selectedOwner}` : "All Owners";

    const allPeriodCheques = cheques.filter(
      (c) => filteredPropNames.includes(c.prop) && inPeriod(c.due)
    );

    const cleared  = [...allPeriodCheques].filter((c) => c.status === "Cleared").sort((a,b) => a.due < b.due ? -1 : 1);
    const inClear  = [...allPeriodCheques].filter((c) => ["Deposited","Pending Verification","Verified"].includes(c.status)).sort((a,b) => a.due < b.due ? -1 : 1);
    const upcoming = [...allPeriodCheques].filter((c) => ["Upcoming","Given Notice","Collected"].includes(c.status)).sort((a,b) => a.due < b.due ? -1 : 1);
    const returned = [...allPeriodCheques].filter((c) => c.status === "Returned").sort((a,b) => a.due < b.due ? -1 : 1);

    const thS = `border:1px solid #ccc;padding:5px 8px;background:#f2f2f2;font-size:9pt;font-weight:bold;text-align:left`;
    const tdS = `border:1px solid #ccc;padding:4px 8px;font-size:9pt`;

    const mkTbl = (headers, rows) => {
      const thead = `<tr>${headers.map((h) => `<th style="${thS}">${h}</th>`).join("")}</tr>`;
      const tbody = rows.map((r) => `<tr>${r.map((v) => `<td style="${tdS}">${v ?? ""}</td>`).join("")}</tr>`).join("");
      return `<table style="border-collapse:collapse;width:100%;margin-bottom:14pt"><thead>${thead}</thead><tbody>${tbody}</tbody></table>`;
    };

    const secHdr = (title, color = "#1e293b") =>
      `<h3 style="margin:14pt 0 4pt;font-size:12pt;color:${color};border-bottom:2px solid ${color};padding-bottom:3pt">${title}</h3>`;

    const sumAmt   = (arr) => arr.reduce((s, c) => s + c.amount, 0);
    const sumBadge = (arr, color) =>
      arr.length > 0
        ? `<span style="font-size:9pt;color:${color};font-weight:600">${arr.length} cheque${arr.length !== 1 ? "s" : ""} &nbsp;·&nbsp; ${fmt(sumAmt(arr))}</span>`
        : `<span style="font-size:9pt;color:#94a3b8">None</span>`;

    // Cheque table — no tenant column
    const chqHdrs = ["Unit", "Property", "Cheque No.", "Due Date", "Amount (100%)", "Share Amount", "Status"];
    const chqRow  = (c) => {
      const stake = getStake(c.prop);
      return [c.unit, c.prop, c.no, c.due, fmt(c.totalWithVat || c.amount), stake < 1 ? fmt(Math.round(c.amount * stake)) : "—", c.status];
    };

    // Split all period cheques by type
    const isIncome  = (c) => !c.isDeposit && !c.isVatCheque;
    const isVat     = (c) => !!c.isVatCheque;
    const isDeposit = (c) => !!c.isDeposit;

    // Cleared split by type
    const clearedIncome  = cleared.filter(isIncome);
    const clearedVat     = cleared.filter(isVat);
    const clearedDeposit = cleared.filter(isDeposit);

    // ── Property summary table
    const propHdrs = ["Property", "Area", "Occupancy", "Period Rent (100%)", "Collected (100%)", "Pending (100%)", "Share %", "Share Income"];
    const propRows = propertyRows.map(({ p, occupied, total, periodRentFull, collectedFull, pendingFull, ownerStakePct, shareIncome }) =>
      [p.name, p.area, `${occupied}/${total}`, fmt(periodRentFull), fmt(collectedFull), fmt(pendingFull), `${ownerStakePct}%`, fmt(shareIncome)]
    );

    // ── Bank collections summary (cleared cheques grouped by bank account)
    const bankMap = {};
    cleared.forEach((c) => {
      if (!bankMap[c.bank]) bankMap[c.bank] = { income: 0, vat: 0, deposit: 0, props: new Set() };
      bankMap[c.bank].props.add(c.prop);
      if (isIncome(c))  bankMap[c.bank].income  += c.amount;
      if (isVat(c))     bankMap[c.bank].vat      += c.amount;
      if (isDeposit(c)) bankMap[c.bank].deposit  += c.amount;
    });
    // Get rep name from properties data (closure over filteredProps)
    const propBankMap = {};
    filteredProps.forEach((p) => { if (p.bank) propBankMap[p.bank] = p.bankRepresentative?.name || ""; });
    const bankHdrs = ["Bank Account", "Representative", "Properties", "Income", "VAT", "Deposits", "Total"];
    const bankRows = Object.entries(bankMap).map(([bank, v]) => [
      bank,
      propBankMap[bank] || "—",
      [...v.props].join(", "),
      fmt(v.income),
      v.vat     > 0 ? fmt(v.vat)     : "—",
      v.deposit > 0 ? fmt(v.deposit) : "—",
      fmt(v.income + v.vat + v.deposit),
    ]);

    let body = "";
    body += secHdr("Property Summary");
    body += mkTbl(propHdrs, propRows);

    // ── Bank Collections
    if (cleared.length > 0) {
      body += secHdr("Collections by Bank Account", "#1d4ed8");
      body += mkTbl(bankHdrs, bankRows);
    }

    // ── Income
    body += secHdr("Income — Cleared", "#15803D");
    body += `<p style="margin:0 0 6pt;font-size:9pt">${sumBadge(clearedIncome, "#15803D")}</p>`;
    if (clearedIncome.length)  body += mkTbl(chqHdrs, clearedIncome.map(chqRow));

    body += secHdr("Income — In Clearance", "#D97706");
    const inClearIncome = inClear.filter(isIncome);
    body += `<p style="margin:0 0 6pt;font-size:9pt">${sumBadge(inClearIncome, "#D97706")}</p>`;
    if (inClearIncome.length)  body += mkTbl(chqHdrs, inClearIncome.map(chqRow));

    body += secHdr("Income — Upcoming & Pending", "#334155");
    const upcomingIncome = upcoming.filter(isIncome);
    body += `<p style="margin:0 0 6pt;font-size:9pt">${sumBadge(upcomingIncome, "#334155")}</p>`;
    if (upcomingIncome.length) body += mkTbl(chqHdrs, upcomingIncome.map(chqRow));

    // ── VAT (only if any exist)
    const allVat = allPeriodCheques.filter(isVat);
    if (allVat.length > 0) {
      body += secHdr("VAT — Cleared", "#6d28d9");
      body += `<p style="margin:0 0 6pt;font-size:9pt">${sumBadge(clearedVat, "#6d28d9")}</p>`;
      if (clearedVat.length) body += mkTbl(chqHdrs, clearedVat.map(chqRow));

      const upcomingVat = allPeriodCheques.filter((c) => isVat(c) && ["Upcoming","Collected"].includes(c.status));
      if (upcomingVat.length) {
        body += secHdr("VAT — Upcoming", "#6d28d9");
        body += mkTbl(chqHdrs, upcomingVat.map(chqRow));
      }
    }

    // ── Security Deposits
    const depositHdrs = ["Unit", "Property", "Cheque No.", "Date", "Amount", "Status"];
    const depositRow  = (c) => [c.unit, c.prop, c.no, c.due, fmt(c.amount), c.status];

    const allDeposits = allPeriodCheques.filter(isDeposit);
    if (allDeposits.length > 0) {
      const heldDeposits = allDeposits.filter((c) => c.status === "Collected");
      body += secHdr("Security Deposits — Held", "#0f766e");
      body += `<p style="margin:0 0 6pt;font-size:9pt">${sumBadge(heldDeposits, "#0f766e")}</p>`;
      if (heldDeposits.length) body += mkTbl(depositHdrs, heldDeposits.map(depositRow));

      const otherDeposits = allDeposits.filter((c) => c.status !== "Collected");
      if (otherDeposits.length) {
        body += secHdr("Security Deposits — Other", "#0f766e");
        body += mkTbl(depositHdrs, otherDeposits.map(depositRow));
      }
    }

    // ── Returned
    if (returned.length) {
      body += secHdr("Returned Cheques", "#DC2626");
      body += `<p style="margin:0 0 6pt;font-size:9pt">${sumBadge(returned, "#DC2626")}</p>`;
      body += mkTbl(chqHdrs, returned.map(chqRow));
    }

    const html = [
      `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">`,
      `<head><meta charset="utf-8"><style>`,
      `body{font-family:Arial,sans-serif;font-size:11pt}`,
      `h2{font-size:14pt;margin:0 0 4pt}h3{font-size:12pt}p{margin:2pt 0;font-size:10pt}`,
      `</style></head><body>`,
      `<p style="font-size:9pt;color:#64748b;margin:0 0 2pt;text-transform:uppercase;letter-spacing:.05em">Crown Real Estate Sharjah</p>`,
      `<h2>Financial Report &mdash; ${periodLabel}</h2>`,
      `<p style="font-size:10pt;color:#334155;margin-bottom:2pt">${ownerLine}</p>`,
      `<p style="font-size:9pt;color:#64748b;margin-bottom:12pt">Generated: ${genDate}</p>`,
      `<div style="display:flex;gap:28pt;margin-bottom:14pt;flex-wrap:wrap">`,
      `<div><p style="font-size:8pt;color:#64748b;margin-bottom:2pt;text-transform:uppercase;letter-spacing:.05em">Total Collected</p><p style="font-size:14pt;font-weight:bold;color:#15803D;margin:0">${fmt(totalCollected)}</p></div>`,
      `<div><p style="font-size:8pt;color:#64748b;margin-bottom:2pt;text-transform:uppercase;letter-spacing:.05em">In Clearance</p><p style="font-size:14pt;font-weight:bold;color:#D97706;margin:0">${fmt(totalPending)}</p></div>`,
      `<div><p style="font-size:8pt;color:#64748b;margin-bottom:2pt;text-transform:uppercase;letter-spacing:.05em">Returned</p><p style="font-size:14pt;font-weight:bold;color:#DC2626;margin:0">${returnedCheques.length} &middot; ${fmt(totalReturned)}</p></div>`,
      `<div><p style="font-size:8pt;color:#64748b;margin-bottom:2pt;text-transform:uppercase;letter-spacing:.05em">Period Forecast</p><p style="font-size:14pt;font-weight:bold;color:#1d4ed8;margin:0">${fmt(periodForecast)}</p></div>`,
      `</div>`,
      body,
      `</body></html>`,
    ].join("");

    const fname = `report_${periodLabel.replace(/\s+/g, "_").toLowerCase()}`;
    const a = Object.assign(document.createElement("a"), {
      href:     URL.createObjectURL(new Blob(["\ufeff", html], { type: "application/msword" })),
      download: `${fname}.doc`,
    });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // ── Per-property detail renderer ──────────────────────────────────────────
  const renderPropertyDetail = () => {
    if (!propForDetail) {
      return (
        <div style={{ padding: 24, textAlign: "center", color: "var(--tx3)" }}>
          No properties available for this filter.
        </div>
      );
    }

    const stake         = selectedOwner ? getOwnerStake(propForDetail, selectedOwner) / 100 : 1;
    const ownerStakePct = selectedOwner ? getOwnerStake(propForDetail, selectedOwner) : 100;
    const propUnits     = units.filter((u) => u.propId === propForDetail.id);
    const occupied      = propUnits.filter((u) => u.status === "Occupied").length;
    const periodRentFull = Math.round(
      propUnits.filter((u) => u.status === "Occupied")
        .reduce((s, u) => s + (u.actualRent || u.expectedRent || 0), 0) * periodFraction
    );
    const collectedFull = propDetailCheques
      .filter((c) => c.status === "Cleared")
      .reduce((s, c) => s + c.amount, 0);
    const pendingFull   = propDetailCheques
      .filter((c) => ["Deposited","Pending Verification","Verified"].includes(c.status))
      .reduce((s, c) => s + c.amount, 0);
    const shareIncome   = Math.round(collectedFull * stake);

    const sortedCheques = [...propDetailCheques].sort((a,b) => a.due < b.due ? -1 : 1);

    return (
      <>
        {/* Property selector */}
        <div className="card" style={{ padding: "10px 14px", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em" }}>
              Property
            </span>
            <select
              className="form-in"
              style={{ maxWidth: 280 }}
              value={selectedPropId || propForDetail.id}
              onChange={(e) => setSelectedPropId(e.target.value)}
            >
              {filteredProps.map((p) => (
                <option key={p.id} value={p.id}>{p.name} · {p.area}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Stat cards */}
        <div className="sg" style={{ marginBottom: 14 }}>
          <StatCard icon="🏢" iconBg="#EEF2FF" label="Occupancy"
            value={`${occupied}/${propForDetail.units || propUnits.length}`}
            sub={propForDetail.area} />
          <StatCard icon="📋" iconBg="#F0FDF4" label="Period Rent (100%)"
            value={fmt(periodRentFull)} sub={periodLabel} />
          <StatCard icon="✅" iconBg="#ECFDF5" label="Collected (100%)"
            value={fmt(collectedFull)} sub="Cleared cheques" />
          <StatCard icon="💰" iconBg="#FFF7ED"
            label={`Share Income (${ownerStakePct}%)`}
            value={fmt(shareIncome)}
            sub={selectedOwner || "Full property"} />
        </div>

        {/* Cheques table */}
        <div className="card">
          <div className="card-h">
            <span className="card-t">{propForDetail.name} — Cheque Detail</span>
            <span style={{ fontSize: 10, color: "var(--tx3)" }}>{periodLabel}</span>
          </div>
          <div className="tbl">
            <table>
              <thead>
                <tr>
                  <th>Tenant / Unit</th>
                  <th>Cheque No.</th>
                  <th>Due Date</th>
                  <th>Amount (100%)</th>
                  {stake < 1 && <th style={{ color: "var(--ac)" }}>Share ({ownerStakePct}%)</th>}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {sortedCheques.length === 0 && (
                  <tr>
                    <td colSpan={stake < 1 ? 6 : 5}
                      style={{ textAlign: "center", color: "var(--tx3)", padding: "16px 0" }}>
                      No cheques for this period.
                    </td>
                  </tr>
                )}
                {sortedCheques.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="td-m">{c.unit}</div>
                      <div className="td-s">{c.tenant}</div>
                    </td>
                    <td>{c.no}</td>
                    <td style={{ fontSize: 11 }}>{c.due}</td>
                    <td className="td-a">
                      {fmt(c.totalWithVat || c.amount)}
                      {c.vatAmount > 0 && (
                        <div style={{ fontSize: 10, color: "#D97706", fontWeight: 400 }}>incl. {fmt(c.vatAmount)} VAT</div>
                      )}
                    </td>
                    {stake < 1 && (
                      <td className="td-a" style={{ color: "var(--ac)", fontWeight: 700 }}>
                        {fmt(Math.round(c.amount * stake))}
                      </td>
                    )}
                    <td>
                      <span style={{
                        fontSize: 10, fontWeight: 700,
                        color:      STATUS_COLOR[c.status] || "var(--tx)",
                        background: "var(--sf2)",
                        padding:    "2px 7px", borderRadius: 4,
                      }}>
                        {c.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  };

  // ── Rent Roll ─────────────────────────────────────────────────────────────
  const rentRollRows = useMemo(() => {
    return contracts
      .filter((c) => c.status === "Active")
      .map((c) => {
        const tenant    = tenants.find((t) => t.id === c.tenantId);
        const propObj   = filteredProps.find((p) => p.id === c.propId);
        if (!propObj && filteredProps.length > 0) return null; // filtered out by owner
        const chqList   = cheques.filter((ch) => ch.tenant === c.tenant && ch.unit === c.unit && !ch.isDeposit && !ch.isVatCheque);
        const collected = chqList.filter((ch) => ch.status === "Cleared").length;
        return { c, tenant, collected, total: chqList.length };
      })
      .filter(Boolean)
      .sort((a, b) => a.c.prop < b.c.prop ? -1 : a.c.prop > b.c.prop ? 1 : a.c.unit < b.c.unit ? -1 : 1);
  }, [contracts, tenants, cheques, filteredProps]);

  const exportRentRoll = () => {
    const genDate = new Date().toLocaleDateString("en-AE", { day: "2-digit", month: "long", year: "numeric" });
    const thS = `border:1px solid #ccc;padding:5px 8px;background:#f2f2f2;font-size:9pt;font-weight:bold;text-align:left`;
    const tdS = `border:1px solid #ccc;padding:4px 8px;font-size:9pt`;
    const hdrs = ["Unit", "Property", "Tenant", "Lease Start", "Lease End", "Annual Rent (AED)", "Cheques Collected"];
    const thead = `<tr>${hdrs.map((h) => `<th style="${thS}">${h}</th>`).join("")}</tr>`;
    const tbody = rentRollRows.map(({ c, tenant }) =>
      `<tr>${[c.unit, c.prop, tenant?.name || c.tenant, c.leaseStart, c.leaseEnd, c.rent.toLocaleString("en-AE"), `${cheques.filter((ch) => ch.tenant===c.tenant&&ch.unit===c.unit&&!ch.isDeposit&&ch.status==="Cleared").length} / ${cheques.filter((ch) => ch.tenant===c.tenant&&ch.unit===c.unit&&!ch.isDeposit).length}`].map((v) => `<td style="${tdS}">${v}</td>`).join("")}</tr>`
    ).join("");
    const html = [
      `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">`,
      `<head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;font-size:11pt}h2{font-size:14pt;margin:0 0 6pt}</style></head><body>`,
      `<p style="font-size:9pt;color:#64748b;margin:0 0 2pt;text-transform:uppercase">Crown Real Estate Sharjah</p>`,
      `<h2>Rent Roll</h2>`,
      `<p style="font-size:9pt;color:#64748b;margin-bottom:10pt">Generated: ${genDate} &nbsp;·&nbsp; ${rentRollRows.length} active leases</p>`,
      `<table style="border-collapse:collapse;width:100%"><thead>${thead}</thead><tbody>${tbody}</tbody></table>`,
      `</body></html>`,
    ].join("");
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(new Blob(["\ufeff", html], { type: "application/msword" })),
      download: `rent_roll_${TODAY}.doc`,
    });
    a.click(); URL.revokeObjectURL(a.href);
  };

  // ── Receivables Aging ──────────────────────────────────────────────────────
  const agingRows = useMemo(() => {
    const overdueRent = cheques.filter((c) =>
      !c.isDeposit && !c.isVatCheque &&
      filteredPropNames.includes(c.prop) &&
      ((c.status === "Upcoming" && c.due < TODAY) || c.status === "Returned")
    );
    const buckets = [
      { label: "0–30 days",  min: 0,  max: 30 },
      { label: "31–60 days", min: 31, max: 60 },
      { label: "61–90 days", min: 61, max: 90 },
      { label: "90+ days",   min: 91, max: Infinity },
    ];
    return buckets.map(({ label, min, max }) => {
      const rows = overdueRent.filter((c) => {
        const age = Math.ceil((new Date(TODAY + "T00:00:00") - new Date(c.due + "T00:00:00")) / 86400000);
        return age >= min && age <= max;
      });
      return { label, rows, total: rows.reduce((s, c) => s + c.amount, 0) };
    });
  }, [cheques, filteredPropNames]);

  const agingGrandTotal = agingRows.reduce((s, b) => s + b.total, 0);

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      <div className="ph">
        <div className="ph-t">Reports</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div className="ph-s">
            Financial overview · {selectedOwner ? `${selectedOwner}'s portfolio` : "All owners"} · {periodLabel}
          </div>
          <button className="btn btn-p" style={{ fontSize: 11 }} onClick={exportReport}>
            ⬇ Export Report
          </button>
        </div>
      </div>

      {/* ── Filter bar ──────────────────────────────────────────────────────── */}
      <div className="card" style={{ padding: "10px 14px", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>

          {/* View mode */}
          <VTog
            opts={[
              { v: "summary",  l: "Summary"      },
              { v: "property", l: "Per Property" },
              { v: "forecast", l: "Forecast"     },
              { v: "rentroll", l: "Rent Roll"    },
              { v: "aging",    l: "Aging"        },
            ]}
            val={viewMode}
            set={setViewMode}
          />

          <div style={{ width: 1, height: 20, background: "var(--bd)" }} />

          {/* Owner filter */}
          {role === "owner" ? (
            <span style={{ fontSize: 12, fontWeight: 700 }}>
              {myOwnerName}{" "}
              <span style={{ fontSize: 10, color: "var(--tx3)", fontWeight: 400 }}>(locked)</span>
            </span>
          ) : (
            <select
              className="form-in"
              style={{ maxWidth: 200 }}
              value={selectedOwner}
              onChange={(e) => setSelectedOwner(e.target.value)}
            >
              <option value="">All Owners</option>
              {ownerNames.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          )}

          <div style={{ width: 1, height: 20, background: "var(--bd)" }} />

          {/* Period: year */}
          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".05em" }}>
              Period
            </span>
            <button
              className={`btn${!periodYear ? " btn-p" : ""}`}
              style={{ fontSize: 11 }}
              onClick={() => { setPeriodYear(""); setPeriodQ(""); }}
            >All</button>
            {availableYears.map((y) => (
              <button
                key={y}
                className={`btn${periodYear === y ? " btn-p" : ""}`}
                style={{ fontSize: 11 }}
                onClick={() => { setPeriodYear(y); setPeriodQ(""); }}
              >{y}</button>
            ))}
          </div>

          {/* Period: quarter (only when year selected) */}
          {periodYear && (
            <div style={{ display: "flex", gap: 4 }}>
              {["Q1","Q2","Q3","Q4"].map((q) => (
                <button
                  key={q}
                  className={`btn${periodQ === q ? " btn-p" : ""}`}
                  style={{ fontSize: 11 }}
                  onClick={() => setPeriodQ(periodQ === q ? "" : q)}
                >{q}</button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Content ─────────────────────────────────────────────────────────── */}
      {viewMode === "rentroll" && (
        <div className="card">
          <div className="card-h">
            <span className="card-t">Rent Roll — Active Leases ({rentRollRows.length})</span>
            <button className="btn" style={{ fontSize: 11 }} onClick={exportRentRoll}>↓ Export</button>
          </div>
          <div className="tbl">
            <table>
              <thead>
                <tr>
                  <th>Unit</th>
                  <th>Property</th>
                  <th>Tenant</th>
                  <th>Lease Start</th>
                  <th>Lease End</th>
                  <th style={{ textAlign: "right" }}>Annual Rent</th>
                  <th>Cheques</th>
                </tr>
              </thead>
              <tbody>
                {rentRollRows.map(({ c, tenant, collected, total }) => (
                  <tr key={c.id}>
                    <td style={{ fontFamily: "monospace", fontSize: 12 }}>{c.unit}</td>
                    <td style={{ fontSize: 12 }}>{c.prop}</td>
                    <td>{tenant?.name || c.tenant}</td>
                    <td style={{ fontSize: 11 }}>{c.leaseStart}</td>
                    <td style={{ fontSize: 11 }}>{c.leaseEnd}</td>
                    <td className="td-a" style={{ fontWeight: 800 }}>{fmt(c.rent)}</td>
                    <td>
                      <span style={{ fontSize: 11, fontWeight: 700, color: collected === total && total > 0 ? "#15803D" : collected > 0 ? "#D97706" : "var(--tx3)" }}>
                        {collected}/{total}
                      </span>
                    </td>
                  </tr>
                ))}
                {rentRollRows.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", color: "var(--tx3)", padding: 20 }}>
                      No active leases for this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {viewMode === "aging" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div className="sect-hd" style={{ margin: 0 }}>Outstanding Receivables Aging</div>
            {agingGrandTotal > 0 && (
              <span style={{ fontWeight: 800, fontSize: 14, color: "#DC2626" }}>
                Total Overdue: {fmt(agingGrandTotal)}
              </span>
            )}
          </div>
          {agingRows.map(({ label, rows, total }) => (
            <div className="card" key={label} style={{ marginBottom: 12 }}>
              <div className="card-h">
                <span className="card-t">{label}</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: rows.length > 0 ? "#DC2626" : "var(--tx3)" }}>
                  {rows.length > 0 ? `${rows.length} · ${fmt(total)}` : "None"}
                </span>
              </div>
              {rows.length > 0 && (
                <div className="tbl">
                  <table>
                    <thead>
                      <tr>
                        <th>Tenant / Unit</th>
                        <th>Property</th>
                        <th>Due Date</th>
                        <th style={{ textAlign: "right" }}>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <div className="td-m">{c.unit}</div>
                            <div className="td-s">{c.tenant}</div>
                          </td>
                          <td style={{ fontSize: 12 }}>{c.prop}</td>
                          <td style={{ fontSize: 11, color: "#DC2626", fontWeight: 700 }}>{c.due}</td>
                          <td className="td-a" style={{ color: "#DC2626", fontWeight: 800 }}>
                            {fmt(c.totalWithVat || c.amount)}
                            {c.vatAmount > 0 && (
                              <div style={{ fontSize: 10, color: "#D97706", fontWeight: 400 }}>incl. {fmt(c.vatAmount)} VAT</div>
                            )}
                          </td>
                          <td>
                            <span style={{ fontSize: 10, fontWeight: 700, color: c.status === "Returned" ? "#7E22CE" : "#DC2626", background: c.status === "Returned" ? "#FDF4FF" : "#FEF2F2", padding: "2px 7px", borderRadius: 4 }}>
                              {c.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
          {agingGrandTotal === 0 && (
            <div style={{ textAlign: "center", color: "var(--tx3)", padding: 32, fontSize: 13 }}>
              No overdue receivables for the current filter.
            </div>
          )}
        </div>
      )}

      {viewMode === "forecast" && (
        <div style={{ display: "grid", gap: 14 }}>
          {/* Forecast Controls */}
          <div className="card" style={{ padding: "10px 14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              {/* Chart Type Toggle */}
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase" }}>
                  Chart Type
                </span>
                <div style={{ display: "flex", gap: 2 }}>
                  <button
                    className={`btn${forecastChartType === "bar" ? " btn-p" : ""}`}
                    style={{ fontSize: 11 }}
                    onClick={() => setForecastChartType("bar")}
                  >
                    Bar
                  </button>
                  <button
                    className={`btn${forecastChartType === "line" ? " btn-p" : ""}`}
                    style={{ fontSize: 11 }}
                    onClick={() => setForecastChartType("line")}
                  >
                    Line
                  </button>
                </div>
              </div>

              <div style={{ width: 1, height: 20, background: "var(--bd)" }} />

              {/* Filter Mode */}
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase" }}>
                  View By
                </span>
                <select
                  className="form-in"
                  style={{ maxWidth: 130, fontSize: 12 }}
                  value={forecastFilterMode}
                  onChange={(e) => { setForecastFilterMode(e.target.value); setForecastFilterValue(""); }}
                >
                  <option value="all">All Data</option>
                  <option value="owner">Owner</option>
                  <option value="property">Property</option>
                  <option value="bank">Bank Account</option>
                </select>
              </div>

              {/* Filter Value Dropdown */}
              {forecastFilterMode !== "all" && (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase" }}>
                    Select
                  </span>
                  <select
                    className="form-in"
                    style={{ maxWidth: 180, fontSize: 12 }}
                    value={forecastFilterValue}
                    onChange={(e) => setForecastFilterValue(e.target.value)}
                  >
                    <option value="">
                      {forecastFilterMode === "owner" ? "Select Owner..." :
                       forecastFilterMode === "property" ? "Select Property..." :
                       "Select Bank Account..."}
                    </option>
                    {forecastFilterMode === "owner" && ownerNames.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                    {forecastFilterMode === "property" && propertyOptions.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                    {forecastFilterMode === "bank" && bankOptions.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Clear Filter */}
              {(forecastFilterMode !== "all" || forecastFilterValue) && (
                <button
                  className="btn"
                  style={{ fontSize: 11 }}
                  onClick={() => { setForecastFilterMode("all"); setForecastFilterValue(""); }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Forecast Summary Stats */}
          <div className="sg">
            <StatCard icon="📅" iconBg="#E0E7FF" 
              label={periodYear ? `Total Due${periodQ ? "" : " (FY)"}` : "Total Due (12 mo)"} 
              value={fmt(forecastData.reduce((s, m) => s + m.due, 0))} 
              sub="Expected payments" />
            <StatCard icon="🏦" iconBg="#FEF3C7" label="In Pipeline" 
              value={fmt(forecastData.reduce((s, m) => s + m.inPipeline, 0))} 
              sub="Deposited/Pending (not cleared)" />
            <StatCard icon="✅" iconBg="#D1FAE5" label="Cleared" 
              value={fmt(forecastData.reduce((s, m) => s + m.cleared, 0))} 
              sub="Confirmed receipts" />
            <StatCard icon="📊" iconBg="#F3E8FF" label="Collection Rate" 
              value={`${Math.round((forecastData.reduce((s, m) => s + m.cleared, 0) / Math.max(forecastData.reduce((s, m) => s + m.due, 0), 1)) * 100)}%`} 
              sub="Cleared / Due" />
          </div>

          {/* Forecast Chart */}
          <div className="card">
            <div className="card-h">
              <span className="card-t">
                Payment Forecast — {periodYear 
                  ? (periodQ ? `${periodQ} ${periodYear}` : `FY ${periodYear}`)
                  : "Next 12 Months"}
                {forecastFilterValue && ` • ${forecastFilterValue}`}
              </span>
              <span style={{ fontSize: 10, color: "var(--tx3)" }}>
                {forecastChartType === "line" ? "Line Chart" : "Bar Chart"}
              </span>
            </div>
            <div style={{ padding: "14px 16px" }}>
              {forecastData.every((m) => m.due === 0) ? (
                <div style={{ textAlign: "center", color: "var(--tx3)", fontSize: 12, padding: "20px 0" }}>
                  No scheduled payments in the forecast period.
                </div>
              ) : (
                <div style={{ display: "grid", gap: 16 }}>
                  {/* Legend */}
                  <div style={{ display: "flex", gap: 20, flexWrap: "wrap", fontSize: 11, marginBottom: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, background: "#6366F1", borderRadius: 2 }} />
                      <span>Due (Expected)</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, background: "#10B981", borderRadius: 2 }} />
                      <span>Cleared (Confirmed)</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, background: "#F59E0B", borderRadius: 2 }} />
                      <span>In Pipeline (Pending)</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, background: "#9CA3AF", borderRadius: 2 }} />
                      <span>Remaining (Uncollected)</span>
                    </div>
                  </div>

                  {/* Chart */}
                  {forecastChartType === "line" ? (
                    /* LINE CHART */
                    <div style={{ display: "grid", gap: 20 }}>
                      {/* SVG Line Chart */}
                      <div style={{ position: "relative", height: 200, marginTop: 10 }}>
                        <svg viewBox="0 0 1000 200" style={{ width: "100%", height: "100%", overflow: "visible" }}>
                          {/* Grid Lines */}
                          {[0, 1, 2, 3, 4].map((i) => (
                            <line
                              key={i}
                              x1="0"
                              y1={i * 50}
                              x2="1000"
                              y2={i * 50}
                              stroke="var(--bd)"
                              strokeWidth="1"
                              strokeDasharray="4"
                            />
                          ))}
                          
                          {/* Due Line (Blue) */}
                          <polyline
                            fill="none"
                            stroke="#6366F1"
                            strokeWidth="3"
                            points={forecastData.map((m, i) => {
                              const x = (i / (forecastData.length - 1)) * 1000;
                              const y = 200 - ((m.due / maxForecastAmount) * 200);
                              return `${x},${y}`;
                            }).join(" ")}
                          />
                          
                          {/* Collected Line (Orange) */}
                          <polyline
                            fill="none"
                            stroke="#F59E0B"
                            strokeWidth="3"
                            points={forecastData.map((m, i) => {
                              const x = (i / (forecastData.length - 1)) * 1000;
                              const y = 200 - ((m.collected / maxForecastAmount) * 200);
                              return `${x},${y}`;
                            }).join(" ")}
                          />
                          
                          {/* Cleared Line (Green) */}
                          <polyline
                            fill="none"
                            stroke="#10B981"
                            strokeWidth="3"
                            points={forecastData.map((m, i) => {
                              const x = (i / (forecastData.length - 1)) * 1000;
                              const y = 200 - ((m.cleared / maxForecastAmount) * 200);
                              return `${x},${y}`;
                            }).join(" ")}
                          />
                          
                          {/* Data Points */}
                          {forecastData.map((m, i) => {
                            const x = (i / (forecastData.length - 1)) * 1000;
                            const dueY = 200 - ((m.due / maxForecastAmount) * 200);
                            const collectedY = 200 - ((m.collected / maxForecastAmount) * 200);
                            const clearedY = 200 - ((m.cleared / maxForecastAmount) * 200);
                            const isCurrent = m.key === TODAY.slice(0, 7);
                            
                            return (
                              <g key={m.key}>
                                {/* Due Point */}
                                <circle cx={x} cy={dueY} r="5" fill="#6366F1" stroke="white" strokeWidth="2" />
                                {/* Collected Point */}
                                <circle cx={x} cy={collectedY} r="5" fill="#F59E0B" stroke="white" strokeWidth="2" />
                                {/* Cleared Point */}
                                <circle cx={x} cy={clearedY} r="5" fill="#10B981" stroke="white" strokeWidth="2" />
                                {/* Current Month Indicator */}
                                {isCurrent && (
                                  <circle cx={x} cy={100} r="20" fill="none" stroke="var(--ac)" strokeWidth="2" strokeDasharray="4" />
                                )}
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                      
                      {/* X-Axis Labels */}
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--tx3)", marginTop: -10 }}>
                        {forecastData.map((m) => (
                          <span key={m.key} style={{ 
                            fontWeight: m.key === TODAY.slice(0, 7) ? 700 : 400,
                            color: m.key === TODAY.slice(0, 7) ? "var(--ac)" : "var(--tx3)"
                          }}>
                            {m.label}
                          </span>
                        ))}
                      </div>

                      {/* Data Summary */}
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginTop: 10 }}>
                        {forecastData.filter((m) => m.due > 0).map((m) => {
                          const isCurrent = m.key === TODAY.slice(0, 7);
                          return (
                            <div key={m.key} style={{ 
                              padding: 10, 
                              background: isCurrent ? "var(--acb)" : "var(--sf)", 
                              borderRadius: 6,
                              border: "1px solid var(--bd)"
                            }}>
                              <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 4, color: isCurrent ? "var(--ac)" : "var(--tx)" }}>
                                {m.label} {isCurrent && "• Current"}
                              </div>
                              <div style={{ fontSize: 10, display: "flex", justifyContent: "space-between", gap: 8 }}>
                                <span style={{ color: "#6366F1" }}>Due: {fmt(m.due)}</span>
                                {m.inPipeline > 0 && <span style={{ color: "#F59E0B" }}>Pipeline: {fmt(m.inPipeline)}</span>}
                                <span style={{ color: "#10B981" }}>Cleared: {fmt(m.cleared)}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    /* BAR CHART */
                    forecastData.map((m, idx) => {
                      const duePct = Math.round((m.due / maxForecastAmount) * 100);
                      const collectedPct = Math.round((m.collected / maxForecastAmount) * 100);
                      const clearedPct = Math.round((m.cleared / maxForecastAmount) * 100);
                      const isPast = new Date(`${m.key}-01`) < new Date(TODAY);
                      const isCurrent = m.key === TODAY.slice(0, 7);
                      
                      return (
                        <div key={m.key} style={{ marginBottom: 12 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 6 }}>
                            <span style={{ fontWeight: 700, color: isCurrent ? "var(--ac)" : "var(--tx2)", minWidth: 52 }}>
                              {m.label} {isCurrent && "•"}
                            </span>
                            <span style={{ display: "flex", gap: 12, fontSize: 10 }}>
                              {m.due > 0 && <span style={{ color: "#6366F1" }}>Due: {fmt(m.due)}</span>}
                              {m.inPipeline > 0 && <span style={{ color: "#F59E0B" }}>Pipeline: {fmt(m.inPipeline)}</span>}
                              {m.cleared > 0 && <span style={{ color: "#10B981" }}>Cleared: {fmt(m.cleared)}</span>}
                            </span>
                          </div>
                          
                          {/* Stacked Bar */}
                          <div style={{ 
                            display: "flex", 
                            height: 24, 
                            borderRadius: 4, 
                            overflow: "hidden",
                            background: "var(--sf2)",
                            border: "1px solid var(--bd)",
                            opacity: isPast && m.due === 0 ? 0.5 : 1
                          }}>
                            {/* Due (Expected) - Background */}
                            {duePct > 0 && (
                              <div style={{ 
                                width: `${duePct}%`, 
                                background: "linear-gradient(180deg, #818CF8 0%, #6366F1 100%)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: duePct > 15 ? "center" : "flex-start",
                                paddingLeft: duePct > 15 ? 0 : 4,
                                minWidth: duePct > 0 ? 4 : 0
                              }}>
                                {duePct > 15 && (
                                  <span style={{ fontSize: 9, color: "white", fontWeight: 700 }}>
                                    {Math.round(duePct)}%
                                  </span>
                                )}
                              </div>
                            )}
                            
                            {/* Spacer if no due amount but have collected/cleared */}
                            {duePct === 0 && (collectedPct > 0 || clearedPct > 0) && (
                              <div style={{ flex: 1 }} />
                            )}
                          </div>

                          {/* Collection Progress Bar (Overlay) */}
                          <div style={{ display: "flex", height: 6, marginTop: 4, borderRadius: 3, overflow: "hidden" }}>
                            {/* Cleared (Green) */}
                            {m.cleared > 0 && (
                              <div style={{ 
                                width: `${(m.cleared / Math.max(m.due, 1)) * 100}%`,
                                background: "#10B981",
                                minWidth: m.cleared > 0 ? 4 : 0
                              }} />
                            )}
                            {/* In Pipeline (Orange) */}
                            {m.inPipeline > 0 && (
                              <div style={{ 
                                width: `${(m.inPipeline / Math.max(m.due, 1)) * 100}%`,
                                background: "#F59E0B",
                                minWidth: m.inPipeline > 0 ? 4 : 0
                              }} />
                            )}
                            {/* Remaining (Gray) */}
                            {m.due > m.collected && (
                              <div style={{ 
                                flex: 1,
                                background: "var(--sf2)"
                              }} />
                            )}
                          </div>

                          {/* Collection Rate Indicator */}
                          {m.due > 0 && (
                            <div style={{ 
                              marginTop: 4, 
                              fontSize: 10, 
                              color: m.cleared >= m.due ? "#10B981" : m.collected > 0 ? "#F59E0B" : "var(--tx3)",
                              fontWeight: 500
                            }}>
                              {m.cleared >= m.due 
                                ? "✓ Fully Cleared" 
                                : m.inPipeline > 0 
                                  ? `${Math.round((m.cleared / m.due) * 100)}% cleared, ${Math.round((m.inPipeline / m.due) * 100)}% in pipeline` 
                                  : m.collected > 0
                                    ? `${Math.round((m.cleared / m.due) * 100)}% cleared`
                                    : "Pending collection"}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Monthly Breakdown Table */}
          <div className="card">
            <div className="card-h">
              <span className="card-t">Forecast Breakdown</span>
            </div>
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th style={{ fontSize: 11, fontWeight: 700 }}>Month</th>
                    <th className="td-a" style={{ fontSize: 11, fontWeight: 700, color: "#6366F1" }}>Due</th>
                    <th className="td-a" style={{ fontSize: 11, fontWeight: 700, color: "#10B981" }}>Cleared</th>
                    <th className="td-a" style={{ fontSize: 11, fontWeight: 700, color: "#F59E0B" }}>In Pipeline</th>
                    <th className="td-a" style={{ fontSize: 11, fontWeight: 700, color: "#9CA3AF" }}>Remaining</th>
                    <th style={{ fontSize: 11, fontWeight: 700 }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {forecastData.map((m) => {
                    const remaining = Math.max(0, m.due - m.collected);
                    const inPipeline = m.collected - m.cleared;
                    const isCurrent = m.key === TODAY.slice(0, 7);
                    const isPast = new Date(`${m.key}-01`) < new Date(TODAY);
                    
                    return (
                      <tr key={m.key} style={{ background: isCurrent ? "var(--acb)" : undefined }}>
                        <td style={{ fontWeight: isCurrent ? 700 : 400 }}>
                          {m.label} {isCurrent && <span style={{ color: "var(--ac)" }}>(Current)</span>}
                        </td>
                        <td className="td-a" style={{ color: "#6366F1", fontWeight: 600 }}>
                          {m.due > 0 ? fmt(m.due) : "—"}
                        </td>
                        <td className="td-a" style={{ color: "#10B981", fontWeight: 600 }}>
                          {m.cleared > 0 ? fmt(m.cleared) : "—"}
                        </td>
                        <td className="td-a" style={{ color: "#F59E0B", fontWeight: 600 }}>
                          {m.inPipeline > 0 ? fmt(m.inPipeline) : "—"}
                        </td>
                        <td className="td-a" style={{ color: remaining > 0 ? "#9CA3AF" : "#10B981", fontWeight: 600 }}>
                          {remaining > 0 ? fmt(remaining) : "—"}
                        </td>
                        <td>
                          {m.due === 0 ? (
                            <span style={{ fontSize: 10, color: "var(--tx3)" }}>No payments</span>
                          ) : m.cleared >= m.due ? (
                            <span style={{ 
                              fontSize: 10, fontWeight: 700, color: "#10B981",
                              background: "#D1FAE5", padding: "2px 8px", borderRadius: 4
                            }}>
                              Complete
                            </span>
                          ) : m.collected > 0 ? (
                            <span style={{ 
                              fontSize: 10, fontWeight: 700, color: "#F59E0B",
                              background: "#FEF3C7", padding: "2px 8px", borderRadius: 4
                            }}>
                              In Progress
                            </span>
                          ) : isPast ? (
                            <span style={{ 
                              fontSize: 10, fontWeight: 700, color: "#DC2626",
                              background: "#FEE2E2", padding: "2px 8px", borderRadius: 4
                            }}>
                              Overdue
                            </span>
                          ) : (
                            <span style={{ 
                              fontSize: 10, fontWeight: 700, color: "#6366F1",
                              background: "#E0E7FF", padding: "2px 8px", borderRadius: 4
                            }}>
                              Pending
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot style={{ borderTop: "2px solid var(--bd)" }}>
                  <tr style={{ fontWeight: 700, background: "var(--sf)" }}>
                    <td>
                      Total {periodYear 
                        ? (periodQ ? `(${periodQ})` : `(FY ${periodYear})`)
                        : "(12 Months)"}
                    </td>
                    <td className="td-a" style={{ color: "#6366F1" }}>
                      {fmt(forecastData.reduce((s, m) => s + m.due, 0))}
                    </td>
                    <td className="td-a" style={{ color: "#10B981" }}>
                      {fmt(forecastData.reduce((s, m) => s + m.cleared, 0))}
                    </td>
                    <td className="td-a" style={{ color: "#F59E0B" }}>
                      {fmt(forecastData.reduce((s, m) => s + m.inPipeline, 0))}
                    </td>
                    <td className="td-a" style={{ color: "#9CA3AF" }}>
                      {fmt(forecastData.reduce((s, m) => s + Math.max(0, m.due - m.collected), 0))}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {viewMode === "property" ? renderPropertyDetail() : viewMode !== "rentroll" && viewMode !== "aging" && viewMode !== "forecast" && (
        <>
          {/* Summary Stat Cards */}
          <div className="sg">
            <StatCard icon="✅" iconBg="#ECFDF5" label="Total Collected"  value={fmt(totalCollected)}  sub="Cleared cheques" />
            <StatCard icon="⏳" iconBg="#FFFBEB" label="Pending"          value={fmt(totalPending)}    sub="In clearance pipeline" />
            <StatCard icon="⚠️" iconBg="#FEF2F2" label="Returned"         value={`${returnedCheques.length} · ${fmt(totalReturned)}`} sub="Action required" />
            <StatCard icon="📈" iconBg="#EEF2FF" label="Period Forecast"  value={fmt(periodForecast)}  sub={`Occupied units × rent${periodQ ? " ÷ 4" : ""}`} />
          </div>

          {/* Per-Property Breakdown */}
          <div className="card" style={{ marginBottom: 14 }}>
            <div className="card-h">
              <span className="card-t">Per-Property Breakdown</span>
              <span style={{ fontSize: 10, color: "var(--tx3)" }}>Click a row to drill down</span>
            </div>
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Occupancy</th>
                    <th>Period Rent (100%)</th>
                    <th style={{ color: "#15803D" }}>Collected (100%)</th>
                    <th style={{ color: "#D97706" }}>Pending (100%)</th>
                    <th>Share %</th>
                    <th style={{ color: "var(--ac)" }}>Share Income</th>
                  </tr>
                </thead>
                <tbody>
                  {propertyRows.map(({ p, occupied, total, periodRentFull, collectedFull, pendingFull, ownerStakePct, shareIncome }) => (
                    <tr
                      key={p.id}
                      style={{ cursor: "pointer" }}
                      onClick={() => { setViewMode("property"); setSelectedPropId(p.id); }}
                    >
                      <td>
                        <div className="td-m">{p.name}</div>
                        <div className="td-s">{p.area}</div>
                      </td>
                      <td>{occupied}/{total}</td>
                      <td className="td-a">{fmt(periodRentFull)}</td>
                      <td style={{ fontWeight: 700, color: "#15803D" }}>{fmt(collectedFull)}</td>
                      <td style={{ fontWeight: 700, color: "#D97706" }}>{fmt(pendingFull)}</td>
                      <td>
                        <span style={{ fontSize: 10, fontWeight: 700, color: "var(--ac)", background: "var(--acb)", padding: "2px 8px", borderRadius: 20 }}>
                          {ownerStakePct}%
                        </span>
                      </td>
                      <td style={{ fontWeight: 700, color: "var(--ac)" }}>{fmt(shareIncome)}</td>
                    </tr>
                  ))}
                  {propertyRows.length === 0 && (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", color: "var(--tx3)", padding: "16px 0" }}>
                        No properties match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Monthly Income Chart */}
          <div className="card">
            <div className="card-h">
              <span className="card-t">
                {periodYear
                  ? `Monthly Cleared Income — ${periodQ ? `${periodQ} ${periodYear}` : `FY ${periodYear}`}`
                  : "Monthly Cleared Income — Last 6 Months"}
              </span>
              {selectedOwner && (
                <span style={{ fontSize: 10, color: "var(--tx3)" }}>{selectedOwner}'s share only</span>
              )}
            </div>
            <div style={{ padding: "14px 16px" }}>
              {monthlyData.every((m) => m.amount === 0) ? (
                <div style={{ textAlign: "center", color: "var(--tx3)", fontSize: 12, padding: "20px 0" }}>
                  No cleared cheques in this period.
                </div>
              ) : (
                monthlyData.map((m) => {
                  const barPct = Math.round((m.amount / maxMonthAmount) * 100);
                  return (
                    <div key={m.key} style={{ marginBottom: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 4 }}>
                        <span style={{ fontWeight: 700, color: "var(--tx2)", minWidth: 52 }}>{m.label}</span>
                        <span style={{ fontWeight: 800, color: m.amount > 0 ? "var(--tx)" : "var(--tx3)" }}>
                          {m.amount > 0 ? fmt(m.amount) : "—"}
                        </span>
                      </div>
                      <div className="o-bar" style={{ height: 8 }}>
                        <div className="o-fill" style={{ width: barPct + "%" }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
