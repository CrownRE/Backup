import { createContext, useContext } from "react";
import { COURTS }      from "../data/tasks";
import { usePersisted } from "./contextUtils";

const OperationsCtx = createContext(null);

export const useOperationsContext = () => useContext(OperationsCtx);

export function OperationsProvider({ children }) {
  const [courts,  setCourts]  = usePersisted("alwan_courts",   COURTS);
  const [notices, setNotices] = usePersisted("alwan_notices",  []);
  const [leads,   setLeads]   = usePersisted("alwan_leads",    []);
  const [comms,   setComms]   = usePersisted("alwan_comms",    {});

  const updateCourt = (upd) =>
    setCourts((cs) => cs.map((c) => (c.id === upd.id ? upd : c)));

  const addNotice = (notice) => setNotices((ns) => [notice, ...ns]);

  const addLead    = (lead)  => setLeads((ls) => [lead, ...ls]);
  const updateLead = (upd)   => setLeads((ls) => ls.map((l) => l.id === upd.id ? upd : l));

  const addComm = (tenantId, entry) =>
    setComms((prev) => ({ ...prev, [tenantId]: [entry, ...(prev[tenantId] || [])] }));

  return (
    <OperationsCtx.Provider value={{
      courts, updateCourt,
      notices, addNotice,
      leads, addLead, updateLead,
      comms, addComm,
    }}>
      {children}
    </OperationsCtx.Provider>
  );
}
