/**
 * ═══════════════════════════════════════════════════════════════════
 * ALWAN — OWNER STATEMENTS CALCULATION ENGINE
 * ═══════════════════════════════════════════════════════════════════
 *
 * Core calculation logic for generating monthly P&L statements per property
 * for property owners. Handles multi-owner properties, VAT calculations,
 * management fees, maintenance reserves, and expense allocations.
 */

import { fmt } from "./format";
import { filterPropertiesForOwner, getOwnerStake, DEFAULT_RESERVE_PCT } from "./businessRules";

/**
 * Default management fee percentage (can be overridden per property)
 */
export const DEFAULT_MANAGEMENT_FEE_PCT = 5;

/**
 * Get month label from YYYY-MM format
 * @param {string} month - "YYYY-MM" format
 * @returns {string} - e.g., "March 2026"
 */
export function getMonthLabel(month) {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return "—";
  const [year, monthNum] = month.split("-");
  const date = new Date(parseInt(year), parseInt(monthNum) - 1, 1);
  return date.toLocaleDateString("en-AE", { month: "long", year: "numeric" });
}

/**
 * Check if a date falls within a given month
 * @param {string} dateStr - ISO date string or date
 * @param {string} month - "YYYY-MM" format
 * @returns {boolean}
 */
export function isDateInMonth(dateStr, month) {
  if (!dateStr || !month) return false;
  const date = new Date(dateStr);
  const dYear = date.getFullYear();
  const dMonth = String(date.getMonth() + 1).padStart(2, "0");
  return `${dYear}-${dMonth}` === month;
}

/**
 * Get all months with cleared cheque activity for an owner
 * @param {string} ownerId - Owner ID (or owner name for owner role)
 * @param {Object} data - App data containing properties, cheques, expenses
 * @returns {string[]} - Array of "YYYY-MM" strings, sorted descending
 */
export function getAvailableStatementMonths(ownerId, data) {
  const { properties, cheques, owners } = data;
  
  // Find owner by ID or name
  const owner = owners?.find(o => o.id === ownerId || o.name === ownerId);
  if (!owner) return [];
  
  // Get properties where owner has stake
  const ownerProperties = filterPropertiesForOwner(properties || [], owner.name);
  if (ownerProperties.length === 0) return [];
  
  const propertyNames = new Set(ownerProperties.map(p => p.name));
  
  // Find all cleared cheques for these properties
  const clearedCheques = (cheques || []).filter(
    c => c.status === "Cleared" && propertyNames.has(c.prop) && c.clearedAt
  );
  
  // Extract unique months from clearedAt dates
  const months = new Set();
  clearedCheques.forEach(c => {
    const date = new Date(c.clearedAt);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    months.add(`${year}-${month}`);
  });
  
  // Also check expenses with date allocation
  const expenses = data.expenses || [];
  expenses.forEach(e => {
    if (e.date && propertyNames.has(e.property)) {
      const date = new Date(e.date);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      months.add(`${year}-${month}`);
    }
  });
  
  // Sort descending (newest first)
  return Array.from(months).sort().reverse();
}

/**
 * Calculate maintenance reserve balance for an owner
 * @param {string} ownerId - Owner ID or name
 * @param {Object} data - App data
 * @param {string} asOfDate - Optional date to calculate balance as of (YYYY-MM-DD)
 * @returns {number} - Reserve balance amount
 */
export function calculateReserveBalance(ownerId, data, asOfDate = null) {
  const { properties, cheques, owners, expenses } = data;
  
  // Find owner
  const owner = owners?.find(o => o.id === ownerId || o.name === ownerId);
  if (!owner) return 0;
  
  // Get properties where owner has stake
  const ownerProperties = filterPropertiesForOwner(properties || [], owner.name);
  const propertyMap = new Map(ownerProperties.map(p => [p.name, p]));
  
  let totalReserve = 0;
  
  // Sum all reserve withholdings from cleared cheques
  const clearedCheques = (cheques || []).filter(
    c => c.status === "Cleared" && propertyMap.has(c.prop) && c.clearedAt
  );
  
  clearedCheques.forEach(c => {
    // Filter by date if specified
    if (asOfDate && c.clearedAt > asOfDate) return;
    
    const prop = propertyMap.get(c.prop);
    // Use cheque cleared date for stake calculation
    const chequeMonth = c.clearedAt ? c.clearedAt.slice(0, 7) : null;
    const stakePct = getOwnerStake(prop, owner.name, chequeMonth) / 100;
    const reservePct = (prop.maintenanceReservePct ?? DEFAULT_RESERVE_PCT) / 100;
    
    // Reserve is calculated on base amount (excluding VAT)
    const amount = c.amount || 0;
    const reserveAmount = Math.round(amount * reservePct * stakePct);
    totalReserve += reserveAmount;
  });
  
  // Subtract released amounts (expenses paid from reserve)
  const reserveExpenses = (expenses || []).filter(
    e => e.paidFromReserve && propertyMap.has(e.property)
  );
  
  reserveExpenses.forEach(e => {
    if (asOfDate && e.date > asOfDate) return;
    
    const prop = propertyMap.get(e.property);
    // Use expense date for stake calculation
    const expenseMonth = e.date ? e.date.slice(0, 7) : null;
    const stakePct = getOwnerStake(prop, owner.name, expenseMonth) / 100;
    const ownerShare = (e.amount || 0) * stakePct;
    totalReserve -= ownerShare;
  });
  
  return Math.max(0, totalReserve);
}

