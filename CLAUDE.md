# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start dev server (http://localhost:5173 — port auto-increments if in use)
npm run build     # Production build → dist/
npm run preview   # Serve dist/ locally (http://localhost:4173 — port auto-increments if in use)
```

No linter, no tests. Validate changes with `npm run build` — a clean build is the only CI check.

> **Do not open `dist/index.html` directly.** Vite builds use `type="module"` scripts; use `npm run preview` instead.

---

## Architecture

**Stack:** React 18 + Vite. No backend, no router library. All state persists to `localStorage` via `usePersisted()` in `src/context/contextUtils.js`.

### Navigation

Navigation is pure React state — no URL routing. `NavCtx` holds `{ nav, setNav, navParam }`. Calling `setNav("contracts")` re-renders `Router.jsx` which maps nav strings to page components. `navParam` carries optional data (e.g. `{ openTenantId }`) to pre-open a drawer on the target page.

### State / Contexts

`AppContext.jsx` bridges four sub-contexts into a flat namespace via `AppCtxBridge`. Read data using:
- `useApp()` — all state (cheques, contracts, tenants, units, properties, transfers, owners, courts, tasks, etc.)
- `useNav()` — `{ nav, setNav, navParam }`
- `useDark()` — dark mode boolean

| Context | Key state |
|---|---|
| `AppContext.jsx` | `role`, `dark`, `ownerName`, `collapsed` |
| `FinanceContext.jsx` | `cheques`, `transfers`, `vatReturns`, `expenses`, `dynamicTasks` |
| `EntityContext.jsx` | `properties`, `units`, `tenants`, `contracts`, `owners`, `maintenanceLogs`, `capitalContributions`, `developmentCharges`, `equityTransfers` |
| `OperationsContext.jsx` | `courts`, `notices`, `leads`, `comms` |

All collections use `usePersisted(key, seedFallback)` — first load uses seed data from `src/data/`; subsequent loads restore from `localStorage`. **Schema changes require bumping `SCHEMA_VERSION` in `src/context/contextUtils.js` — keys are stored with a version suffix (e.g. `alwan_cheques_v1.1`); legacy migration is handled automatically. **Current version: `1.1`**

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
| `capitalContributions` | `alwan_capital_contributions` | `data/capitalHistory.js` (CAPITAL_CONTRIBUTIONS) |
| `developmentCharges` | `alwan_development_charges` | `data/capitalHistory.js` (DEVELOPMENT_CHARGES) |
| `equityTransfers` | `alwan_equity_transfers` | `data/capitalHistory.js` (EQUITY_TRANSFERS) |

### Data Model — Schema v3.0

Lease fields live on **contracts**, not tenants:

- **Tenant** (`data/tenants.js`): identity only — `id, name, type, phone, email, emiratesId, nationality`
- **Contract** (`data/contracts.js`): all lease terms — `leaseStart, leaseEnd, rent, unit, unitId, prop, propId, securityDeposit, depositStatus, depositDeductions, depositRefundedAmount, depositSettledAt, inspectionNotes, history[], status, contractNo, attestedAt, intent`

Use `getActiveContract(tenantId)` from context to get a tenant's current contract (returns Active/Pending only). **Never read lease or deposit fields from the tenant object.**

**Cheque schema** — key fields beyond the obvious:

| Field | Set by | Purpose |
|---|---|---|
| `clearedAt` | `updateCheque()` auto-stamp on `→ Cleared` | Displayed in Finance Collection "Cleared On" column |
| `monthRef` | `updateCheque()` auto-stamp alongside `clearedAt` | Receipt reference e.g. `RCP-202601-001` |
| `replacesId` | `ReplacementForm`, `PartialForm` | Links sub-cheque to parent; controls hierarchical display in `ChequesTable`; excludes sub-cheques from N-of-M payment counter |
| `isDepositCheque` | Lease wizard Step 3 | Marks a cheque as a security deposit (not rent). Deposit cheques are tracked in `DepositsView` and excluded from collection % and owner statement calculations |
| `isVatCheque` | Lease wizard Step 3 (VAT `"separate"` mode only) | Marks a standalone VAT cheque. Excluded from rent calculations; included in VAT return reconciliation |

**Security deposit accounting rule:** Deposits are a **liability** (money owed back to the tenant). Every contract with `securityDeposit > 0` must have a corresponding cheque with `isDepositCheque: true`. The refund formula is enforced: `depositRefundedAmount = securityDeposit − sum(depositDeductions)`. Never use the deposit amount as operating income.

### Roles & Navigation

`admin`, `leasing`, `accountant`, `manager`, `owner`. Nav items per role are in `src/constants/navigation.js`. Role is set via the Topbar dropdown and persisted as `alwan_role`. On role change, nav resets to `"dashboard"`.

Use `usePermission()` from `src/hooks/usePermission.js` for all permission checks — returns a flat object of booleans (`canCreateLease`, `canTerminateContract`, `isAdmin`, etc.).

### Multi-Owner Support

When `role === "owner"`, the Topbar renders an owner selector that sets `ownerName` in context. All owner-filtered views must read `ownerName` from context. `filterPropertiesForOwner()` does exact full-name match against `property.owners[].name`.

**Ownership integrity rule:** `property.owners[]` stakes must always sum to exactly 100%. Validate this in any form that adds/edits/removes owners, and whenever an equity transfer is saved. When an equity transfer is recorded in `equityTransfers`, the corresponding `property.owners[].pct` values must be updated in the same operation and the incoming owner's `revenueStartDate` must be set to the transfer date.

---

## Business Rules (`src/utils/businessRules.js`)

Single source of truth for all domain logic. Key exports:

| Export | Purpose |
|---|---|
| `VALID_TRANSITIONS` / `canTransition(from, to)` | Cheque status state machine; enforced in `FinanceContext.updateCheque()` |
| `renewalUrgency(daysLeft)` | Returns `"Urgent"/"High"/"Medium"/null` at 30/60/90 day thresholds |
| `urgencyColor(days)` | CSS color string for days-remaining (uses same thresholds) |
| `applyBounceReturn(cheque)` | Increments bounce count, sets AED 500 penalty, triggers RDSC task on 2nd bounce |
| `calculateClearDistribution(amount, reservePct)` | Splits cleared amount into reserve + owner payout. `reservePct` comes from `property.maintenanceReservePct` (default 5%). **Do not use cleared `totalWithVat` here — always use `amount` (base rent) so VAT is excluded from reserve and owner share calculations** |
| `canChangeVatMode(contract, cheques)` | Blocks VAT mode change after cheques exist for a contract |
| `canReactivateContract(contract, contracts, units)` | Guards reactivation: unit must be Vacant with no conflicting active contract |
| `validateOwnershipTotal(owners)` | Returns `{ ok, reason }` — owners[] must sum to exactly 100%. Call before saving any property or equity transfer |
| `PERMISSIONS` / `can(role, permission)` | Role permissions matrix |
| `filterPropertiesForOwner(properties, ownerName)` / `getOwnerStake(property, ownerName, asOfDate)` | Owner-scoped property access. `asOfDate` (YYYY-MM) respects `revenueStartDate` — returns 0% if owner not yet eligible for that month |

---

## Utility Functions

- **`src/utils/format.js`**: `fmt(n)` → `"AED 1,234"`, `pct(a,b)`, `fmtDate(d)`, `fmtTS()`, `pctColor(p)`, `pctBg(p)` (collection % colors)
- **`src/utils/dates.js`**: `TODAY`, `daysUntil`, `addDays/Months/Years`, `nextChequeNo(cheques)`, `dailyPeriods`, `weeklyPeriods`, `monthlyPeriods`, `yearlyPeriods`, `rollingMonths`
- **`src/utils/cheques.js`**: `buildChequeHierarchy(cheques)` → `{ subsByParent, rootItems }`, `computePaymentInfo(targetId, allCheques)` → `{ idx, total }`
- **`src/utils/quarters.js`**: `ownerQuarterKey`, `ownerQuarterLabel`, `ownerQuarterDeadline`, `ownerRecentQuarters`
- **`src/hooks/usePermission.js`**: `usePermission()` — flat permissions object for current role, memoized on `[role]`
- **`src/hooks/useBadgeCounts.js`**: `useBadgeCounts()` — pre-computed sidebar badge counts

---

## Shared UI Components

### Layout
- **`src/components/layout/Drawer.jsx`** — shared drawer wrapper. Handles overlay, header, close button, escape key. Props: `title`, `onClose`, `children`, `footer`, `headerExtra` (rendered between header and body — used for step tabs in wizards). **Do not manually add overlay/escape key in drawers that use this.**
- **`src/components/cheques/ActionFormShell.jsx`** — shared container for cheque action forms. Props: `title`, `error`, `onBack`, `saveButton` (the varying save button element), `children`.

### Filters (`src/components/filters/`)
- **`PropertyFilter`** — property `<select>`. Props: `properties, value, onChange, valueKey` (default `"name"`, use `"id"` for ID-based filters), `style`.
- **`OwnerFilter`** — owner `<select>`. Props: `owners, value, onChange, style`.
- **`StatusButtonGroup`** — row of toggle buttons. Props: `options, value, onChange, style, buttonStyle`. Use `value="All"` as the sentinel for "show all".

### Badges & Status
- **`src/components/ui/Badge.jsx`**: `Badge` (status badge), `SortTh`, `VTog`, `PriBadge`, `EmptyState`
- **`src/constants/statusColors.js`**: `getStatusColor(status, dark)` — covers all statuses including `"Terminated"` (purple) and `"Expired"` (gray). Fallback is `"Upcoming"` (blue).

### Leases
- **`src/components/leases/VatBlock.jsx`** — shared VAT toggle + mode selector. Props: `vatEnabled, setVatEnabled, totalRent, vatAmt, vatMode, setVatMode, isLocked` (renewal = true, disables buttons), `showAutoHint` (new lease = true).
- **`src/components/leases/ReactivateContractDrawer.jsx`** — undo contract termination. Restores contract to Active and unit to Occupied. Uses `canReactivateContract()` guard.

### Tenants
- **`src/components/tenants/TenantDrawer.jsx`** — tenant detail drawer with tabs: Details, Cheques (hierarchical), Contracts, Comms (log form).

---

## CSS

CSS variables in `src/styles/global.css`. Valid names:
- Surfaces: `--sf`, `--sf2` | Border: `--bd` | Text: `--tx`, `--tx2`, `--tx3` | Accent: `--ac`, `--acb`
- **Do not use** `--sf1`, `--br1`, `--tx1` — not defined.

Utility classes: `.flex-row` (flex + align-items:center + gap:8px), `.flex-wrap` (flex-wrap:wrap), `.flex-between` (flex + justify-content:space-between + gap:8px).

Existing classes to use instead of repeating inline styles: `.info-row`, `.info-lb`, `.info-vl` (label-value rows), `.sect-hd` (section headings), `.card`, `.card-h`, `.al`, `.al-r` (alerts).

---

## Drawers Pattern

Drawers use the shared `Drawer` component from `src/components/layout/Drawer.jsx`. Escape key and overlay click are handled internally — do not add `useEscapeKey` or `.ovl` manually in drawer components. `Drawer` renders via `createPortal` into the `.ct` container — do not wrap it in another portal or manage overlay DOM manually.

**`ChequeDrawer`** — two tabs: "Cheque" (detail + action forms) and "Contract" (contract summary + full cheque schedule). Accepts `cheque, role, paymentInfo, onClose, onUpdate`.

**`ChequesTable`** — renders sub-payments (cheques with `replacesId`) indented under their parent. Uses `buildChequeHierarchy()` from `src/utils/cheques.js`.

---

## Lease Wizard (NewLeaseDrawer / RenewalLeaseDrawer)

Both are 3-step wizards using `headerExtra` prop of `Drawer` for step tabs. Step 1 = tenant info, Step 2 = contract terms + cheque schedule, Step 3 = attestation. `handleCreate()` runs at end of Step 2 (creates tenant + contract with `status: "Pending"`), `handleAttest()` runs at end of Step 3 (sets `status: "Active"`, updates unit to Occupied).

**Attestation rule:** `contractNo` and `attestedAt` are **required** before a contract becomes Active. Both fields must be non-empty in `handleAttest()` — a contract without these is unenforceable under UAE law (Ejari registration). Do not allow `handleAttest()` to proceed if `contractNo` is blank. `contractNo` is also validated for uniqueness against all existing contracts before activation.

---

## Capital History (`src/pages/finance/CapitalHistoryPage.jsx`)

Tracks three types of capital events per property, stored in `EntityContext`:

| Type | State key | Purpose |
|---|---|---|
| Capital Contributions | `capitalContributions` | Owner cash injections into a property |
| Development Charges | `developmentCharges` | Costs charged against the property |
| Equity Transfers | `equityTransfers` | Ownership stake changes between owners |

All three are seeded from `src/data/capitalHistory.js` and persisted with versioned localStorage keys.

---

## Finance Sub-Views

`src/pages/finance/` contains sub-views rendered within the Finance page:

- **`ArrearsView.jsx`** — outstanding rent arrears across all properties
- **`VatView.jsx`** — VAT return filing and tracking
- **`DepositsView.jsx`** — security deposit status and reconciliation
- **`OwnerStatementsPage.jsx`** — owner-scoped quarterly statements; uses `filterPropertiesForOwner()` and `ownerRecentQuarters()`

---

## VAT & Cheque Amounts

Cheques have three amount fields:
- `amount` — base rent (used for owner share calculations)
- `vatAmount` — VAT portion (0 if no VAT)
- `totalWithVat` — physical cheque amount (what tenant pays)

**Always display `totalWithVat || amount`** in UI. Owner share calculations stay on `amount`.

VAT modes: `"included"` (VAT embedded in each cheque) | `"separate"` (extra `isVatCheque: true` cheque for total VAT). `canChangeVatMode()` blocks changing mode after cheques exist.

---

## Owner Statements & Transfers

Owner statements (`src/utils/statements.js` — `generateOwnerStatement()`) calculate per-property per-month:

1. **Gross Rent** = sum of `amount` (not `totalWithVat`) from cleared cheques in month
2. **Management Fee** = Gross Rent × `managementFeePct` (per-property, default 5%)
3. **Maintenance Reserve** = Gross Rent × `maintenanceReservePct` (per-property, default 5%)
4. **Expenses** = non-reserve `expenses[]` entries for that property/month
5. **Development Charges** = `developmentCharges[]` entries for that property/month (must be included alongside expenses)
6. **Net Owner Share** = (Gross Rent − all deductions) × `getOwnerStake(property, ownerName, month)`

**Transfer reconciliation rule:** A transfer record's `amount` must equal the owner's statement net for the corresponding period. Always store `relatedPeriod` (YYYY-MM) on the transfer record so the reconciliation can be verified. Discrepancies between statement net and transfer amount must be visible in the Transfers view.

**VAT return reconciliation rule:** `vatFiled` in a return record must equal `sum(vatAmount)` of all cleared cheques for that owner's properties in the VAT quarter. VatView must show this variance before allowing submission.

---

## Known Accounting Gaps (To Be Fixed)

Document of intentionally incomplete features identified by finance audit — do not work around these, fix them properly:

| ID | Area | Issue | Planned Fix |
|---|---|---|---|
| ~~**C1**~~ | ~~Contracts~~ | ~~All seed contracts have `contractNo: ""` and `attestedAt: null`~~ | **FIXED** — All 52 contracts now have `contractNo` (EJR format) and `attestedAt` (3 days before leaseStart) |
| ~~**C2**~~ | ~~Deposits~~ | ~~302,000 AED in security deposits exist only on `contract.securityDeposit` — no cheque records~~ | **FIXED** — 52 `isDeposit: true` cheque records added to `cheques.js` (DEP-001…DEP-052); status Collected, vatAmount 0, linked via `contractId` |
| ~~**C3**~~ | ~~Equity~~ | ~~`equityTransfers` records ownership changes but `property.owners[].pct` is never updated~~ | **FIXED** — `transferEquity()` now validates with `validateEquityTransfer()` + `validateOwnershipTotal()` before mutating; returns `{ ok, reason }`; seed data corrected (p1 now 60%/40% reflecting et1 gift) |
| ~~**H1**~~ | ~~Transfers~~ | ~~Transfer amount not validated against owner statement net~~ | **FIXED** — `relatedPeriod` (YYYY-MM) added to transfer schema + seed data; `TransfersPage` computes statement net via `generateOwnerStatement()` and shows variance (green ✓ Reconciled / red overpaid/underpaid); `TransferModal` has a Statement Period field |
| ~~**H2**~~ | ~~VAT~~ | ~~`vatReturns` is empty; no reconciliation between `vatAmount` totals and filed amounts~~ | **FIXED** — `VatView` shows Overdue badge (red) when deadline past and unfiled; shows Filed·Variance badge when `vatFiled ≠ vatCollected`; `FileVatReturnDrawer` shows live reconciliation indicator and requires double-confirm before filing with a variance |
| ~~**H3**~~ | ~~Renewals~~ | ~~ct1–ct5 have manual "Renewal pending" history entries but were never processed via wizard~~ | **FIXED** — ct1, ct2, ct3, ct5 marked Expired in seed data; ct53–ct56 added as Pending renewal contracts (2026-04-01 to 2027-03-31) with 16 new cheques CH-2209–CH-2224; SCHEMA_VERSION bumped to 1.1 |
| ~~**H4**~~ | ~~Ownership~~ | ~~No validation that `property.owners[]` stakes sum to 100%~~ | **FIXED** — Already enforced in `NewPropertyDrawer` (line 75) and `EditPropertyDrawer` (line 133) with inline `totalPct` check; `validateOwnershipTotal()` in businessRules.js guards equity transfers |
| ~~**M2**~~ | ~~State machine~~ | ~~`Verified → Cleared` bypasses bank float; no deposit vs clearance date distinction~~ | **FIXED** — `updateCheque()` auto-stamps `depositDate: TODAY` on `→ Deposited` transition (matching existing `clearedAt` stamp on `→ Cleared`); seed c12 and c47 backfilled with `depositDate` |
| ~~**M3**~~ | ~~Replacement cheques~~ | ~~c12 (CH-2012) and c47 (CH-2047) returned, no replacement linked~~ | **FIXED** — c12 and c47 marked `Replaced`; c225 (CH-2225) added as replacement for c12 with `replacesId:"c12"`; c226 (CH-2226) added for c47 with `replacesId:"c47"`; both status Collected |
| ~~**M4**~~ | ~~Expenses~~ | ~~No `vendor` or `invoiceRef` on expense records~~ | **FIXED** — `invoiceRef` field added to `MaintenanceDrawer` form and `logMaintenance` call (`provider` field already covers vendor) |
| ~~**M5**~~ | ~~Statements~~ | ~~Development charges not included in `generateOwnerStatement()` deductions~~ | **FIXED** — `generateOwnerStatement()` now accepts `developmentCharges` in data, filters by `propertyId` + month, appends to `allNonReserveExpenses`; `OwnerStatementsPage` and `TransfersPage` both pass `developmentCharges` |
| ~~**M6**~~ | ~~ID format~~ | ~~Seed uses sequential IDs (`u01`, `ct1`), UI creates UUIDs~~ | **ACCEPTED** — Mixed state is intentional: seed/legacy records keep sequential IDs as stable references; new runtime records use `crypto.randomUUID()`. No migration needed. |

---

## Role Workflow Rules (Enforced)

The following rules were identified via a full role-by-role audit and are now enforced in code. Do not remove or soften these guards.

### Access Control
- **Route guards** (`src/Router.jsx`) — `ROLE_NAV` whitelist per role. Any nav string not in the role's allowed set redirects to that role's dashboard. `admin` has no restriction. `owner` is limited to: `dashboard, properties, transfers, calendar, statements`.
- **Owner data isolation** (`src/pages/TransfersPage.jsx`) — when `role === "owner"` and `ownerName` is empty, the transfer list is always `[]`. Never fall through to show all transfers.
- **Owner `canClear` permission** (`src/utils/businessRules.js`) — set to `true` for the `owner` role. This allows "Confirm Receipt" in `OwnerDashboard` to actually save. Owner confirmation routes through `updateCheque()` with `status: "Cleared"`.

### Cheque Actions
- **Conflict-of-interest hard block** (`src/components/cheques/ChequeDrawer/useChequeActions.js`) — if `hasConflict(cheque, role)` is true, `verify` and `clear` actions return an error immediately. The manager cannot approve cheques on properties where they are the account holder. There is no "flag and continue" path.
- **Confirm dialogs for financial transitions** (`src/components/cheques/ChequeDrawer/ChequeActions.jsx`) — Verify and Clear buttons use `confirmThen()` → `ConfirmModal` before calling `onAction`. Return already uses a multi-field inline form. Do not add direct `onClick → onAction` for these actions.
- **Waiver justification required** (`src/components/cheques/ChequeDrawer/useChequeActions.js`, `ChequeActions.jsx`) — "Waive Penalty" opens an inline form requiring a reason (Tenant Dispute / Goodwill Gesture / Processing Error / Other). `buildUpdates("waive")` returns an error if `waiveReason` is empty. The reason is included in the history entry.

### Contract Lifecycle
- **Termination pre-flight** (`src/components/leases/TerminateContractDrawer.jsx`) — `handleRequestTerminate()` blocks termination if: (a) `securityDeposit > 0` and `depositStatus !== "Settled"`, or (b) any cheque for the contract is not in a terminal state (`Cleared`, `Returned`, `Cash Paid`, `Replaced`).
- **Unit occupancy check on new lease** (`src/components/leases/NewLeaseDrawer.jsx`) — `validateStep2()` checks the selected unit's `status === "Vacant"` before proceeding. Shows an error if already Occupied or in any other non-vacant state.
- **Rent freeze hard block on renewal** (`src/components/leases/RenewalLeaseDrawer.jsx`) — "Create Renewal" button is disabled when `rentFreezeTo >= leaseStart && proposedRent > contract.rent`. The freeze warning is not advisory-only.
- **Contract number uniqueness** (`src/components/leases/NewLeaseDrawer.jsx`) — `handleAttest()` checks that `contractNo` is not already used by another contract before activating. Excludes the in-progress contract's own ID from the check.

### Renewals
- **Notice is mandatory before renewal** (`src/components/renewals/RenewalsTable.jsx`) — the soft-warning modal when no notice has been sent does **not** have a "Proceed Anyway" button. The only options are "Send Notice First" or "Cancel". Do not re-add a bypass path.

### Maintenance & Properties
- **Maintenance logs are editable** (`src/pages/MaintenancePage.jsx`) — clicking a log row opens an edit drawer. `updateMaintenanceLog(propId, updatedLog)` is exposed from `EntityContext` for this purpose.
- **Property delete cascade check** (`src/pages/PropertiesPage.jsx`) — delete is blocked (hard alert, no delete) if the property has any maintenance logs or any capital records (`capitalContributions`, `developmentCharges`, `equityTransfers`). The existing unit/contract check also remains.
- **Live courts data in ManagerDashboard** (`src/dashboards/ManagerDashboard.jsx`) — courts section reads from `useApp().courts`, not the static `COURTS` seed import. Do not re-introduce the static import.

### Owner Dashboard
- **Disputed cheques are locked** (`src/dashboards/OwnerDashboard.jsx`) — when `isDisputed` is true, the Confirm/Dispute buttons are hidden and replaced with a status message. An owner cannot confirm or re-dispute an already-disputed cheque.
- **Verified cheques shown as a stat card** — `awaitingAmount` sums `status === "Verified"` cheques weighted by ownership stake. Displayed as a conditional stat card.
- **Revenue start date shown on property cards** — `ownerEntry.revenueStartDate` is displayed beneath the property bank when present.

### Admin Dashboard
- **Expiring leases stat card** (`src/dashboards/AdminDashboard.jsx`) — `expiringCount` counts Active contracts with `daysUntil(leaseEnd) <= 30`. Shown as a conditional stat card. Uses `daysUntil` from `src/utils/dates.js`.

### Bulk Operations
- **Bulk deposit result feedback** (`src/components/cheques/ChequesTable.jsx`) — `handleBulkDeposit()` uses try/catch per cheque and collects results into `bulkResult` state. A dismissible banner shows "X deposited · Y failed: [cheque numbers]" after the loop. Silent partial failures are not acceptable.

---

## Version Control

Git is initialized. Restore point tag: `v1.0-restore-point` (commit `72805e1`).
- **To revert all files:** `git checkout v1.0-restore-point -- .`
- **Create new restore point:** `git add -A && git commit -m "message" && git tag vX.Y-description`
