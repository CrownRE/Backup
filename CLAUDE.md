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
| `EntityContext.jsx` | `properties`, `units`, `tenants`, `contracts`, `owners`, `maintenanceLogs` |
| `OperationsContext.jsx` | `courts`, `notices`, `leads`, `comms` |

All collections use `usePersisted(key, seedFallback)` — first load uses seed data from `src/data/`; subsequent loads restore from `localStorage`. **Schema changes require manually clearing localStorage.**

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

- **Tenant** (`data/tenants.js`): identity only — `id, name, type, phone, email, emiratesId, nationality`
- **Contract** (`data/contracts.js`): all lease terms — `leaseStart, leaseEnd, rent, unit, unitId, prop, propId, securityDeposit, depositStatus, depositDeductions, depositRefundedAmount, depositSettledAt, inspectionNotes, history[], status, contractNo, attestedAt, intent`

Use `getActiveContract(tenantId)` from context to get a tenant's current contract (returns Active/Pending only). **Never read lease or deposit fields from the tenant object.**

**Cheque schema** — key fields beyond the obvious:

| Field | Set by | Purpose |
|---|---|---|
| `clearedAt` | `updateCheque()` auto-stamp on `→ Cleared` | Displayed in Finance Collection "Cleared On" column |
| `monthRef` | `updateCheque()` auto-stamp alongside `clearedAt` | Receipt reference e.g. `RCP-202601-001` |
| `replacesId` | `ReplacementForm`, `PartialForm` | Links sub-cheque to parent; controls hierarchical display in `ChequesTable`; excludes sub-cheques from N-of-M payment counter |

### Roles & Navigation

`admin`, `leasing`, `accountant`, `manager`, `owner`. Nav items per role are in `src/constants/navigation.js`. Role is set via the Topbar dropdown and persisted as `alwan_role`. On role change, nav resets to `"dashboard"`.

Use `usePermission()` from `src/hooks/usePermission.js` for all permission checks — returns a flat object of booleans (`canCreateLease`, `canTerminateContract`, `isAdmin`, etc.).

### Multi-Owner Support

When `role === "owner"`, the Topbar renders an owner selector that sets `ownerName` in context. All owner-filtered views must read `ownerName` from context. `filterPropertiesForOwner()` does exact full-name match against `property.owners[].name`.

---

## Business Rules (`src/utils/businessRules.js`)

Single source of truth for all domain logic. Key exports:

| Export | Purpose |
|---|---|
| `VALID_TRANSITIONS` / `canTransition(from, to)` | Cheque status state machine; enforced in `FinanceContext.updateCheque()` |
| `renewalUrgency(daysLeft)` | Returns `"Urgent"/"High"/"Medium"/null` at 30/60/90 day thresholds |
| `urgencyColor(days)` | CSS color string for days-remaining (uses same thresholds) |
| `applyBounceReturn(cheque)` | Increments bounce count, sets AED 500 penalty, triggers RDSC task on 2nd bounce |
| `calculateClearDistribution(amount, reservePct)` | Splits cleared amount into reserve + owner payout |
| `canChangeVatMode(contract, cheques)` | Blocks VAT mode change after cheques exist for a contract |
| `canReactivateContract(contract, contracts, units)` | Guards reactivation: unit must be Vacant with no conflicting active contract |
| `PERMISSIONS` / `can(role, permission)` | Role permissions matrix |
| `filterPropertiesForOwner(properties, ownerName)` / `getOwnerStake(property, ownerName)` | Owner-scoped property access |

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

Drawers use the shared `Drawer` component from `src/components/layout/Drawer.jsx`. Escape key and overlay click are handled internally — do not add `useEscapeKey` or `.ovl` manually in drawer components. Drawers are rendered inline at the bottom of their parent page/component (not portals).

**`ChequeDrawer`** — two tabs: "Cheque" (detail + action forms) and "Contract" (contract summary + full cheque schedule). Accepts `cheque, role, paymentInfo, onClose, onUpdate`.

**`ChequesTable`** — renders sub-payments (cheques with `replacesId`) indented under their parent. Uses `buildChequeHierarchy()` from `src/utils/cheques.js`.

---

## Lease Wizard (NewLeaseDrawer / RenewalLeaseDrawer)

Both are 3-step wizards using `headerExtra` prop of `Drawer` for step tabs. Step 1 = tenant info, Step 2 = contract terms + cheque schedule, Step 3 = attestation. `handleCreate()` runs at end of Step 2 (creates tenant + contract with `status: "Pending"`), `handleAttest()` runs at end of Step 3 (sets `status: "Active"`, updates unit to Occupied).

---

## VAT & Cheque Amounts

Cheques have three amount fields:
- `amount` — base rent (used for owner share calculations)
- `vatAmount` — VAT portion (0 if no VAT)
- `totalWithVat` — physical cheque amount (what tenant pays)

**Always display `totalWithVat || amount`** in UI. Owner share calculations stay on `amount`.

VAT modes: `"included"` (VAT embedded in each cheque) | `"separate"` (extra `isVatCheque: true` cheque for total VAT). `canChangeVatMode()` blocks changing mode after cheques exist.

---

## Version Control

Git is initialized. Restore point tag: `v1.0-restore-point` (commit `72805e1`).
- **To revert all files:** `git checkout v1.0-restore-point -- .`
- **Create new restore point:** `git add -A && git commit -m "message" && git tag vX.Y-description`
