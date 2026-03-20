import { useMemo, useCallback }               from "react";
import { useFinanceContext }     from "../context/FinanceContext";
import { useEntityContext }      from "../context/EntityContext";
import { useOperationsContext }  from "../context/OperationsContext";
import { TODAY }                 from "../utils/dates";

/**
 * Returns a `getCount(navItemId)` function that maps nav item IDs to
 * actionable badge counts. Returns null when the count is 0 (no badge).
 *
 * Used by both Sidebar and BottomNav to keep badge logic in one place.
 * Subscribes only to the data it needs (not the entire AppContext).
 * 
 * Optimized with useMemo for counts and useCallback for getCount function.
 */
export function useBadgeCounts() {
  const { cheques, transfers }  = useFinanceContext();
  const { contracts }           = useEntityContext();
  const { courts }              = useOperationsContext();

  // Memoize all count calculations to prevent unnecessary recalculations
  const counts = useMemo(() => {
    const returnedCheques = cheques.filter((c) => c.status === "Returned").length;

    const expiringContracts = contracts.filter((c) => {
      if (c.status !== "Active") return false;
      const d = Math.ceil(
        (new Date(c.leaseEnd + "T00:00:00") - new Date(TODAY + "T00:00:00")) / 86400000
      );
      return d <= 90;
    }).length;

    const pendingTransfers  = transfers.filter((t) => t.status === "Pending").length;
    const openCourts        = courts.filter((c) => c.status !== "Closed" && c.status !== "Settled").length;
    const collectedDeposits = cheques.filter((c) => c.status === "Collected").length;
    const pendingVerify     = cheques.filter((c) =>
      ["Deposited", "Pending Verification"].includes(c.status)
    ).length;

    return { returnedCheques, expiringContracts, pendingTransfers, openCourts, collectedDeposits, pendingVerify };
  }, [cheques, contracts, transfers, courts]);

  // Memoize getCount function to prevent recreation on every render
  const getCount = useCallback((itemId) => {
    switch (itemId) {
      case "cheques":
      case "collections":  return counts.returnedCheques    || null;
      case "renewals":
      case "contracts":    return counts.expiringContracts  || null;
      case "transfers":    return counts.pendingTransfers   || null;
      case "courts":       return counts.openCourts         || null;
      case "deposits":     return counts.collectedDeposits  || null;
      case "verify":       return counts.pendingVerify      || null;
      default:             return null;
    }
  }, [counts]);

  return { getCount, counts }; // Export counts as well for direct access if needed
}