/**
 * Get expenses for a property in a specific month
 * @param {string} propertyName - Property name
 * @param {string} month - "YYYY-MM" format
 * @param {Array} expenses - All expenses
 * @returns {Array} - Filtered expenses with owner allocations
 */
function getPropertyExpensesForMonth(propertyName, month, expenses) {
  if (!expenses || expenses.length === 0) return [];
  
  return expenses.filter(e => {
    if (e.property !== propertyName) return false;
    if (!e.date) return false;
    return isDateInMonth(e.date, month);
  }).map(e => ({
    id: e.id,
    description: e.description || "Expense",
    category: e.category || "Other",
    amount: e.amount || 0,
    date: e.date,
    paidFromReserve: e.paidFromReserve || false,
  }));
}

/**
 * Generate a monthly statement for an owner
 * @param {string} ownerId - Owner ID or name
 * @param {string} month - "YYYY-MM" format
 * @param {Object} data - All app data (properties, units, contracts, cheques, expenses)
 * @param {Object} options - Optional configuration
 * @returns {Object} - Calculated statement
 */
export function generateOwnerStatement(ownerId, month, data, options = {}) {
  const { properties, cheques, contracts, owners, expenses, developmentCharges } = data;
  const { managementFeePct = DEFAULT_MANAGEMENT_FEE_PCT } = options;
  
  // Find owner
  const owner = owners?.find(o => o.id === ownerId || o.name === ownerId);
  if (!owner) {
    return {
      ownerId: ownerId,
      ownerName: "Unknown",
      month,
      monthLabel: getMonthLabel(month),
      properties: [],
      totals: createEmptyTotals(),
      generatedAt: new Date().toISOString(),
    };
  }
  
  // Get properties where owner has stake
  const ownerProperties = filterPropertiesForOwner(properties || [], owner.name);
  
  if (ownerProperties.length === 0) {
    return {
      ownerId: owner.id,
      ownerName: owner.name,
      month,
      monthLabel: getMonthLabel(month),
      properties: [],
      totals: createEmptyTotals(),
      generatedAt: new Date().toISOString(),
    };
  }
  
  // Process each property
  const propertyStatements = ownerProperties.map(prop => {
    const stakePct = getOwnerStake(prop, owner.name, month);
    const propManagementFeePct = prop.managementFeePct ?? managementFeePct;
    const propReservePct = prop.maintenanceReservePct ?? DEFAULT_RESERVE_PCT;
    
    // Find cleared cheques for this property in the month
    const propertyCheques = (cheques || []).filter(
      c => c.prop === prop.name && 
           c.status === "Cleared" && 
           c.clearedAt &&
           isDateInMonth(c.clearedAt, month)
    );
    
    // Calculate income
    const grossRent = propertyCheques.reduce((sum, c) => sum + (c.amount || 0), 0);
    const vatCollected = propertyCheques.reduce((sum, c) => sum + (c.vatAmount || 0), 0);
    const subtotal = grossRent + vatCollected;
    
    // Calculate deductions
    const managementFee = Math.round(grossRent * (propManagementFeePct / 100));
    const maintenanceReserve = Math.round(grossRent * (propReservePct / 100));
    
    // Get expenses for this property
    const propertyExpenses = getPropertyExpensesForMonth(prop.name, month, expenses || []);
    const nonReserveExpenses = propertyExpenses.filter(e => !e.paidFromReserve);

    // Get development charges for this property in the month
    const propDevCharges = (developmentCharges || [])
      .filter(dc => dc.propertyId === prop.id && dc.date && isDateInMonth(dc.date, month))
      .map(dc => ({ id: dc.id, description: dc.description || "Development charge", category: dc.type || "Development", amount: dc.amount || 0, date: dc.date, paidFromReserve: false }));

    const allNonReserveExpenses = [...nonReserveExpenses, ...propDevCharges];
    const otherExpenses = allNonReserveExpenses.reduce((sum, e) => sum + e.amount, 0);

    // Calculate totals
    const totalDeductions = managementFee + maintenanceReserve + otherExpenses;
    const netAmount = subtotal - totalDeductions;
    const ownerShare = Math.round(netAmount * (stakePct / 100));
    
    return {
      propertyId: prop.id,
      propertyName: prop.name,
      stakePercentage: stakePct,
      // Income
      grossRent,
      vatCollected,
      subtotal,
      // Deductions
      managementFee,
      maintenanceReserve,
      managementFeePct: propManagementFeePct,
      reservePct: propReservePct,
      expenses: allNonReserveExpenses,
      totalDeductions,
      // Net
      netAmount,
      ownerShare,
      // Metadata
      chequeCount: propertyCheques.length,
    };
  });
  
  // Calculate grand totals
  const totals = propertyStatements.reduce(
    (acc, p) => ({
      grossRent: acc.grossRent + p.grossRent,
      vatCollected: acc.vatCollected + p.vatCollected,
      managementFee: acc.managementFee + p.managementFee,
      maintenanceReserve: acc.maintenanceReserve + p.maintenanceReserve,
      totalExpenses: acc.totalExpenses + p.expenses.reduce((s, e) => s + e.amount, 0),
      netAmount: acc.netAmount + p.netAmount,
      ownerShare: acc.ownerShare + p.ownerShare,
    }),
    createEmptyTotals()
  );
  
  return {
    ownerId: owner.id,
    ownerName: owner.name,
    month,
    monthLabel: getMonthLabel(month),
    properties: propertyStatements,
    totals,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Create empty totals object
 */
function createEmptyTotals() {
  return {
    grossRent: 0,
    vatCollected: 0,
    managementFee: 0,
    maintenanceReserve: 0,
    totalExpenses: 0,
    netAmount: 0,
    ownerShare: 0,
  };
}

/**
 * Generate CSV export content for a statement
 * @param {Object} statement - Statement object from generateOwnerStatement
 * @returns {string} - CSV content
 */
export function exportStatementToCSV(statement) {
  if (!statement || !statement.properties) return "";
  
  const lines = [
    "OWNER STATEMENT",
    `Generated: ${new Date(statement.generatedAt).toLocaleString("en-AE")}`,
    `Owner: ${statement.ownerName}`,
    `Period: ${statement.monthLabel}`,
    "",
    "Property,Stake %,Gross Rent,VAT,Subtotal,Management Fee,Maintenance Reserve,Other Expenses,Net Amount,Owner Share",
  ];
  
  statement.properties.forEach(p => {
    const otherExpenses = p.expenses.reduce((s, e) => s + e.amount, 0);
    lines.push([
      `"${p.propertyName}"`,
      `${p.stakePercentage.toFixed(1)}%`,
      p.grossRent,
      p.vatCollected,
      p.subtotal,
      p.managementFee,
      p.maintenanceReserve,
      otherExpenses,
      p.netAmount,
      p.ownerShare,
    ].join(","));
  });
  
  // Add totals row
  lines.push([
    "TOTALS",
    "",
    statement.totals.grossRent,
    statement.totals.vatCollected,
    statement.totals.grossRent + statement.totals.vatCollected,
    statement.totals.managementFee,
    statement.totals.maintenanceReserve,
    statement.totals.totalExpenses,
    statement.totals.netAmount,
    statement.totals.ownerShare,
  ].join(","));
  
  // Add expense breakdown section
  lines.push("");
  lines.push("EXPENSE BREAKDOWN");
  lines.push("Property,Date,Category,Description,Amount");
  
  statement.properties.forEach(p => {
    p.expenses.forEach(e => {
      lines.push([
        `"${p.propertyName}"`,
        e.date,
        e.category,
        `"${e.description}"`,
        e.amount,
      ].join(","));
    });
  });
  
  return lines.join("\n");
}

/**
 * Generate a summary statement across multiple months
 * @param {string} ownerId - Owner ID or name
 * @param {string[]} months - Array of "YYYY-MM" strings
 * @param {Object} data - All app data
 * @returns {Object} - Summary across all months
 */
export function generateMultiMonthSummary(ownerId, months, data) {
  if (!months || months.length === 0) return null;
  
  const statements = months.map(m => generateOwnerStatement(ownerId, m, data));
  
  const summary = {
    ownerId: statements[0]?.ownerId,
    ownerName: statements[0]?.ownerName,
    months,
    monthRange: `${statements[0]?.monthLabel} - ${statements[statements.length - 1]?.monthLabel}`,
    properties: {},
    totals: createEmptyTotals(),
  };
  
  // Aggregate by property
  statements.forEach(stmt => {
    stmt.properties.forEach(p => {
      if (!summary.properties[p.propertyId]) {
        summary.properties[p.propertyId] = {
          propertyId: p.propertyId,
          propertyName: p.propertyName,
          stakePercentage: p.stakePercentage,
          ...createEmptyTotals(),
          months: [],
        };
      }
      
      const prop = summary.properties[p.propertyId];
      prop.grossRent += p.grossRent;
      prop.vatCollected += p.vatCollected;
      prop.managementFee += p.managementFee;
      prop.maintenanceReserve += p.maintenanceReserve;
      prop.totalExpenses += p.expenses.reduce((s, e) => s + e.amount, 0);
      prop.netAmount += p.netAmount;
      prop.ownerShare += p.ownerShare;
      prop.months.push({
        month: stmt.month,
        monthLabel: stmt.monthLabel,
        ownerShare: p.ownerShare,
      });
    });
  });
  
  // Calculate overall totals
  Object.values(summary.properties).forEach(p => {
    summary.totals.grossRent += p.grossRent;
    summary.totals.vatCollected += p.vatCollected;
    summary.totals.managementFee += p.managementFee;
    summary.totals.maintenanceReserve += p.maintenanceReserve;
    summary.totals.totalExpenses += p.totalExpenses;
    summary.totals.netAmount += p.netAmount;
    summary.totals.ownerShare += p.ownerShare;
  });
  
  summary.properties = Object.values(summary.properties);
  return summary;
}

/**
 * Download statement as CSV file
 * @param {Object} statement - Statement object
 * @param {string} filename - Optional filename
 */
export function downloadStatementCSV(statement, filename = null) {
  const csv = exportStatementToCSV(statement);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || `statement_${statement.ownerName.replace(/\s+/g, "_")}_${statement.month}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Format statement as printable text for PDF generation
 * @param {Object} statement - Statement object
 * @returns {string} - Formatted text
 */
export function formatStatementForPrint(statement) {
  if (!statement) return "";
  
  const lines = [
    "═══════════════════════════════════════════════════════════",
    "                    OWNER STATEMENT",
    "═══════════════════════════════════════════════════════════",
    "",
    `Owner:        ${statement.ownerName}`,
    `Period:       ${statement.monthLabel}`,
    `Generated:    ${new Date(statement.generatedAt).toLocaleString("en-AE")}`,
    "",
    "───────────────────────────────────────────────────────────",
    "PROPERTY BREAKDOWN",
    "───────────────────────────────────────────────────────────",
    "",
  ];
  
  statement.properties.forEach(p => {
    const otherExpenses = p.expenses.reduce((s, e) => s + e.amount, 0);
    lines.push(`${p.propertyName} (${p.stakePercentage.toFixed(1)}% stake)`);
    lines.push(`  Gross Rent:           ${fmt(p.grossRent)}`);
    lines.push(`  VAT Collected:        ${fmt(p.vatCollected)}`);
    lines.push(`  Subtotal:             ${fmt(p.subtotal)}`);
    lines.push(`  ─────────────────────────────────────────`);
    lines.push(`  Management Fee (${p.managementFeePct}%): ${fmt(p.managementFee)}`);
    lines.push(`  Maintenance Reserve:  ${fmt(p.maintenanceReserve)}`);
    if (otherExpenses > 0) {
      lines.push(`  Other Expenses:       ${fmt(otherExpenses)}`);
    }
    lines.push(`  ─────────────────────────────────────────`);
    lines.push(`  Net Amount:           ${fmt(p.netAmount)}`);
    lines.push(`  Owner Share:          ${fmt(p.ownerShare)}`);
    lines.push("");
  });
  
  lines.push("───────────────────────────────────────────────────────────");
  lines.push("TOTALS");
  lines.push("───────────────────────────────────────────────────────────");
  lines.push(`  Gross Rent:           ${fmt(statement.totals.grossRent)}`);
  lines.push(`  VAT Collected:        ${fmt(statement.totals.vatCollected)}`);
  lines.push(`  Management Fee:       ${fmt(statement.totals.managementFee)}`);
  lines.push(`  Maintenance Reserve:  ${fmt(statement.totals.maintenanceReserve)}`);
  if (statement.totals.totalExpenses > 0) {
    lines.push(`  Other Expenses:       ${fmt(statement.totals.totalExpenses)}`);
  }
  lines.push(`  ─────────────────────────────────────────`);
  lines.push(`  Net Amount:           ${fmt(statement.totals.netAmount)}`);
  lines.push(`  OWNER PAYOUT:         ${fmt(statement.totals.ownerShare)}`);
  lines.push("═══════════════════════════════════════════════════════════");
  
  // Add expense details if any
  const allExpenses = statement.properties.flatMap(p => 
    p.expenses.map(e => ({ ...e, propertyName: p.propertyName }))
  );
  
  if (allExpenses.length > 0) {
    lines.push("");
    lines.push("EXPENSE DETAILS");
    lines.push("───────────────────────────────────────────────────────────");
    allExpenses.forEach(e => {
      lines.push(`${e.date} | ${e.propertyName} | ${e.category} | ${e.description} | ${fmt(e.amount)}`);
    });
  }
  
  return lines.join("\n");
}
