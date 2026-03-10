# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start dev server (http://localhost:5173)
npm run build     # Production build → dist/
npm run preview   # Serve dist/ locally (http://localhost:4173)
```

No linter, no tests. Validate changes with `npm run build` — a clean build is the only CI check.

> **Do not open `dist/index.html` directly.** Vite builds use `type="module"` scripts; use `npm run preview` instead.

---

## Architecture

**Stack:** React 18 + Vite. No backend, no router library. All state persists to `localStorage` via `usePersisted()` in `AppContext.jsx`.

### Navigation

Navigation is pure React state — no URL routing. `NavCtx` holds `{ nav, setNav, navParam }`. Calling `setNav("contracts")` re-renders `Router.jsx` which maps nav strings to page components. `navParam` carries optional data (e.g. `{ openTenantId }`) to pre-open a drawer on the target page. Deep-linking and browser back/forward do not work by design.

### State (AppContext.jsx)

Single `AppCtx` holds everything. All collections use `usePersisted(key, seedFallback)` — first load uses seed data from `src/data/`; subsequent loads restore from `localStorage`. **Schema changes require manually clearing localStorage** — old stored data takes precedence over seed changes.

| State | localStorage key | Seed |
|---|---|---|
| `cheques` | `alwan_cheques` | `data/cheques.js` |
| `contracts` | `alwan_contracts` | `data/contracts.js` |
| `tenants` | `alwan_tenants` | `data/tenants.js` |
| `units` | `alwan_units` | `data/units.js` |
| `properties` | `alwan_properties` | `data/properties.js` |
| `transfers` | `alwan_transfers` | `data/transfers.js` |
| `owners` | `alwan_owners` | `data/owners.js` |
| `courts` | `alwan_courts` | `data/tasks.js` (COURTS) |
| `dynamicTasks` | `alwan_tasks` | `[]` |
| `maintenanceLogs` | `alwan_maint` | `{}` (keyed by propId) |
| `notices` | `alwan_notices` | `[]` |
| `vatReturns` | `alwan_vat` | `[]` |
| `expenses` | `alwan_expenses` | `[]` |
| `leads` | `alwan_leads` | `[]` |
| `comms` | `alwan_comms` | `{}` (keyed by tenantId) |
| `role` | `alwan_role` | `"admin"` |
| `ownerName` | `alwan_owner_name` | `""` |

### Data Model — Schema v3.0

Lease fields live on **contracts**, not tenants:

- **Tenant** (`data/tenants.js`): identity only — `id, name, type, phone, email, emiratesId, nationality, activeContractId`
- **Contract** (`data/contracts.js`): all lease terms — `leaseStart, leaseEnd, rent, unit, unitId, prop, propId, securityDeposit, depositStatus, depositDeductions, depositRefundedAmount, depositSettledAt, inspectionNotes, history[], status, contractNo, attestedAt, intent`

Use `getActiveContract(tenantId)` from context to get a tenant's current contract. **Never read lease or deposit fields from the tenant object** — they no longer exist there.

Deposit settlement fields (`depositStatus`, `depositDeductions`, `depositRefundedAmount`, `depositSettledAt`) also live on the contract. `FinancePage` and `SettleDepositDrawer` both read/write these via `updateContract`.

**Cheque schema** (`data/cheques.js`) — key fields beyond the obvious:

| Field | Set by | Purpose |
|---|---|---|
| `clearedAt` | `updateCheque()` auto-stamp on first `→ Cleared` transition | Displayed in Finance Collection "Cleared On" column |
| `monthRef` | `updateCheque()` auto-stamp alongside `clearedAt` | Receipt reference e.g. `RCP-202601-001` |
| `replacesId` | `ReplacementForm`, `PartialForm` | Links sub-cheque to its parent; controls hierarchical display in `ChequesTable` and excludes sub-cheques from N-of-M payment counter |

A one-time migration `useEffect` in `AppContext.jsx` backfills `clearedAt` from history text (`"Cleared — 5 Apr 2025"`) for records stored before the field existed. Seed data in `data/cheques.js` also has `clearedAt` pre-filled on all Cleared entries.

### Roles & Navigation

`admin`, `leasing`, `accountant`, `manager`, `owner`. Nav items per role are in `src/constants/navigation.js`. Contracts page is visible to admin/leasing/manager only (not accountant or owner).

Role is set via the Topbar dropdown and persisted as `alwan_role`. On role change, nav resets to `"dashboard"`.

### Multi-Owner Support

When `role === "owner"`, the Topbar renders an owner selector that sets `ownerName` in context. All owner-filtered views (`OwnerDashboard`, `ReportsPage`, `TransfersPage`) must read `ownerName` from context — **not** `currentRoleData?.user` or any split of it. `filterPropertiesForOwner()` does exact full-name match against `property.owners[].name`.

### CSS Variables

Defined in `src/styles/global.css`. Valid names:

- Surfaces: `--sf`, `--sf2`
- Border: `--bd`
- Text: `--tx`, `--tx2`, `--tx3`
- Accent: `--ac`, `--acb`

**Do not use** `--sf1`, `--br1`, `--tx1` — these are not defined.

### Business Rules (`src/utils/businessRules.js`)

Single source of truth for all domain logic. Key exports:
- `VALID_TRANSITIONS` — cheque status state machine; `canTransition(from, to)`
- `renewalUrgency(daysLeft)` — returns `"Urgent"/"High"/"Medium"/null` at 30/60/90 day thresholds
- `applyBounceReturn(cheque)` — increments bounce count, sets penalty (AED 500), triggers RDSC escalation task on 2nd bounce
- `calculateClearDistribution(amount, reservePct)` — splits cleared amount into reserve + owner payout
- `PERMISSIONS` / `can(role, permission)` — role permissions matrix
- `filterPropertiesForOwner(properties, ownerName)` / `getOwnerStake(property, ownerName)`

### Shared UI Components (`src/components/ui/Badge.jsx`)

- `Badge` — status badge (color driven by `src/constants/statusColors.js`)
- `SortTh` — sortable table header
- `StatCard` — dashboard stat card with icon, label, value, sub-label
- `VTog` — toggle button group
- `PriBadge` — priority badge
- `Alert` — inline alert strip

### Utility Functions

- `src/utils/format.js`: `fmt(n)` → `"AED 1,234"`, `pct(a,b)`, `fmtDate(d)`, `fmtTS()`
- `src/utils/dates.js`: `TODAY`, `daysUntil(dateStr)`, `addDays`, `addMonths`, `addYears`, `nextChequeNo(cheques)`
- `src/utils/hooks.js`: `useEscapeKey(callback)` — closes drawers on Escape

### Drawers Pattern

Drawers are rendered inline at the bottom of their parent page/component (not portals). They use `.ovl` (overlay) + `.drawer` CSS classes. Always include `useEscapeKey(onClose)` and an overlay `onClick={onClose}`.

**`ChequeDrawer`** has two tabs — "Cheque" (all existing detail + action forms) and "Contract" (contract summary + full cheque schedule for the unit). Footer actions only render on the Cheque tab. It accepts `cheque, role, paymentInfo, onClose, onUpdate` props.

**`ChequesTable`** renders sub-payments (cheques with `replacesId`) indented under their parent row with a `↳` prefix. The `paymentIndexMap` (N-of-M counter) excludes sub-cheques. Sub-rows are sorted by due date within each parent group.

**Inline drawer from `FinancePage`**: `FinancePage` renders `ChequeDrawer` directly via a `viewCheque` state rather than navigating away. It uses a local `computePaymentInfo(targetId, allCheques)` helper that mirrors the `ChequesTable` logic (filters out `replacesId` cheques). Do **not** call `setNav("cheques", ...)` from `FinancePage`.

### Lease Wizard (NewLeaseDrawer / RenewalLeaseDrawer)

Both are 3-step wizards: Step 1 = tenant info, Step 2 = contract terms + cheque schedule, Step 3 = attestation (Ejari contract number + cheque numbers). `handleCreate()` runs at end of Step 2 (creates tenant + contract with `status: "Pending"`), `handleAttest()` runs at end of Step 3 (sets `status: "Active"`, updates unit to Occupied, creates expense if attestation fee > 0).

### VAT & Cheque Amounts

Cheques have three amount fields:
- `amount` — base rent (used for owner share calculations: `amount * stake / 100`)
- `vatAmount` — VAT portion (0 if no VAT)
- `totalWithVat` — physical cheque amount (what tenant actually pays)

**Always display `totalWithVat || amount`** in any UI showing cheque amounts. Owner share calculations stay on `amount` (base rent) — VAT is government revenue, not owner income.

VAT modes on contracts:
- `vatMode: "included"` — each rent cheque embeds VAT (e.g. 26,250 = 25,000 rent + 1,250 VAT)
- `vatMode: "separate"` — rent cheques at base rent; one extra `isVatCheque: true` cheque for total VAT

**Grand total formula** (both modes): `scheduleTotal + vatAmt + (securityDeposit || 0)`

### Owner VAT Period Settings

Owners with a TRN have two extra fields for custom VAT quarter configuration:
- `vatPeriodStart` (int 1–12) — which month starts a quarter (default 1 = Jan)
- `vatSubmissionDays` (int 1–60) — days after quarter end before filing deadline (default 28)

Quarter key format: `"YYYY-MM"` (year + zero-padded start month of the quarter). Helper functions for this logic currently live in `FinancePage.jsx` (file-level): `ownerQuarterKey(dateStr, periodStart)`, `ownerQuarterLabel(qKey)`, `ownerQuarterDeadline(qKey, submissionDays)`, `ownerRecentQuarters(periodStart, count)`. **These are duplicated in OwnersPage.jsx as an inline IIFE** — planned extraction to `src/utils/quarters.js`.

### VAT Returns

`vatReturns` (persisted as `alwan_vat`) stores filed returns. Each entry: `{ id, ownerId, ownerName, trn, propNames[], period (YYYY-MM), vatCollected, vatFiled, ref, filedAt, status: "Filed" }`.

`FinancePage` renders the VAT Accounts section with clickable quarterly rows that expand to show cleared VAT cheques (`vatDrilldown` state). Filing triggers `exportVatStatement()` which downloads a `.txt` tax statement.

---

## Version Control & Restore Points

Git is initialized in this repo. Current restore point:
- **Tag:** `v1.0-restore-point` (commit `72805e1`)
- **To revert all files:** `git checkout v1.0-restore-point -- .`
- **Create new restore point:** `git add -A && git commit -m "message" && git tag vX.Y-description`

---

## Improvement Roadmap (Sequenced)

Planned improvements from the 3-agent audit. Implement in this order:

### Sprint 1 — Critical Fixes (no visual change)
1. **ID collision** — Replace all `Date.now()` with `crypto.randomUUID()` in: `NewOwnerDrawer.jsx`, `NewPropertyDrawer.jsx`, `NewLeaseDrawer.jsx`, `PartialForm.jsx`, `ReplacementForm.jsx`, `FileVatReturnDrawer.jsx`, `SettleDepositDrawer.jsx`, and anywhere else `_${Date.now()}` appears. Add duplicate-ID guard in `addCheque()`.
2. **canTransition() in context** — Call `canTransition(oldStatus, updated.status)` inside `updateCheque()` in `AppContext.jsx` before applying the update.
3. **Quarter logic extraction** — Move `ownerQuarterKey/Label/Deadline/RecentQuarters` from `FinancePage.jsx` to `src/utils/quarters.js`. Update `OwnersPage.jsx` IIFE to import from there.

### Sprint 2 — Architecture
4. **Split AppContext** — Extract `AuthContext` (role, ownerName, dark, collapsed), `FinanceContext` (cheques, transfers, vatReturns, expenses), `EntityContext` (properties, units, tenants, contracts, owners), `OperationsContext` (tasks, notices, leads, comms, courts, maintenanceLogs).
5. **Memoize computeStats()** — Wrap OwnersPage owner stats in `useMemo` keyed on `[owners, properties, units, cheques, transfers, maintenanceLogs]`.
6. **Config constants** — Move magic numbers (BOUNCE_FEE=500, RESERVE_PCT=5, GRACE_PERIOD=5, EJARI_DAYS=90) into `src/constants/config.js`.

### Sprint 3 — UI/UX
7. **Mobile badge counts** — Extract `getBadge()` logic from `Sidebar.jsx` and `BottomNav.jsx` into shared `useBadgeLogic()` hook. Show counts on mobile nav.
8. **Form validation CSS** — Add `.form-in.error`, `.form-error`, `.al-s` (success alert), required field indicator to `global.css`.
9. **Semantic color variables** — Add `--c-success`, `--c-success-bg`, `--c-error`, `--c-error-bg`, `--c-warning`, `--c-warning-bg` to CSS variables.

### Sprint 4 — Data Integrity
10. **localStorage error surfacing** — Surface `QuotaExceededError` and corrupt JSON as user-visible warnings. Add Export Data button.
11. **RBAC in context** — Pass `role` into context mutation functions; validate `can(role, permission)` before executing.
12. **VAT mode lock** — Prevent changing `vatMode` on a contract after its first cheque has been created.
