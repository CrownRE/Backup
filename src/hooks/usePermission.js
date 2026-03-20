import { useMemo }      from "react";
import { useApp }       from "../context/AppContext";
import { PERMISSIONS }  from "../utils/businessRules";

/**
 * Returns a flat permissions object for the current role.
 * Combines the PERMISSIONS matrix with UI-level access rules.
 *
 * Usage:
 *   const { canCreateProperty, canClear, isOwner } = usePermission();
 */
export function usePermission() {
  const { role } = useApp();

  return useMemo(() => {
    const p = PERMISSIONS[role] || {};
    return {
      // ── From PERMISSIONS matrix (cheque operations) ──────────────────────
      ...p,

      // ── Entity creation ──────────────────────────────────────────────────
      canCreateProperty:    role === "admin",
      canCreateUnit:        role === "admin",
      canBulkManageUnits:   role === "admin",
      canCreateOwner:       role === "admin",

      // ── Leasing & contracts ───────────────────────────────────────────────
      canCreateLease:       ["admin", "leasing"].includes(role),
      canActOnContracts:    ["admin", "leasing", "manager"].includes(role),
      canTerminateContract: ["admin", "manager"].includes(role),
      canActOnUnits:        ["admin", "leasing", "manager"].includes(role),
      canGiveNotice:        ["admin", "leasing", "manager"].includes(role),
      canActOnRenewals:     ["admin", "leasing", "manager"].includes(role),

      // ── Property operations ───────────────────────────────────────────────
      canLogMaintenance:    ["admin", "manager"].includes(role),

      // ── Courts ────────────────────────────────────────────────────────────
      canViewCourts:        ["admin", "manager"].includes(role),
      canActOnCourts:       ["admin", "manager"].includes(role),

      // ── Calendar ──────────────────────────────────────────────────────────
      canViewCourtEvents:   ["admin", "manager"].includes(role),

      // ── Destructive actions ───────────────────────────────────────────────
      canForceDelete:       role === "admin",
      canVoidCheque:        role === "admin",

      // ── Tasks ─────────────────────────────────────────────────────────────
      canViewAllTasks:      role === "admin",

      // ── Role helpers ──────────────────────────────────────────────────────
      isAdmin:              role === "admin",
      isOwner:              role === "owner",
      isManager:            role === "manager",
      isLeasing:            role === "leasing",
      isAccountant:         role === "accountant",
    };
  }, [role]);
}
