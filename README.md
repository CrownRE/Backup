# Alwan — Property Management System
### Sharjah, UAE · Schema v3.0

---

## Quick Start

```bash
npm install
npm run dev
```

Open http://localhost:5173

---

## Project Structure

```
src/
├── main.jsx                  # Entry point
├── App.jsx                   # Root shell — no logic here
├── Router.jsx                # Maps nav IDs → components
│
├── context/
│   └── AppContext.jsx         # Global state: role, nav, dark, cheques, transfers
│
├── constants/
│   ├── roles.js               # ROLES array (id, label, user, icon)
│   ├── navigation.js          # NAV_ITEMS per role
│   └── statusColors.js        # Badge colors for light + dark mode
│
├── utils/
│   ├── format.js              # fmt(), pct(), fmtDate(), fmtTS()
│   ├── dates.js               # TODAY, WEEK_START/END, dStr(), isToday(), inWeek()
│   └── businessRules.js       # ALL BUSINESS RULES (see below)
│
├── data/
│   ├── cheques.js             # initCheques seed data
│   ├── properties.js          # PROPERTIES seed data
│   ├── tenants.js             # TENANTS seed data
│   ├── transfers.js           # initTransfers seed data
│   └── tasks.js               # ROLE_TASKS + COURTS seed data
│
├── components/
│   ├── layout/
│   │   ├── Sidebar.jsx        # Collapsible desktop sidebar
│   │   ├── Topbar.jsx         # Top bar with role switcher + theme toggle
│   │   └── BottomNav.jsx      # Mobile scrollable bottom nav
│   ├── ui/
│   │   └── Badge.jsx          # Badge, PriBadge, SortTh, VTog, StatCard, Alert
│   ├── tasks/
│   │   └── TasksWidget.jsx    # Daily tasks card — click text=navigate, click checkbox=done
│   ├── cheques/
│   │   ├── ChequeDrawer.jsx   # Full action drawer with all cheque operations
│   │   └── ChequesTable.jsx   # Sortable, filterable, day/week/all toggle
│   ├── renewals/
│   │   └── RenewalsTable.jsx  # Sortable by any column, soonest-first default
│   ├── transfers/
│   │   └── TransferModal.jsx  # Bank/cheque method + file upload
│   └── calendar/
│       └── CalendarView.jsx   # Day/Week/Month views + CSV export
│
├── dashboards/
│   ├── AdminDashboard.jsx
│   ├── LeasingDashboard.jsx
│   ├── AccountantDashboard.jsx
│   ├── ManagerDashboard.jsx
│   └── OwnerDashboard.jsx
│
├── pages/
│   ├── ChequesPage.jsx        # Wraps ChequesTable with page-specific config
│   ├── RenewalsPage.jsx
│   ├── TransfersPage.jsx
│   ├── CalendarPage.jsx
│   ├── CourtsPage.jsx
│   └── ReportsPage.jsx        # Placeholder — extend for P&L, statements
│
└── styles/
    └── global.css             # Full CSS: variables, layout, components, dark mode
```

---

## Business Rules (utils/businessRules.js)

| # | Rule | Enforced At |
|---|------|-------------|
| 1 | Undo restriction — only own last action | UI + API |
| 2 | Amendment note required | ChequeDrawer validation |
| 3 | Bounce escalation — 2nd bounce triggers RDSC task | applyBounceReturn() |
| 4 | Missing cheque alert (expected vs actual count) | checkMissingCheques() |
| 5 | Maintenance reserve deduction on clearance (5% default) | calculateClearDistribution() |
| 6 | Owner data isolation — RLS filter | filterPropertiesForOwner() |
| 7 | Conflict of interest — manager self-verification flagged | hasConflict() |
| 8 | Cheque status flow — valid transitions only | canTransition() |
| 9 | Penalty waiver — Manager only, once only | canWaivePenalty() |
| 10 | Transfer method validation — ref + slip required | validateTransfer() |
| 11 | Lease renewal urgency thresholds (30/60/90 days) | renewalUrgency() |
| 12 | Grace period (5 days) + overdue detection | pastGracePeriod() |
| 13 | Role permissions matrix | can(role, permission) |

---

## Cheque Status Flow

```
Upcoming → Collected → Deposited → Pending Verification → Cleared  (terminal)
                ↓                         ↓
             Amended                   Returned → Cash Paid  (terminal)
                ↓
          Cash Paid  (terminal)
```

---

## Roles & Permissions

| Action         | Admin | Leasing | Accountant | Manager | Owner |
|----------------|-------|---------|------------|---------|-------|
| Collect        | ✅    | ✅      | ❌         | ❌      | ❌    |
| Deposit        | ✅    | ❌      | ✅         | ❌      | ❌    |
| Amend          | ✅    | ✅      | ✅         | ❌      | ❌    |
| Clear          | ✅    | ❌      | ❌         | ✅      | ❌    |
| Mark Returned  | ✅    | ❌      | ✅         | ✅      | ❌    |
| Waive Penalty  | ✅    | ❌      | ❌         | ✅      | ❌    |
| Verify         | ✅    | ❌      | ❌         | ✅      | ❌    |

---

## Next Steps to Build

- [ ] Connect Supabase (PostgreSQL + RLS policies from schema v3.0)
- [ ] Real auth (Supabase Auth, map user → role)
- [ ] Owner statements page (monthly P&L per property)
- [ ] Maintenance reserve tracking UI
- [ ] Report builder (P&L, collection rate, occupancy trend)
- [ ] Push notifications (overdue, renewal reminders)
- [ ] PDF generation (lease renewals, receipts, court notices)
- [ ] Unit management (add/edit units, tenants per unit)
- [ ] Multi-language support (Arabic / English)
