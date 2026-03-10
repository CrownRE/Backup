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
