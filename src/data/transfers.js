// Owner distribution transfers.
// relatedPeriod (YYYY-MM): the cleared-cheque month this payout covers.
// statement net for that period can be computed from generateOwnerStatement()
// and compared against transfer.amount to verify no over/under-payment.

export const initTransfers = [
  // Oct 2025 cheques from p1 — Salem's 60% share (post equity-transfer stake)
  {
    id:            "tr1",
    from:          "Abdulrahman Salem",
    to:            "Salem Abdulrahman",
    prop:          "A&S 1 G.2198",
    propId:        "p1",
    amount:        68500,
    due:           "2025-11-15",
    status:        "Transferred",
    ref:           "REF-CBD-5101",
    method:        "bank",
    slip:          null,
    note:          "Oct 2025 cheques — Salem's 60% share net of 5% reserve + 5% management",
    relatedPeriod: "2025-10",
  },
  // Jan 2026 cheques from p1 — Salem's 60% share (excludes ct3 bounced cheque)
  {
    id:            "tr2",
    from:          "Abdulrahman Salem",
    to:            "Salem Abdulrahman",
    prop:          "A&S 1 G.2198",
    propId:        "p1",
    amount:        75000,
    due:           "2026-03-10",
    status:        "Pending",
    ref:           "",
    method:        "bank",
    slip:          null,
    note:          "Jan 2026 cheques — Salem's 60% share. Al Reem (CH-2047) bounced — excluded.",
    relatedPeriod: "2026-01",
  },
  // Jan 2026 cheques from p2 — Abdulrahman Salem 100% owner
  {
    id:            "tr3",
    from:          "Abdulrahman Salem",
    to:            "Abdulrahman Salem",
    prop:          "AR 3 G.10908",
    propId:        "p2",
    amount:        89250,
    due:           "2026-02-28",
    status:        "Transferred",
    ref:           "REF-CBD-5202",
    method:        "bank",
    slip:          null,
    note:          "Jan 2026 cheques — 100% owner net payout — 3 of 4 tenants cleared",
    relatedPeriod: "2026-01",
  },
];
