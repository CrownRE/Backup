/**
 * ═══════════════════════════════════════════════════════════════════
 * ALWAN — BUSINESS RULES ENGINE  (Schema v3.0)
 * ═══════════════════════════════════════════════════════════════════
 *
 * All rules enforced here mirror the PostgreSQL schema constraints.
 * This file is the single source of truth for business logic.
 * Each rule function returns { ok: boolean, reason?: string }.
 * ═══════════════════════════════════════════════════════════════════
 */

import { fmt }   from "./format";
import { TODAY } from "./dates";

// ─────────────────────────────────────────────────────────────────
// RULE 1 — UNDO RESTRICTION
// A user can only undo their OWN last action, unless they are Admin.
// ─────────────────────────────────────────────────────────────────
export function canUndo(history, currentUserId, currentRole) {
  if (currentRole === "admin") return { ok: true };
  if (!history || history.length === 0) return { ok: false, reason: "No history to undo." };
  const last = history[history.length - 1];
  if (last.userId !== currentUserId) {
    return { ok: false, reason: `Last action was by ${last.userName}. You can only undo your own actions.` };
  }
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────
// RULE 2 — AMENDMENT NOTE REQUIREMENT
// When an Accountant amends a cheque amount or payment method,
// amendment_note must be non-empty. Enforced at API layer.
// ─────────────────────────────────────────────────────────────────
export function validateAmendment({ role, note, newDate, originalDate }) {
  if (!["admin", "accountant", "leasing"].includes(role)) {
    return { ok: false, reason: "Only Admin, Accountant, or Leasing can amend cheques." };
  }
  if (!note || note.trim().length === 0) {
    return { ok: false, reason: "Amendment note is required — explain the reason for the change." };
  }
  if (!newDate) {
    return { ok: false, reason: "New due date is required." };
  }
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────
// RULE 3 — BOUNCE ESCALATION FLOW
// On 2nd bounce (bounce_count >= 2):
//   → auto-create RDSC Legal Notice task
//   → set escalation_triggered = true
//   → tenant flagged for legal proceedings
// ─────────────────────────────────────────────────────────────────
export const BOUNCE_FEE = 500; // AED — standard bounce fee

export function applyBounceReturn(cheque) {
  const newBounceCount = (cheque.bounceCount || 0) + 1;
  const escalation = newBounceCount >= 2;
  return {
    ...cheque,
    status: "Returned",
    bounceCount: newBounceCount,
    penalty: BOUNCE_FEE,
    penaltyWaived: false,
    escalationTriggered: escalation,
    autoTask: escalation
      ? {
          type: "Legal Notice",
          desc: `RDSC Legal Notice — ${cheque.tenant} has ${newBounceCount} returned cheques.`,
          priority: "Urgent",
        }
      : null,
  };
}

// ─────────────────────────────────────────────────────────────────
// RULE 4 — MISSING CHEQUE ALERT
// Daily cron: expected_cheque_count = payment_frequency × lease_years
// Alert fires when actual cheque count < expected_cheque_count.
// NOTE: This is evaluated server-side daily. Frontend just displays.
// ─────────────────────────────────────────────────────────────────
export function checkMissingCheques(tenant, actualChequeCount) {
  const expectedCount = tenant.expectedChequeCount;
  if (actualChequeCount < expectedCount) {
    return {
      alert: true,
      message: `${tenant.name}: ${expectedCount - actualChequeCount} cheque(s) missing. Expected ${expectedCount}, have ${actualChequeCount}.`,
    };
  }
  return { alert: false };
}

// ─────────────────────────────────────────────────────────────────
// RULE 5 — MAINTENANCE RESERVE DEDUCTION SEQUENCE
// When a cheque clears:
//   1. Withhold reserve_pct (default 5%) → add to maintenance_reserve_balance
//   2. Remainder → owner distribution
// When maintenance is paid:
//   a. If paid_from_reserve → deduct from maintenance_reserve_balance
//   b. If not → create expense financial_record → allocate to owners
// ─────────────────────────────────────────────────────────────────
export const DEFAULT_RESERVE_PCT = 5;

export function calculateClearDistribution(amount, reservePct = DEFAULT_RESERVE_PCT) {
  const reserve = Math.round(amount * (reservePct / 100));
  const ownerAmount = amount - reserve;
  return { reserve, ownerAmount };
}

// ─────────────────────────────────────────────────────────────────
// RULE 6 — OWNER DATA ISOLATION (RLS)
// Owners may only see properties where they hold an ownership stake.
// Enforced at: PostgreSQL RLS + API middleware.
// Frontend: filter by currentUser.name in owners[] array.
// ─────────────────────────────────────────────────────────────────
export function filterPropertiesForOwner(properties, ownerName) {
  return properties.filter((p) => p.owners.some((o) => o.name === ownerName));
}

export function getOwnerStake(property, ownerName, asOfDate = null) {
  const stake = property.owners.find((o) => o.name === ownerName);
  if (!stake) return 0;
  
  // If no date specified, return current stake
  if (!asOfDate) return stake.pct;
  
  // Check if owner has a revenue start date
  // If asOfDate is before revenueStartDate, owner gets 0% (not eligible yet)
  // If asOfDate is on/after revenueStartDate, owner gets their stake %
  if (stake.revenueStartDate) {
    const revenueStart = new Date(stake.revenueStartDate);
    const checkDate = new Date(asOfDate);
    
    // If checking a specific month (YYYY-MM format), treat as end of month
    // or if checking a full date, compare directly
    if (asOfDate.length === 7) { // YYYY-MM format
      const [year, month] = asOfDate.split('-');
      const monthEnd = new Date(parseInt(year), parseInt(month), 0); // Last day of month
      if (monthEnd < revenueStart) {
        return 0; // Entire month is before revenue start
      }
    } else {
      if (checkDate < revenueStart) {
        return 0; // Date is before revenue start
      }
    }
  }
  
  return stake.pct;
}

// ─────────────────────────────────────────────────────────────────
// RULE 7 — CONFLICT OF INTEREST + BANK ACCOUNT REPRESENTATIVES
//
// accountHolder: the signatory for the bank account.
//   → If they verify/clear a cheque on their own account, it is
//     flagged as a conflict of interest for Admin audit review.
//
// representative: the designated operational person who handles
//   physical deposits, bank runs, and return processing for that
//   account. They receive bounce tasks automatically.
// ─────────────────────────────────────────────────────────────────
export const BANK_ACCOUNT_REPS = {
  "ENBD ****4521": {
    accountHolder: { roleId: "manager",    name: "Omar Al-Nasser"  },
    representative: { roleId: "accountant", name: "Ahmed Al-Sayed" },
  },
  "ADCB ****7789": {
    accountHolder: { roleId: "manager",    name: "Omar Al-Nasser"  },
    representative: { roleId: "accountant", name: "Ahmed Al-Sayed" },
  },
  "FAB ****3344": {
    accountHolder: { roleId: "manager",    name: "Omar Al-Nasser"  },
    representative: { roleId: "accountant", name: "Ahmed Al-Sayed" },
  },
};

// Kept for backward compat — derived from BANK_ACCOUNT_REPS
export const MANAGER_BANK_ACCOUNTS = Object.keys(BANK_ACCOUNT_REPS);

export function getBankRep(bankAccount) {
  return BANK_ACCOUNT_REPS[bankAccount] || null;
}

export function hasConflict(cheque, role) {
  if (role !== "manager") return false;
  const rep = BANK_ACCOUNT_REPS[cheque.bank];
  return rep?.accountHolder?.roleId === "manager";
}

export function conflictWarning(property) {
  const rep = BANK_ACCOUNT_REPS[property.bank];
  if (rep?.accountHolder?.roleId === "manager") {
    return `Conflict: ${rep.accountHolder.name} is the account holder for ${property.bank}. Verifications on this property are flagged for Admin audit review.`;
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────
// RULE 8 — CHEQUE STATUS FLOW (valid transitions)
// ─────────────────────────────────────────────────────────────────
export const VALID_TRANSITIONS = {
  Upcoming:             ["Collected", "Amended", "Cash Paid", "Given Notice", "Voided"],
  "Replacement Chq":    ["Collected", "Amended", "Cash Paid", "Given Notice", "Voided"],
  "Given Notice":       ["Collected", "Cash Paid"],
  Collected:            ["Deposited", "Amended", "Cash Paid", "Voided"],
  Deposited:            ["Pending Verification", "Verified", "Returned"],
  "Pending Verification": ["Verified", "Cleared", "Returned"],
  Verified:             ["Cleared", "Returned"], // manager approved → cleared; or returned if bank bounces after verification
  Returned:             ["Cash Paid", "Replaced", "Partial Paid"],
  Replaced:             [],                     // terminal state — replacement cheque issued
  "Partial Paid":       [],                     // terminal state — partial collected, balance cheque issued
  Cleared:              [],                     // terminal state
  "Cash Paid":          [],                     // terminal state
  Voided:               [],                     // terminal state — cheque returned to tenant before bank deposit
  Amended:              ["Collected"],
};

export function canTransition(currentStatus, targetStatus) {
  const allowed = VALID_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(targetStatus)) {
    return {
      ok: false,
      reason: `Cannot move from "${currentStatus}" to "${targetStatus}". Allowed: ${allowed.join(", ") || "none (terminal state)"}`,
    };
  }
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────
// RULE 9 — PENALTY WAIVER
// Only Manager can waive a bounce fee.
// Once waived, it cannot be re-applied.
// ─────────────────────────────────────────────────────────────────
export function canWaivePenalty(cheque, role) {
  if (!["manager", "admin"].includes(role)) return { ok: false, reason: "Only Manager or Admin can waive bounce fees." };
  if (cheque.penaltyWaived) return { ok: false, reason: "Penalty already waived." };
  if (!cheque.penalty || cheque.penalty === 0) return { ok: false, reason: "No penalty to waive." };
  if (cheque.status !== "Returned") return { ok: false, reason: "Can only waive penalty on Returned cheques." };
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────
// RULE 10 — TRANSFER METHOD VALIDATION
// Transfers must include either:
//   a. Bank transfer — requires reference number + slip upload
//   b. Cheque — requires cheque number + photo upload
// ─────────────────────────────────────────────────────────────────
export function validateTransfer({ method, ref, slip }) {
  if (!method) return { ok: false, reason: "Payment method required (bank transfer or cheque)." };
  if (!ref || ref.trim().length === 0) {
    return {
      ok: false,
      reason: method === "bank"
        ? "Bank transfer reference number is required."
        : "Cheque number is required.",
    };
  }
  // Slip is recommended but not blocking (physical handoff may precede upload)
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────
// RULE 11 — LEASE RENEWAL URGENCY THRESHOLDS
// ─────────────────────────────────────────────────────────────────
export const RENEWAL_THRESHOLDS = {
  critical: 30,  // days — send legal notice, flag Urgent
  warning:  60,  // days — initiate renewal process, flag High
  notice:   90,  // days — first reminder, flag Medium
};

export function renewalUrgency(daysLeft) {
  if (daysLeft <= RENEWAL_THRESHOLDS.critical) return "Urgent";
  if (daysLeft <= RENEWAL_THRESHOLDS.warning)  return "High";
  if (daysLeft <= RENEWAL_THRESHOLDS.notice)   return "Medium";
  return null;
}

/** CSS color for a days-remaining value, using renewal urgency thresholds. */
export const urgencyColor = (days) =>
  days != null && days <= RENEWAL_THRESHOLDS.critical ? "#DC2626"
  : days != null && days <= RENEWAL_THRESHOLDS.warning  ? "#D97706"
  : "var(--tx)";

// ─────────────────────────────────────────────────────────────────
// RULE 12 — LATE PAYMENT GRACE PERIOD (for penalty calculation)
// Overdue = due date passed with no Collected status.
// Late payment grace: 5 calendar days after due date before penalties.
// After grace: auto-escalate to legal queue.
// NOTE: This is different from contract.gracePeriodDays which is the
//       pre-lease booking period for tenant move-in preparation.
// ─────────────────────────────────────────────────────────────────
export const LATE_PAYMENT_GRACE_DAYS = 5;

export function isOverdue(dueDateStr, today = TODAY) {
  return dueDateStr < today;
}

export function daysOverdue(dueDateStr, today = TODAY) {
  const due = new Date(dueDateStr);
  const now = new Date(today);
  return Math.max(0, Math.floor((now - due) / (1000 * 60 * 60 * 24)));
}

export function pastGracePeriod(dueDateStr, today = TODAY) {
  return daysOverdue(dueDateStr, today) > LATE_PAYMENT_GRACE_DAYS;
}

// ─────────────────────────────────────────────────────────────────
// RULE 13 — ROLE PERMISSIONS MATRIX
// ─────────────────────────────────────────────────────────────────
export const PERMISSIONS = {
  admin: {
    canCollect: true, canDeposit: true, canAmend: true,
    canClear: true, canReturn: true, canWaive: true,
    canVerify: true, canViewAll: true, canManageUsers: true,
    canVoidCheque: true,
  },
  leasing: {
    canCollect: true, canDeposit: false, canAmend: true,
    canClear: false, canReturn: false, canWaive: false,
    canVerify: false, canViewAll: false, canManageUsers: false,
  },
  accountant: {
    canCollect: false, canDeposit: true, canAmend: true,
    canClear: false, canReturn: true, canWaive: false,
    canVerify: false, canViewAll: false, canManageUsers: false,
  },
  manager: {
    canCollect: false, canDeposit: false, canAmend: false,
    canClear: true, canReturn: true, canWaive: true,
    canVerify: true, canViewAll: true, canManageUsers: false,
  },
  owner: {
    canCollect: false, canDeposit: false, canAmend: false,
    canClear: true,  // owners confirm receipt on Verified cheques in OwnerDashboard
    canReturn: false, canWaive: false,
    canVerify: false, canViewAll: false, canManageUsers: false,
  },
};

export function can(role, permission) {
  return PERMISSIONS[role]?.[permission] ?? false;
}

// ─────────────────────────────────────────────────────────────────
// RULE 14 — VAT MODE LOCK
// vatMode (included / separate) cannot be changed once cheques exist
// for a contract, because changing it would invalidate the payment
// schedule already issued to the tenant.
// ─────────────────────────────────────────────────────────────────
export function canChangeVatMode(contract, cheques) {
  const active = cheques.filter(
    (c) => c.unit === contract.unit && c.tenant === contract.tenant
  );
  if (active.length > 0) {
    return { ok: false, reason: "VAT mode cannot be changed after cheques have been issued for this contract." };
  }
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────
// RULE 15 — CONTRACT REACTIVATION GUARD
// A terminated contract can only be reactivated if the unit is still
// vacant and no other contract is active/pending for that unit.
// ─────────────────────────────────────────────────────────────────
export function canReactivateContract(contract, contracts, units) {
  const unit = units.find((u) => u.id === contract.unitId);
  if (!unit) return { ok: false, reason: "Unit not found." };
  if (unit.status !== "Vacant")
    return { ok: false, reason: "Unit is currently occupied by another tenant." };
  const conflict = contracts.find(
    (c) => c.id !== contract.id && c.unitId === contract.unitId && ["Active", "Pending"].includes(c.status)
  );
  if (conflict)
    return { ok: false, reason: `Unit has an active contract (${conflict.contractNo || conflict.tenant}).` };
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────
// RULE 16 — AMENDMENT REVERT GUARD
// Only one level of revert is available (stores the most recent
// previous rent). Requires previousRent to be set on the contract.
// ─────────────────────────────────────────────────────────────────
export function canRevertAmendment(contract) {
  if (!contract.previousRent)
    return { ok: false, reason: "No previous rent recorded. Amend the contract first." };
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────
// RULE 17 — OWNERSHIP TOTAL VALIDATION
// property.owners[] stakes must sum to exactly 100%.
// Call before saving any property or equity transfer.
// ─────────────────────────────────────────────────────────────────
export function validateOwnershipTotal(owners) {
  if (!owners || owners.length === 0)
    return { ok: false, reason: "Property must have at least one owner." };
  const total = owners.reduce((sum, o) => sum + (o.pct || 0), 0);
  if (Math.abs(total - 100) > 0.001)
    return { ok: false, reason: `Ownership stakes sum to ${total}% — must equal exactly 100%.` };
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────
// RULE 18 — EQUITY TRANSFER VALIDATION
// Validates that a transfer can proceed before mutating ownership.
// ─────────────────────────────────────────────────────────────────
export function validateEquityTransfer({ property, fromName, toName, percentage }) {
  if (!fromName || !toName)
    return { ok: false, reason: "Both transferring owner and receiving owner are required." };
  if (fromName === toName)
    return { ok: false, reason: "Transferring and receiving owner must be different." };
  if (!percentage || percentage <= 0 || percentage > 100)
    return { ok: false, reason: "Transfer percentage must be between 0.01% and 100%." };
  const fromStake = property.owners.find((o) => o.name === fromName);
  if (!fromStake)
    return { ok: false, reason: `${fromName} is not an owner of this property.` };
  if (fromStake.pct < percentage)
    return { ok: false, reason: `${fromName} only holds ${fromStake.pct}% — cannot transfer ${percentage}%.` };
  return { ok: true };
}
