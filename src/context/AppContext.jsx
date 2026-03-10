import { createContext, useContext, useState, useEffect } from "react";
import { TODAY }          from "../utils/dates";
import { canTransition }  from "../utils/businessRules";
import { initCheques }   from "../data/cheques";
import { initTransfers } from "../data/transfers";
import { UNITS }         from "../data/units";
import { TENANTS }       from "../data/tenants";
import { CONTRACTS }     from "../data/contracts";
import { PROPERTIES }    from "../data/properties";
import { COURTS }        from "../data/tasks";
import { OWNERS }        from "../data/owners";

const AppCtx   = createContext(null);
const ThemeCtx = createContext(false);
const NavCtx   = createContext(null);

export const useDark = () => useContext(ThemeCtx);
export const useNav  = () => useContext(NavCtx);
export const useApp  = () => useContext(AppCtx);

function loadState(key, fallback) {
  try {
    const s = localStorage.getItem(key);
    return s ? JSON.parse(s) : fallback;
  } catch { return fallback; }
}

function usePersisted(key, fallback) {
  const [value, setValue] = useState(() => loadState(key, fallback));
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }, [key, value]);
  return [value, setValue];
}

export function AppProvider({ children }) {
  const [role,      setRole]      = useState(() => localStorage.getItem("alwan_role") || "admin");
  const [nav,       setNav_]      = useState("dashboard");
  const [navParam,  setNavParam]  = useState(null);
  const [dark,      setDark]      = useState(() => localStorage.getItem("alwan_dark") === "true");
  const [collapsed, setCollapsed] = useState(false);
  const [cheques,   setCheques]   = usePersisted("alwan_cheques",     initCheques);
  const [transfers, setTransfers] = usePersisted("alwan_transfers",   initTransfers);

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

  const [properties,    setProperties]    = usePersisted("alwan_properties",  PROPERTIES);
  const [units,         setUnits]         = usePersisted("alwan_units",        UNITS);
  const [tenants,       setTenants]       = usePersisted("alwan_tenants",      TENANTS);
  const [contracts,     setContracts]     = usePersisted("alwan_contracts",    CONTRACTS);
  const [dynamicTasks,    setDynamicTasks]    = usePersisted("alwan_tasks",    []);
  const [maintenanceLogs, setMaintenanceLogs] = usePersisted("alwan_maint",    {});
  // maintenanceLogs: { [propId]: LogEntry[] } — newest first
  const [courts,    setCourts]    = usePersisted("alwan_courts",      COURTS);
  const [owners,    setOwners]    = usePersisted("alwan_owners",      OWNERS);
  const [notices,    setNotices]    = usePersisted("alwan_notices",   []);
  const [vatReturns, setVatReturns] = usePersisted("alwan_vat",       []);
  const [expenses,   setExpenses]   = usePersisted("alwan_expenses",  []);
  const [leads,      setLeads]      = usePersisted("alwan_leads",     []);
  // comms: { [tenantId]: [{ id, date, type, notes }] }
  const [comms,      setComms]      = usePersisted("alwan_comms",     {});
  // ownerName: which owner identity when role === "owner"
  const [ownerName,  setOwnerName_] = useState(() => localStorage.getItem("alwan_owner_name") || "");

  const setNav = (page, param = null) => {
    setNav_(page);
    setNavParam(param);
  };

  // Reset nav to dashboard on role change
  useEffect(() => setNav("dashboard"), [role]);

  // Persist role to localStorage
  useEffect(() => { localStorage.setItem("alwan_role", role); }, [role]);

  // Sync theme to document + persist
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    localStorage.setItem("alwan_dark", dark);
  }, [dark]);

  const addTask = (task) => setDynamicTasks((ts) => [task, ...ts]);

  const dismissTask = (taskId) =>
    setDynamicTasks((ts) => ts.map((t) => (t.id === taskId ? { ...t, done: true } : t)));

  const addCheque = (cheque) => setCheques((cs) => [...cs, cheque]);

  const updateCheque = (updated) => {
    // Guard: enforce state machine — reject invalid status transitions
    const current = cheques.find((c) => c.id === updated.id);
    if (current && updated.status && updated.status !== current.status) {
      const check = canTransition(current.status, updated.status);
      if (!check.ok) {
        console.error(`[updateCheque] Blocked: ${current.status} → ${updated.status} — ${check.reason}`);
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

  const addTenant = (t) => setTenants((ts) => [t, ...ts]);

  const updateTenant = (updated) =>
    setTenants((ts) => ts.map((t) => (t.id === updated.id ? updated : t)));

  const addContract    = (c)  => setContracts((cs) => [c, ...cs]);
  const updateContract = (up) => setContracts((cs) => cs.map((c) => c.id === up.id ? up : c));
  const getActiveContract = (tenantId) =>
    contracts.find((c) => c.tenantId === tenantId && ["Active", "Pending"].includes(c.status));

  const updateCourt = (updated) =>
    setCourts((cs) => cs.map((c) => (c.id === updated.id ? updated : c)));

  const updateOwner = (updated) =>
    setOwners((os) => os.map((o) => (o.id === updated.id ? updated : o)));

  const addNotice = (notice) => setNotices((ns) => [notice, ...ns]);

  const addLead    = (lead)  => setLeads((ls) => [lead, ...ls]);
  const updateLead = (upd)   => setLeads((ls) => ls.map((l) => l.id === upd.id ? upd : l));

  const addComm = (tenantId, entry) =>
    setComms((prev) => ({ ...prev, [tenantId]: [entry, ...(prev[tenantId] || [])] }));

  const setOwnerName = (name) => {
    setOwnerName_(name);
    localStorage.setItem("alwan_owner_name", name);
  };

  const addVatReturn = (ret) => setVatReturns((rs) => [ret, ...rs]);

  const addExpense = (exp) => setExpenses((es) => [exp, ...es]);

  const logMaintenance = (propId, entry) => {
    // Prepend entry to this property's log
    setMaintenanceLogs((prev) => ({
      ...prev,
      [propId]: [entry, ...(prev[propId] || [])],
    }));
    // If paid from reserve, deduct cost from property's maintenanceReserveBalance
    if (entry.paidFromReserve) {
      setProperties((ps) => ps.map((p) =>
        p.id === propId
          ? { ...p, maintenanceReserveBalance: (p.maintenanceReserveBalance || 0) - entry.cost }
          : p
      ));
    }
  };

  return (
    <ThemeCtx.Provider value={dark}>
      <NavCtx.Provider value={{ nav, setNav, navParam }}>
        <AppCtx.Provider value={{
          role, setRole,
          dark, setDark,
          collapsed, setCollapsed,
          cheques, setCheques, addCheque, updateCheque,
          transfers, setTransfers, updateTransfer,
          properties, setProperties,
          units, setUnits,
          tenants, setTenants, addTenant, updateTenant,
          contracts, addContract, updateContract, getActiveContract,
          courts, updateCourt,
          owners, setOwners, updateOwner,
          dynamicTasks, addTask, dismissTask,
          maintenanceLogs, logMaintenance,
          addMaintenanceLog: (log) => logMaintenance(log.propId, log),
          notices, addNotice,
          vatReturns, addVatReturn,
          expenses, addExpense,
          leads, addLead, updateLead,
          comms, addComm,
          ownerName, setOwnerName,
        }}>
          {children}
        </AppCtx.Provider>
      </NavCtx.Provider>
    </ThemeCtx.Provider>
  );
}
