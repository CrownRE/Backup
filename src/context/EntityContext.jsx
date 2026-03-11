import { createContext, useContext } from "react";
import { UNITS }       from "../data/units";
import { TENANTS }     from "../data/tenants";
import { CONTRACTS }   from "../data/contracts";
import { PROPERTIES }  from "../data/properties";
import { OWNERS }      from "../data/owners";
import { usePersisted } from "./contextUtils";

const EntityCtx = createContext(null);

export const useEntityContext = () => useContext(EntityCtx);

export function EntityProvider({ children }) {
  const [properties,    setProperties]    = usePersisted("alwan_properties",  PROPERTIES);
  const [units,         setUnits]         = usePersisted("alwan_units",        UNITS);
  const [tenants,       setTenants]       = usePersisted("alwan_tenants",      TENANTS);
  const [contracts,     setContracts]     = usePersisted("alwan_contracts",    CONTRACTS);
  const [owners,        setOwners]        = usePersisted("alwan_owners",       OWNERS);
  const [maintenanceLogs, setMaintenanceLogs] = usePersisted("alwan_maint",   {});

  const addTenant    = (t)   => setTenants((ts) => {
    if (ts.some((x) => x.id === t.id)) {
      console.warn(`[addTenant] ID collision: ${t.id} — ignored`);
      return ts;
    }
    return [t, ...ts];
  });
  const updateTenant = (upd) => setTenants((ts) => ts.map((t) => (t.id === upd.id ? upd : t)));

  const addContract    = (c)  => setContracts((cs) => {
    if (cs.some((x) => x.id === c.id)) {
      console.warn(`[addContract] ID collision: ${c.id} — ignored`);
      return cs;
    }
    return [c, ...cs];
  });
  const updateContract = (up) => setContracts((cs) => cs.map((c) => c.id === up.id ? up : c));
  const getActiveContract = (tenantId) =>
    contracts.find((c) => c.tenantId === tenantId && ["Active", "Pending"].includes(c.status));

  const updateOwner = (upd) =>
    setOwners((os) => os.map((o) => (o.id === upd.id ? upd : o)));

  const logMaintenance = (propId, entry) => {
    setMaintenanceLogs((prev) => ({
      ...prev,
      [propId]: [entry, ...(prev[propId] || [])],
    }));
    if (entry.paidFromReserve) {
      setProperties((ps) => ps.map((p) =>
        p.id === propId
          ? { ...p, maintenanceReserveBalance: (p.maintenanceReserveBalance || 0) - entry.cost }
          : p
      ));
    }
  };

  const addMaintenanceLog = (log) => logMaintenance(log.propId, log);

  return (
    <EntityCtx.Provider value={{
      properties, setProperties,
      units, setUnits,
      tenants, setTenants, addTenant, updateTenant,
      contracts, addContract, updateContract, getActiveContract,
      owners, setOwners, updateOwner,
      maintenanceLogs, logMaintenance, addMaintenanceLog,
    }}>
      {children}
    </EntityCtx.Provider>
  );
}
