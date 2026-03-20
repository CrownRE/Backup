import { fmtTS } from "../../../utils/format";
import { can, canWaivePenalty, canTransition, applyBounceReturn, hasConflict, getBankRep, BOUNCE_FEE } from "../../../utils/businessRules";
import { ROLES } from "../../../constants/roles";

/**
 * Custom hook for managing cheque action handlers and permission gates.
 * Extracts action logic from the UI component for better maintainability.
 * 
 * @param {Object} cheque - The current cheque being viewed
 * @param {string} role - Current user role
 * @param {Object} options - Additional options
 * @returns {Object} Action handlers, permissions, and computed values
 */
export function useChequeActions(cheque, role, {
  note,
  applyPenalty,
  revertNote,
  waiveReason,
  onUpdate,
  revertCheque
}) {
  const currentUser = ROLES.find((r) => r.id === role)?.user || role;
  const conflict = hasConflict(cheque, role);
  const bankRep = getBankRep(cheque.bank);

  // ── Permission gates ──────────────────────────────────────────
  const permissions = {
    canCollect:      can(role, "canCollect")  && ["Upcoming", "Replacement Chq", "Given Notice"].includes(cheque.status),
    canDeposit:      can(role, "canDeposit")  && cheque.status === "Collected",
    canAmend:        can(role, "canAmend")    && ["Upcoming", "Collected"].includes(cheque.status),
    canCashSwap:     can(role, "canAmend")    && ["Upcoming", "Collected"].includes(cheque.status),
    canCashSub:      can(role, "canAmend")    && ["Returned", "Given Notice"].includes(cheque.status),
    canGiveNotice:   ["admin", "leasing", "manager"].includes(role) &&
                      cheque.status === "Upcoming" && isOverdue(cheque.due),
    canVerify:       can(role, "canVerify")   && ["Deposited", "Pending Verification"].includes(cheque.status),
    canClear:        can(role, "canClear")    && ["Deposited", "Pending Verification", "Verified"].includes(cheque.status),
    canReturn:       can(role, "canReturn")   && ["Deposited", "Pending Verification", "Verified"].includes(cheque.status),
    canWaive:        canWaivePenalty(cheque, role).ok,
    canMarkNotified: role !== "owner" && cheque.status === "Returned",
    canPartialPay:   can(role, "canAmend") && cheque.status === "Returned",
    canRevert:       role === "admin" && ["Cleared", "Cash Paid"].includes(cheque.status),
    canVoid:         can(role, "canVoidCheque") && ["Upcoming", "Replacement Chq", "Collected"].includes(cheque.status),
  };

  const revertTarget = cheque.status === "Cleared" ? "Verified" : "Collected";

  // ── Action handler ────────────────────────────────────────────
  const buildUpdates = (action) => {
    const ts = fmtTS();
    let updates = {};

    if (action === "collect") {
      const check = canTransition(cheque.status, "Collected");
      if (!check.ok) return { error: check.reason };
      updates = { 
        status: "Collected", 
        history: [...cheque.history, `Collected by ${currentUser} — ${ts}`] 
      };
    }

    if (action === "deposit") {
      const check = canTransition(cheque.status, "Deposited");
      if (!check.ok) return { error: check.reason };
      updates = { 
        status: "Deposited", 
        history: [...cheque.history, `Deposited by ${currentUser} — ${ts}`] 
      };
    }

    if (action === "verify") {
      if (conflict) return { error: "Conflict of interest: you cannot verify cheques on a property where you are the account holder. Escalate to Admin for approval." };
      updates = {
        status: "Verified",
        history: [...cheque.history, `Verified by ${currentUser} — ${ts}`],
      };
    }

    if (action === "clear") {
      if (conflict) return { error: "Conflict of interest: you cannot clear cheques on a property where you are the account holder. Escalate to Admin for approval." };
      updates = {
        status: "Cleared",
        history: [...cheque.history, `Cleared by ${currentUser} — ${ts}`],
      };
    }

    if (action === "return") {
      if (!note.trim()) return { error: "Return reason is required." };
      const bounced    = applyBounceReturn({ ...cheque, history: cheque.history });
      const newBounces = bounced.bounceCount;
      updates = {
        ...bounced,
        penalty: applyPenalty ? bounced.penalty : 0,
        history: [...cheque.history, `Returned by ${currentUser}: ${note} — ${ts}.${applyPenalty ? ` Bounce fee ${BOUNCE_FEE.toLocaleString()} applied.` : " No penalty applied."}`],
        _newTasks: buildBounceTasks(cheque, note, newBounces, currentUser, bankRep),
      };
    }

    if (action === "waive") {
      const check = canWaivePenalty(cheque, role);
      if (!check.ok) return { error: check.reason };
      if (!waiveReason) return { error: "A reason is required to waive the bounce fee." };
      updates = {
        penaltyWaived: true,
        history: [...cheque.history, `Bounce fee waived by ${currentUser} — Reason: ${waiveReason} — ${ts}`],
      };
    }

    if (action === "notify") {
      updates = {
        history: [...cheque.history, `Tenant notified by ${currentUser} — ${ts}`]
      };
    }

    if (action === "void") {
      if (!note.trim()) return { error: "Please enter a reason for returning this cheque." };
      updates = {
        status: "Voided",
        history: [...cheque.history, `Returned to tenant by ${currentUser}: ${note} — ${ts}`],
      };
    }

    return { updates };
  };

  const doRevert = () => {
    revertCheque(cheque.id, revertTarget, revertNote);
  };

  return {
    permissions,
    conflict,
    currentUser,
    bankRep,
    revertTarget,
    buildUpdates,
    doRevert,
  };
}

// Helper function imported here to avoid circular dependencies
function isOverdue(dueDate) {
  const due = new Date(dueDate + "T00:00:00");
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return due < now;
}

// Build the 3 auto-tasks created when a cheque bounces
function buildBounceTasks(cheque, note, bounceCount, currentUser, bankRep) {
  const base = `${cheque.tenant} (${cheque.unit}) — ${cheque.no}`;
  const rep  = bankRep;
  const ts   = crypto.randomUUID().slice(0, 8);

  return [
    // Task 1 — Leasing: notify the tenant within 24h
    {
      id:         `bounce_leasing_${cheque.id}_${ts}`,
      key:        `bounce_${cheque.id}_leasing`,
      text:       `Notify ${base} bounced: "${note}". Contact tenant within 24h.`,
      pri:        "Urgent",
      nav:        "collections",
      targetRole: "leasing",
      done:       false,
    },
    // Task 2 — Owner: informed of income loss on their property
    {
      id:         `bounce_owner_${cheque.id}_${ts}`,
      key:        `bounce_${cheque.id}_owner`,
      text:       `Cheque returned: ${base} · ${cheque.prop} · AED ${cheque.amount.toLocaleString()} — bounce #${bounceCount}.`,
      pri:        "Urgent",
      nav:        "cheques",
      targetRole: "owner",
      done:       false,
    },
    // Task 3 — Bank representative: handle return with the bank
    {
      id:         `bounce_rep_${cheque.id}_${ts}`,
      key:        `bounce_${cheque.id}_rep`,
      text:       `Handle bank return for ${base} · ${cheque.bank}. Obtain return memo and update records.`,
      pri:        "High",
      nav:        "deposits",
      targetRole: rep?.representative?.roleId || "accountant",
      done:       false,
    },
  ];
}
