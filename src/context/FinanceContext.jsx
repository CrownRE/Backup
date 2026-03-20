import { createContext, useContext, useEffect } from "react";
import { TODAY }                    from "../utils/dates";
import { canTransition, can }       from "../utils/businessRules";
import { initCheques }              from "../data/cheques";
import { initTransfers }            from "../data/transfers";
import { usePersisted }             from "./contextUtils";

// Maps the target cheque status to the PERMISSIONS key required to set it.
const STATUS_PERMISSION = {
  Collected:              "canCollect",
  Deposited:              "canDeposit",
  "Pending Verification": "canDeposit",
  Verified:               "canVerify",
  Cleared:                "canClear",
  Returned:               "canReturn",
  Waived:                 "canWaive",
  Voided:                 "canVoidCheque",
};

const FinanceCtx = createContext(null);

export const useFinanceContext = () => useContext(FinanceCtx);

export function FinanceProvider({ role, children }) {
  const [cheques,     setCheques]     = usePersisted("alwan_cheques",    initCheques);
  const [transfers,   setTransfers]   = usePersisted("alwan_transfers",  initTransfers);
  const [vatReturns,  setVatReturns]  = usePersisted("alwan_vat",        []);
  const [expenses,    setExpenses]    = usePersisted("alwan_expenses",   []);
  const [dynamicTasks, setDynamicTasks] = usePersisted("alwan_tasks",    []);

  // One-time migration: backfill clearedAt from history text for seed/old data
  useEffect(() => {
    setCheques((cs) =>
      cs.map((c) => {
        if (c.status === "Cleared" && !c.clearedAt) {
          const entry = c.history?.find((h) => h.startsWith("Cleared"));
          if (entry) {
            const match = entry.match(/Cleared — (.+)/);
            if (match) {
              const d = new Date(match[1]);
              if (!isNaN(d)) return { ...c, clearedAt: d.toISOString().slice(0, 10) };
            }
          }
        }
        return c;
      })
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // One-time migration: backfill replacesId on PART_/BAL_ cheques created before the field existed
  useEffect(() => {
    setCheques((cs) => {
      const byNo = {};
      cs.forEach((c) => { byNo[c.no] = c; });
      return cs.map((c) => {
        if (!c.replacesId && (c.no?.startsWith("PART_") || c.no?.startsWith("BAL_"))) {
          const parentNo = c.no.replace(/^(?:PART_|BAL_)/, "");
          const parent = byNo[parentNo];
          if (parent) return { ...c, replacesId: parent.id };
        }
        return c;
      });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const addTask = (task) => setDynamicTasks((ts) => [task, ...ts]);

  const dismissTask = (taskId) =>
    setDynamicTasks((ts) => ts.map((t) => (t.id === taskId ? { ...t, done: true } : t)));

  const revertCheque = (chequeId, targetStatus, note) => {
    setCheques((cs) => cs.map((c) => {
      if (c.id !== chequeId) return c;
      const entry = `Reverted: ${c.status} → ${targetStatus} by admin on ${TODAY}${note ? ` — ${note}` : ""}`;
      if (c.status === "Cleared") {
        // eslint-disable-next-line no-unused-vars
        const { clearedAt, monthRef, ...rest } = c;
        return { ...rest, status: targetStatus, history: [...(c.history || []), entry] };
      }
      return { ...c, status: targetStatus, history: [...(c.history || []), entry] };
    }));
  };

  const addCheque = (cheque) => setCheques((cs) => {
    if (cs.some((c) => c.id === cheque.id)) {
      console.warn(`[addCheque] ID collision detected: ${cheque.id} — ignored`);
      return cs;
    }
    return [...cs, cheque];
  });

  const updateCheque = (updated) => {
    const current = cheques.find((c) => c.id === updated.id);

    if (current && updated.status && updated.status !== current.status) {
      // Guard 1: enforce state machine — reject invalid transitions
      const check = canTransition(current.status, updated.status);
      if (!check.ok) {
        console.error(`[updateCheque] Blocked: ${current.status} → ${updated.status} — ${check.reason}`);
        return;
      }

      // Guard 2: enforce RBAC — reject if role lacks the required permission
      const required = STATUS_PERMISSION[updated.status];
      if (required && !can(role, required)) {
        console.error(`[updateCheque] Blocked: role "${role}" lacks "${required}" to set status "${updated.status}"`);
        return;
      }
    }

    // _newTasks: array of tasks to dispatch on bounce (leasing + owner + bank rep)
    if (updated._newTasks) {
      setDynamicTasks((ts) => {
        // Deduplicate: skip tasks whose key already exists as a pending (not done) task
        const activeKeys = new Set(ts.filter((t) => !t.done && t.key).map((t) => t.key));
        const novel = updated._newTasks.filter((t) => !t.key || !activeKeys.has(t.key));
        return [...novel, ...ts];
      });
      const { _newTasks, ...chequeData } = updated;
      setCheques((cs) => cs.map((c) => (c.id === chequeData.id ? chequeData : c)));
    } else {
      setCheques((cs) => {
        // Auto-stamp depositDate on first transition to Deposited
        if (updated.status === "Deposited" && !updated.depositDate) {
          updated = { ...updated, depositDate: TODAY };
        }
        // Auto-stamp clearedAt + monthRef on first transition to Cleared
        if (updated.status === "Cleared" && !updated.clearedAt) {
          const monthKey = TODAY.slice(0, 7);
          const seq = cs.filter(
            (c) => c.status === "Cleared" && (c.clearedAt || "").startsWith(monthKey)
          ).length + 1;
          const monthRef = `RCP-${monthKey.replace("-", "")}-${String(seq).padStart(3, "0")}`;
          updated = { ...updated, clearedAt: TODAY, monthRef };
        }
        return cs.map((c) => (c.id === updated.id ? updated : c));
      });
    }
  };

  const updateTransfer = (updated) =>
    setTransfers((ts) => ts.map((t) => (t.id === updated.id ? updated : t)));

  const addVatReturn = (ret) => setVatReturns((rs) => [ret, ...rs]);

  const addExpense   = (exp) => setExpenses((es) => [exp, ...es]);

  return (
    <FinanceCtx.Provider value={{
      cheques, setCheques, addCheque, updateCheque,
      transfers, setTransfers, updateTransfer,
      vatReturns, addVatReturn,
      expenses, addExpense,
      dynamicTasks, addTask, dismissTask, revertCheque,
    }}>
      {children}
    </FinanceCtx.Provider>
  );
}
