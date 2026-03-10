/**
 * Daily tasks per role.
 * nav: matches a NAV_ITEMS id — clicking the task text navigates there.
 * pri: "Urgent" | "High" | "Medium"
 */
export const ROLE_TASKS = {
  admin: [
    { id:"a1", text:"Al Reem Trading LLC (YD-03) CH-2012 returned Jan 2026 — RDSC notice period ends Mar 5", pri:"Urgent", nav:"courts"    },
    { id:"a2", text:"Al Rawabi Materials LLC (YD-15) CH-2047 returned Mar 3 — initiate bounce recovery",     pri:"Urgent", nav:"cheques"   },
    { id:"a3", text:"13 leases expire Mar 31 (A&S 1 & AR 3) — initiate renewal process",                    pri:"High",   nav:"renewals"  },
    { id:"a4", text:"Review pending owner transfer: Abdulrahman → Salem (A&S 1 Q4 2025 share)",             pri:"High",   nav:"transfers" },
    { id:"a5", text:"Deposit collected March cheques — CBD bank run before cutoff",                          pri:"Medium", nav:"deposits"  },
  ],
  leasing: [
    { id:"l1", text:"Collect 8 upcoming April 2026 cheques before lease expiry — confirm with tenants",      pri:"Urgent", nav:"collections" },
    { id:"l2", text:"Follow up Al Rawabi Materials bounce — re-issue CH-2047 or escalate",                   pri:"Urgent", nav:"collections" },
    { id:"l3", text:"Contact 5 renewal-pending industrial tenants (Group A) — lease ends Mar 31",            pri:"High",   nav:"renewals"    },
    { id:"l4", text:"Contact 4 renewal-pending residential tenants (SSL 6 Group A) — lease ends Mar 31",     pri:"High",   nav:"renewals"    },
    { id:"l5", text:"Submit daily collection handoff report by 17:00",                                       pri:"Medium", nav:"reports"     },
  ],
  accountant: [
    { id:"ac1", text:"CBD bank run — deposit collected March cheques (CBD ****1234 & CBD ****5678)",          pri:"Urgent", nav:"deposits"  },
    { id:"ac2", text:"SIB bank run — deposit 6 March-collected residential & commercial cheques",             pri:"Urgent", nav:"deposits"  },
    { id:"ac3", text:"Escalate Al Rawabi bounce CH-2047 — penalty AED 500 outstanding",                      pri:"High",   nav:"cheques"   },
    { id:"ac4", text:"Reconcile Jan–Feb cleared cheques against CBD & SIB statements",                       pri:"Medium", nav:"reports"   },
    { id:"ac5", text:"Prepare Q1 2026 income summary for owner distribution",                                 pri:"Medium", nav:"reports"   },
  ],
  manager: [
    { id:"m1", text:"RDSC: Al Reem Trading notice ends Mar 5 — proceed to file or grant extension",           pri:"Urgent", nav:"courts"    },
    { id:"m2", text:"Verify March collected cheques before deposit (CBD & SIB runs today)",                   pri:"Urgent", nav:"verify"    },
    { id:"m3", text:"Confirm transfer: Abdulrahman → Salem AED 75,000 (A&S 1 Q1 2026 share)",                pri:"High",   nav:"transfers" },
    { id:"m4", text:"Review renewal terms for 13 expiring industrial leases (Group A)",                       pri:"High",   nav:"renewals"  },
    { id:"m5", text:"Review 4 vacant units — target occupancy improvement before Q2 2026",                   pri:"Medium", nav:"units"     },
  ],
  owner: [
    { id:"o1", text:"Confirm receipt of AED 68,500 from Abdulrahman (A&S 1 Q4 2025 share)",                  pri:"Urgent", nav:"transfers" },
    { id:"o2", text:"AED 75,000 transfer pending from Abdulrahman — A&S 1 Q1 2026 distribution",             pri:"High",   nav:"transfers" },
    { id:"o3", text:"Review Q1 2026 income statement when available",                                         pri:"Medium", nav:"statements"},
    { id:"o4", text:"Al Reem Trading bounced cheque — court filing decision required",                        pri:"High",   nav:"courts"    },
  ],
};

export const COURTS = [
  {
    id: "ct1",
    tenant: "Al Reem Trading LLC",
    unit: "YD-03",
    property: "A&S 1 G.2198",
    type: "Rent Recovery",
    status: "Notice Sent",
    claimAED: 33600,
    noticeSent: "2026-02-18",
    canFile: "2026-03-05",
    notes: "15-day RDSC notice period ends Mar 5. Q4 Jan 2026 cheque CH-2012 returned unpaid (AED 32,000 + AED 1,600 VAT). Bounce fee AED 500 outstanding.",
  },
];
