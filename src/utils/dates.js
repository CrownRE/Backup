// ─── Dynamic date helpers ─────────────────────────────────────────────────────
// All dates computed at runtime so the app always reflects the real calendar.

function _fmt(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Current date as "YYYY-MM-DD"
const _now = new Date();
export const TODAY = _fmt(_now);

// Current week Mon–Sun
const _dow      = (_now.getDay() + 6) % 7; // Mon = 0, Sun = 6
const _monDate  = new Date(_now); _monDate.setDate(_now.getDate() - _dow);
const _sunDate  = new Date(_monDate); _sunDate.setDate(_monDate.getDate() + 6);
export const WEEK_START = _fmt(_monDate);
export const WEEK_END   = _fmt(_sunDate);

// Human-readable full date, e.g. "Monday, 3 March 2026"
export const TODAY_DISPLAY = _now.toLocaleDateString("en-AE", {
  weekday: "long", day: "numeric", month: "long", year: "numeric",
});

/** Days from today until dateStr (negative if past) */
export function daysUntil(dateStr) {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr + "T00:00:00") - new Date(TODAY + "T00:00:00")) / 86400000);
}

/** Add n days to an ISO date string */
export function addDays(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
}

/** Add n years to an ISO date string */
export function addYears(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00");
  d.setFullYear(d.getFullYear() + n);
  return d.toISOString().split("T")[0];
}

/** Add n months to an ISO date string */
export function addMonths(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00");
  d.setMonth(d.getMonth() + n);
  return d.toISOString().split("T")[0];
}

/** Next sequential cheque number from existing cheques array */
export function nextChequeNo(cheques) {
  const nums = cheques.map((c) => parseInt((c.no || "").replace("CH-", "")) || 0);
  return Math.max(0, ...nums) + 1;
}

export const isToday = (d) => d === TODAY;
export const inRange = (d, s, e) => d >= s && d <= e;
export const inWeek  = (d) => inRange(d, WEEK_START, WEEK_END);

export const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

export const DAYS = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

/** Returns "YYYY-MM-DD" for a Date object */
export const dStr = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Returns array of 7 "YYYY-MM-DD" strings for the current Mon–Sun week */
export function getCurrentWeekDates() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(_monDate);
    d.setDate(_monDate.getDate() + i);
    return _fmt(d);
  });
}

/** First day of current month as "YYYY-MM-DD" */
export const MONTH_START = _fmt(new Date(_now.getFullYear(), _now.getMonth(), 1));

/** Last day of current month as "YYYY-MM-DD" */
export const MONTH_END = _fmt(new Date(_now.getFullYear(), _now.getMonth() + 1, 0));

// ─── Period helpers (used by CollectionPage) ──────────────────────────────────

export function dailyPeriods(start, end) {
  const rows = [], cur = new Date(start + "T00:00:00"), fin = new Date(end + "T00:00:00");
  while (cur <= fin) {
    const key = dStr(cur);
    rows.push({ key, label: cur.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }), start: key, end: key });
    cur.setDate(cur.getDate() + 1);
  }
  return rows;
}

export function weeklyPeriods(start, end) {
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

export function monthlyPeriods(start, end) {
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

export function yearlyPeriods(start, end) {
  const sy = parseInt(start), ey = parseInt(end);
  return Array.from({ length: ey - sy + 1 }, (_, i) => {
    const y = sy + i;
    return { key: String(y), label: String(y), start: `${y}-01-01`, end: `${y}-12-31` };
  });
}

/** Rolling 12-month list centred around today (5 past + current + 6 future months) */
export function rollingMonths() {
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
