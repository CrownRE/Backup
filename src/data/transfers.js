// Owner distribution transfers — A&S 1 G.2198 is 50/50 between Abdulrahman Salem and Salem Abdulrahman.
// After each quarterly collection, Abdulrahman transfers Salem's 50% share.

export const initTransfers = [
  // Q4 2025 (Oct 2025 cheques): already transferred
  {
    id:     "tr1",
    from:   "Abdulrahman Salem",
    to:     "Salem Abdulrahman",
    prop:   "A&S 1 G.2198",
    amount: 68500,
    due:    "2025-11-15",
    status: "Transferred",
    ref:    "REF-CBD-5101",
    method: "bank",
    slip:   null,
    note:   "Q3 2025 (Oct cheques) 50% share — net of expenses",
  },
  // Q1 2026 (Jan 2026 cheques): pending confirmation
  {
    id:     "tr2",
    from:   "Abdulrahman Salem",
    to:     "Salem Abdulrahman",
    prop:   "A&S 1 G.2198",
    amount: 75000,
    due:    "2026-03-10",
    status: "Pending",
    ref:    "",
    method: "bank",
    slip:   null,
    note:   "Q4 2025 (Jan 2026 cheques) 50% share — excludes Al Reem bounced cheque",
  },
  // AR 3 G.10908 — 100% Abdulrahman, no split needed (kept for bookkeeping)
  {
    id:     "tr3",
    from:   "Abdulrahman Salem",
    to:     "Abdulrahman Salem",
    prop:   "AR 3 G.10908",
    amount: 89250,
    due:    "2026-02-28",
    status: "Transferred",
    ref:    "REF-CBD-5202",
    method: "bank",
    slip:   null,
    note:   "Q4 2025 (Jan 2026 cheques) full collection — 3 tenants cleared",
  },
];
