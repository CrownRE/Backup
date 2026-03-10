/**
 * Format a number as AED currency
 * @param {number} n
 * @returns {string} e.g. "AED 12,000"
 */
export const fmt = (n) => "AED " + Number(n).toLocaleString("en-AE");

/**
 * Calculate percentage
 */
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

/**
 * Format a date string to locale display
 */
export const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-AE", { day: "numeric", month: "short", year: "numeric" });

/**
 * Format timestamp for audit history entries
 */
export const fmtTS = () =>
  new Date().toLocaleString("en-AE", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
