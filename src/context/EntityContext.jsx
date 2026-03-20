import { createContext, useContext } from "react";
import { UNITS }       from "../data/units";
import { TENANTS }     from "../data/tenants";
import { CONTRACTS }   from "../data/contracts";
import { PROPERTIES }  from "../data/properties";
import { OWNERS }      from "../data/owners";
import { CAPITAL_CONTRIBUTIONS, DEVELOPMENT_CHARGES, EQUITY_TRANSFERS } from "../data/capitalHistory";
import { validateEquityTransfer, validateOwnershipTotal } from "../utils/businessRules";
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
  
  // Capital history state
  const [capitalContributions, setCapitalContributions] = usePersisted("alwan_capital_contributions", CAPITAL_CONTRIBUTIONS);
  const [developmentCharges, setDevelopmentCharges] = usePersisted("alwan_development_charges", DEVELOPMENT_CHARGES);
  const [equityTransfers, setEquityTransfers] = usePersisted("alwan_equity_transfers", EQUITY_TRANSFERS);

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
  const getActiveContracts = (tenantId) =>
    contracts.filter((c) => c.tenantId === tenantId && ["Active", "Pending"].includes(c.status));

  const updateProperty = (upd) => {
    setProperties((ps) => ps.map((p) => (p.id === upd.id ? upd : p)));
  };

  const updatePropertyPhotos = (propertyId, photos) => {
    setProperties((ps) => ps.map((p) =>
      p.id === propertyId ? { ...p, photos } : p
    ));
  };

  const updateUnit = (upd) => {
    setUnits((us) => us.map((u) => (u.id === upd.id ? upd : u)));
  };

  const updateOwner = (upd) => {
    setOwners((os) => os.map((o) => (o.id === upd.id ? upd : o)));

    // If name changed, sync to all properties' owners arrays
    const oldOwner = owners.find((o) => o.id === upd.id);
    if (oldOwner && oldOwner.name !== upd.name) {
      setProperties((ps) => ps.map((p) => {
        if (!p.owners || !p.owners.some((o) => o.name === oldOwner.name)) return p;
        return {
          ...p,
          owners: p.owners.map((o) =>
            o.name === oldOwner.name ? { ...o, name: upd.name } : o
          ),
        };
      }));
    }
  };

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

  const updateMaintenanceLog = (propId, updatedLog) => {
    setMaintenanceLogs((prev) => ({
      ...prev,
      [propId]: (prev[propId] || []).map((l) => l.id === updatedLog.id ? updatedLog : l),
    }));
  };

  // ===== CAPITAL CONTRIBUTION CRUD =====
  
  const addCapitalContribution = (contribution) => {
    setCapitalContributions((ccs) => {
      if (ccs.some((c) => c.id === contribution.id)) {
        console.warn(`[addCapitalContribution] ID collision: ${contribution.id} — ignored`);
        return ccs;
      }
      return [contribution, ...ccs];
    });
  };

  const updateCapitalContribution = (updated) => {
    setCapitalContributions((ccs) => 
      ccs.map((c) => (c.id === updated.id ? updated : c))
    );
  };

  const deleteCapitalContribution = (id) => {
    setCapitalContributions((ccs) => ccs.filter((c) => c.id !== id));
  };

  // ===== DEVELOPMENT CHARGE CRUD =====
  
  const addDevelopmentCharge = (charge) => {
    setDevelopmentCharges((dcs) => {
      if (dcs.some((c) => c.id === charge.id)) {
        console.warn(`[addDevelopmentCharge] ID collision: ${charge.id} — ignored`);
        return dcs;
      }
      return [charge, ...dcs];
    });
  };

  const updateDevelopmentCharge = (updated) => {
    setDevelopmentCharges((dcs) => 
      dcs.map((c) => (c.id === updated.id ? updated : c))
    );
  };

  const deleteDevelopmentCharge = (id) => {
    setDevelopmentCharges((dcs) => dcs.filter((c) => c.id !== id));
  };

  // ===== EQUITY TRANSFER =====
  
  const transferEquity = (transferData) => {
    const {
      propertyId,
      fromOwnerId,
      toOwnerId,
      fromOwnerName,
      toOwnerName,
      fromOwner,
      toOwner,
      percentage,
      type,
      amount,
      date,
      revenueStartDate,
      notes
    } = transferData;

    const fromName = fromOwnerName || fromOwner;
    const toName   = toOwnerName   || toOwner;

    // 1. Pre-validate against current property state
    const property = properties.find((p) => p.id === propertyId);
    if (!property) {
      console.error(`[transferEquity] Property ${propertyId} not found`);
      return { ok: false, reason: "Property not found." };
    }
    const preCheck = validateEquityTransfer({ property, fromName, toName, percentage });
    if (!preCheck.ok) {
      console.error(`[transferEquity] Validation failed: ${preCheck.reason}`);
      return preCheck;
    }

    // 2. Update property owners atomically
    let updatedPropertyOwners = null;
    setProperties((ps) => ps.map((p) => {
      if (p.id !== propertyId) return p;

      const updatedOwners = p.owners
        .map((o) => {
          if (o.name === fromName) return { ...o, pct: o.pct - percentage };
          if (o.name === toName)   return { ...o, pct: o.pct + percentage, revenueStartDate: revenueStartDate || date };
          return o;
        })
        .filter((o) => o.pct > 0); // remove zero-stake owners

      // Add toOwner if they were not already in the list
      if (!p.owners.some((o) => o.name === toName)) {
        updatedOwners.push({ name: toName, pct: percentage, revenueStartDate: revenueStartDate || date });
      }

      updatedOwners.sort((a, b) => b.pct - a.pct);

      // Post-validate that result still sums to 100%
      const postCheck = validateOwnershipTotal(updatedOwners);
      if (!postCheck.ok) {
        console.error(`[transferEquity] Post-transfer ownership invalid: ${postCheck.reason}`);
        return p; // abort — leave property unchanged
      }

      updatedPropertyOwners = updatedOwners;
      return { ...p, owners: updatedOwners };
    }));

    if (!updatedPropertyOwners) {
      return { ok: false, reason: "Transfer aborted — post-transfer ownership did not sum to 100%." };
    }

    // 3. Record the transfer
    const transferRecord = { ...transferData, fromOwner: fromName, toOwner: toName };
    setEquityTransfers((ets) => {
      if (ets.some((et) => et.id === transferRecord.id)) {
        console.warn(`[transferEquity] ID collision: ${transferRecord.id} — ignored`);
        return ets;
      }
      return [transferRecord, ...ets];
    });

    // 4. If BuyOut, record capital movement for both parties
    if (type === "BuyOut" && amount > 0) {
      addCapitalContribution({
        id: `cc_${crypto.randomUUID()}`,
        propertyId, date,
        description: `Equity buyout from ${fromName}`,
        contributor: toName,
        contributorId: toOwnerId,
        sourceAccount: "Equity Transfer",
        amount,
      });
      addCapitalContribution({
        id: `cc_${crypto.randomUUID()}`,
        propertyId, date,
        description: `Equity buyout to ${toName}`,
        contributor: fromName,
        contributorId: fromOwnerId,
        sourceAccount: "Equity Transfer",
        amount: -amount,
      });
    }

    return { ok: true };
  };

  return (
    <EntityCtx.Provider value={{
      properties, setProperties,
      units, setUnits,
      tenants, setTenants, addTenant, updateTenant,
      contracts, setContracts, addContract, updateContract, getActiveContract, getActiveContracts,
      owners, setOwners, updateOwner,
      updateProperty, updatePropertyPhotos,
      updateUnit,
      maintenanceLogs, logMaintenance, addMaintenanceLog, updateMaintenanceLog,
      // Capital history
      capitalContributions, setCapitalContributions,
      developmentCharges, setDevelopmentCharges,
      equityTransfers, setEquityTransfers,
      // CRUD helpers
      addCapitalContribution,
      updateCapitalContribution,
      deleteCapitalContribution,
      addDevelopmentCharge,
      updateDevelopmentCharge,
      deleteDevelopmentCharge,
      transferEquity,
    }}>
      {children}
    </EntityCtx.Provider>
  );
}
