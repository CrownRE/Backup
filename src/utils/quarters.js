/**
 * Quarter helpers for owner VAT period calculations.
 * Period start month (1–12) is configurable per-owner via vatPeriodStart.
 * Key format: "YYYY-MM" (zero-padded quarter start month).
 */

export const MONTHS_ABB = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

/** Returns "YYYY-MM" quarter key for a given date string and period start month. */
export function ownerQuarterKey(dateStr, periodStart = 1) {
  const d   = new Date(dateStr);
  const m1  = d.getMonth() + 1; // 1-12
  const off = (m1 - periodStart + 12) % 12;
  const qOff     = Math.floor(off / 3) * 3;
  const qStartM1 = ((periodStart - 1 + qOff) % 12) + 1;
  let   qStartY  = d.getFullYear();
  if (qStartM1 > m1) qStartY -= 1;
  return `${qStartY}-${String(qStartM1).padStart(2, "0")}`;
}

/** Returns human-readable label e.g. "Jan – Mar 2025" for a quarter key. */
export function ownerQuarterLabel(qKey) {
  const [year, mStr] = qKey.split("-");
  const startM = parseInt(mStr);
  const endM   = ((startM - 1 + 2) % 12) + 1;
  const endY   = endM < startM ? parseInt(year) + 1 : parseInt(year);
  return `${MONTHS_ABB[startM-1]} – ${MONTHS_ABB[endM-1]} ${endY}`;
}

/** Returns "YYYY-MM-DD" of the VAT submission deadline for a given quarter key. */
export function ownerQuarterDeadline(qKey, submissionDays = 28) {
  const [year, mStr] = qKey.split("-");
  const startM = parseInt(mStr);
  const endM   = ((startM - 1 + 2) % 12) + 1; // 1-indexed
  const endY   = endM < startM ? parseInt(year) + 1 : parseInt(year);
  // endM as 0-indexed = next month after quarter end
  const due = new Date(endY, endM, submissionDays);
  return due.toISOString().slice(0, 10);
}

/** Returns the last `count` quarter keys for a given period start month. */
export function ownerRecentQuarters(periodStart = 1, count = 4) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const keys = [ownerQuarterKey(todayStr, periodStart)];
  for (let i = 1; i < count; i++) {
    const [y, m] = keys[keys.length - 1].split("-").map(Number);
    const d = new Date(y, m - 4, 1); // 3 months back from quarter start
    keys.push(ownerQuarterKey(d.toISOString().slice(0, 10), periodStart));
  }
  return [...new Set(keys)];
}
