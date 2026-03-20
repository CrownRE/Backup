import { useState, useMemo, useEffect } from "react";
import { useApp }                      from "../context/AppContext";
import { useNav }                      from "../context/AppContext";
import { usePermission }               from "../hooks/usePermission";
import { Badge, EmptyState, VTog }     from "../components/ui/Badge";
import { fmt }                         from "../utils/format";
import { TODAY, daysUntil, addDays }   from "../utils/dates";
import { RenewalLeaseDrawer }          from "../components/leases/RenewalLeaseDrawer";
import { TerminateContractDrawer }     from "../components/leases/TerminateContractDrawer";
import { AttestContractDrawer }        from "../components/leases/AttestContractDrawer";
import { ReactivateContractDrawer }   from "../components/leases/ReactivateContractDrawer";
import { AmendContractDrawer }         from "../components/leases/AmendContractDrawer";
import { RevertAmendmentDrawer }      from "../components/leases/RevertAmendmentDrawer";
import { EditContractDrawer }         from "../components/leases/EditContractDrawer";
import { ContractDetailDrawer }      from "../components/leases/ContractDetailDrawer";
import { RenewalsTable }               from "../components/renewals/RenewalsTable";
import { NoticesArchive }              from "../components/renewals/NoticesArchive";
import { PropertyFilter }             from "../components/filters/PropertyFilter";
import { StatusButtonGroup }          from "../components/filters/StatusButtonGroup";

export function ContractsPage() {
  const { contracts, tenants, properties, role, cheques, setCheques, setContracts, setUnits, setTenants } = useApp();
  const { canForceDelete } = usePermission();
  const { setNav } = useNav();

  const [contractTab,     setContractTab]     = useState("contracts"); // "contracts" | "renewals"
  const [search,          setSearch]          = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [propFilter,  setPropFilter]  = useState("All");
  const [renewalFor,   setRenewalFor]  = useState(null);
  const [terminateFor,  setTerminateFor]  = useState(null);
  const [reactivateFor, setReactivateFor] = useState(null);
  const [amendFor,       setAmendFor]       = useState(null);
  const [revertAmendFor, setRevertAmendFor] = useState(null);
  const [attestFor,      setAttestFor]      = useState(null);
  const [editFor,        setEditFor]        = useState(null);
  const [detailFor,      setDetailFor]      = useState(null);
  const [deleteTarget,   setDeleteTarget]   = useState(null);

  const getContractCheques = (c) => cheques.filter(ch =>
    ch.contractId === c.id ||
    (!ch.contractId && ch.tenant === c.tenant &&
      ch.due >= c.leaseStart && ch.due <= c.leaseEnd)
  );

  const handleForceDelete = () => {
    const c = deleteTarget.contract;
    setCheques(cs => cs.filter(ch =>
      !(ch.contractId === c.id ||
        (!ch.contractId && ch.tenant === c.tenant &&
          ch.due >= c.leaseStart && ch.due <= c.leaseEnd))
    ));
    setContracts(cs => cs.filter(ct => ct.id !== c.id));
    const unitIds = [c.unitId, ...(c.additionalUnitIds || [])].filter(Boolean);
    setUnits(us => us.map(u =>
      unitIds.includes(u.id) ? { ...u, status: "Vacant" } : u
    ));
    setTenants(ts => ts.map(t =>
      t.id === c.tenantId && t.activeContractId === c.id
        ? { ...t, activeContractId: null }
        : t
    ));
    setDeleteTarget(null);
  };

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 150);
    return () => clearTimeout(t);
  }, [search]);

  const STATUS_OPTS  = ["All", "Active", "Pending", "Expired", "Terminated"];
  const canAct       = ["admin", "leasing", "manager"].includes(role);
  const canTerminate = ["admin", "manager"].includes(role);

  // Ejari overdue: Pending with no contractNo and past 90-day registration window
  const ejariOverdue = contracts.filter(
    (c) => c.status === "Pending" && !c.contractNo && addDays(c.leaseStart, 90) < TODAY
  );

  const filtered = useMemo(() => {
    return contracts.filter((c) => {
      const matchStatus = statusFilter === "All" || c.status === statusFilter;
      const matchProp   = propFilter   === "All" || c.propId === propFilter;
      const matchSearch = !debouncedSearch || [c.tenant, c.unit, c.prop, c.contractNo].some((v) =>
        v?.toLowerCase().includes(debouncedSearch.toLowerCase())
      );
      return matchStatus && matchProp && matchSearch;
    }).map((c) => ({
      ...c,
      daysLeft: daysUntil(c.leaseEnd),
    })).sort((a, b) => (a.leaseEnd > b.leaseEnd ? 1 : -1));
  }, [contracts, statusFilter, propFilter, debouncedSearch]);

  const getTenant = (c) => tenants.find((t) => t.id === c.tenantId);

  const isEjariAlert = (c) =>
    c.status === "Pending" && !c.contractNo && addDays(c.leaseStart, 90) < TODAY;

  return (
    <>
      <div className="ph">
        <div className="ph-t">Contracts</div>
        <div className="ph-s">Active contracts expiring within 90 days are highlighted. Use Renew to start a renewal wizard. · {contracts.length} total</div>
      </div>

      <VTog
        opts={[{ v: "contracts", l: "Contracts" }, { v: "renewals", l: "Renewals" }]}
        val={contractTab}
        set={setContractTab}
      />

      {contractTab === "renewals" && <><RenewalsTable /><NoticesArchive /></>}

      {contractTab === "contracts" && <>

      {/* Ejari Attestation Alert */}
      {ejariOverdue.length > 0 && (
        <div style={{
          background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 10,
          padding: "12px 16px", marginBottom: 16,
        }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: "#DC2626", marginBottom: 6 }}>
            ⚠ Ejari Registration Overdue — {ejariOverdue.length} contract{ejariOverdue.length !== 1 ? "s" : ""}
          </div>
          {ejariOverdue.map((c) => (
            <div key={c.id} style={{ fontSize: 12, color: "#7F1D1D", marginBottom: 3 }}>
              · {c.tenant} — {c.unit} ({c.prop}) — started {c.leaseStart}, deadline {addDays(c.leaseStart, 90)}
            </div>
          ))}
          <div style={{ fontSize: 11, color: "#991B1B", marginTop: 6 }}>
            UAE law requires Ejari registration within 90 days of lease start. Enter the contract number to resolve.
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="card" style={{ padding: "10px 14px" }}>
        <div className="flex-row flex-wrap">
          <input
            className="form-in"
            placeholder="Search tenant, unit, contract #…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, minWidth: 180 }}
          />
          <PropertyFilter properties={properties} value={propFilter} onChange={setPropFilter} valueKey="id" style={{ width: "auto" }} />
          <StatusButtonGroup options={STATUS_OPTS} value={statusFilter} onChange={setStatusFilter} />
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="card-h">
          <span className="card-t">Contracts ({filtered.length})</span>
        </div>
        <div className="tbl">
          <table>
            <thead>
              <tr>
                <th>Tenant</th>
                <th>Unit</th>
                <th>Property</th>
                <th>Contract #</th>
                <th>Lease Period</th>
                <th style={{ textAlign: "right" }}>Annual Rent</th>
                <th>Status</th>
                <th>Days Left</th>
                {canAct && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const t       = getTenant(c);
                const ejari   = isEjariAlert(c);
                const unitLabel = [c.unit, ...(c.additionalUnitNames || []), ...(c.subUnits?.map(s => s.unit) || [])].filter(Boolean).join(", ");
                return (
                  <tr key={c.id}
                    style={{ cursor: "pointer", ...(ejari ? { background: "rgba(220,38,38,0.04)" } : {}) }}
                    onClick={() => setDetailFor({ contract: c, tenant: t })}
                  >
                    <td>
                      <div
                        className="td-m"
                        style={{ cursor: "pointer", color: "var(--ac)", textDecoration: "underline" }}
                        onClick={(e) => { e.stopPropagation(); setNav("tenants", { openTenantId: c.tenantId }); }}
                        title="Go to tenant details"
                      >
                        {c.tenant}
                      </div>
                    </td>
                    <td style={{ fontFamily: "monospace", fontSize: 12 }}>{unitLabel}</td>
                    <td style={{ fontSize: 12 }}>{c.prop}</td>
                    <td style={{ fontFamily: "monospace", fontSize: 11 }}>
                      {c.contractNo ? (
                        <span style={{ color: "var(--tx)" }}>{c.contractNo}</span>
                      ) : (
                        <span style={{ color: ejari ? "#DC2626" : "var(--tx3)", fontWeight: ejari ? 700 : 400 }}>
                          {ejari ? "⚠ EJARI DUE" : "—"}
                        </span>
                      )}
                    </td>
                    <td style={{ fontSize: 11 }}>{c.leaseStart} → {c.leaseEnd}</td>
                    <td className="td-a" style={{ fontWeight: 800 }}>
                      {fmt(c.rent)}
                      {(() => {
                        const vat     = c.vatRate ? Math.round(c.rent * c.vatRate / 100) : 0;
                        const deposit = c.securityDeposit || 0;
                        if (!vat && !deposit) return null;
                        return (
                          <div style={{ fontSize: 10, color: "var(--tx3)", fontWeight: 400, marginTop: 1, lineHeight: 1.4 }}>
                            {vat > 0     && <span>+{fmt(vat)} VAT</span>}
                            {vat > 0 && deposit > 0 && " · "}
                            {deposit > 0 && <span style={{ color: "#059669" }}>+{fmt(deposit)} dep.</span>}
                            <span style={{ color: "var(--ac)", fontWeight: 600 }}> = {fmt(c.rent + vat + deposit)}</span>
                          </div>
                        );
                      })()}
                    </td>
                    <td><Badge s={c.status} /></td>
                    <td>
                      {c.daysLeft !== null ? (
                        <span style={{
                          fontWeight: 700,
                          color: c.daysLeft < 0 ? "#6B7280"
                               : c.daysLeft < 30 ? "#DC2626"
                               : c.daysLeft < 60 ? "#D97706" : "var(--tx2)",
                        }}>
                          {c.daysLeft < 0 ? `${Math.abs(c.daysLeft)}d ago` : `${c.daysLeft}d`}
                        </span>
                      ) : "—"}
                    </td>
                    {canAct && (
                      <td onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {["Active", "Pending"].includes(c.status) && role === "admin" && t && (
                            <button
                              className="btn"
                              style={{ fontSize: 10, padding: "3px 8px", color: "#7C3AED", borderColor: "#DDD6FE" }}
                              onClick={() => setEditFor({ tenant: t, contract: c })}
                            >
                              Edit
                            </button>
                          )}
                          {canForceDelete && (() => {
                            const cCheques = getContractCheques(c);
                            const hasCollected = cCheques.some(ch => ch.status === "Collected");
                            return (
                              <button
                                className="btn"
                                style={{ fontSize: 10, padding: "3px 8px", background: hasCollected ? undefined : "#DC2626", color: hasCollected ? "#DC2626" : "#fff", borderColor: "#FECACA", opacity: hasCollected ? 0.4 : 1 }}
                                disabled={hasCollected}
                                title={hasCollected ? "Cannot delete: cheques have been collected" : "Force delete this contract"}
                                onClick={() => setDeleteTarget({ contract: c, chequeCount: cCheques.length })}
                              >
                                Delete
                              </button>
                            );
                          })()}
                          {c.status === "Active" && c.daysLeft <= 90 && t && (
                            <button
                              className="btn btn-p"
                              style={{ fontSize: 10, padding: "3px 8px", background: "#16A34A", borderColor: "#16A34A" }}
                              onClick={() => setRenewalFor({ tenant: t, contract: c })}
                            >
                              Renew
                            </button>
                          )}
                          {c.status === "Active" && t && (
                            <button
                              className="btn"
                              style={{ fontSize: 10, padding: "3px 8px" }}
                              onClick={() => setAmendFor({ tenant: t, contract: c })}
                            >
                              Amend
                            </button>
                          )}
                          {c.status === "Active" && c.previousRent && canTerminate && (
                            <button
                              className="btn"
                              style={{ fontSize: 10, padding: "3px 8px", color: "#2563EB", borderColor: "#BFDBFE" }}
                              onClick={() => setRevertAmendFor(c)}
                            >
                              Revert Amend
                            </button>
                          )}
                          {c.status === "Pending" && canAct && t && (
                            <button
                              className="btn btn-p"
                              style={{ fontSize: 10, padding: "3px 8px" }}
                              onClick={() => setAttestFor({ tenant: t, contract: c })}
                            >
                              Complete Attestation
                            </button>
                          )}
                          {["Active", "Pending"].includes(c.status) && canTerminate && t && (
                            <button
                              className="btn"
                              style={{ fontSize: 10, padding: "3px 8px", color: "#DC2626", borderColor: "#FECACA" }}
                              onClick={() => setTerminateFor({ tenant: t, contract: c })}
                            >
                              Terminate
                            </button>
                          )}
                          {c.status === "Terminated" && canTerminate && (
                            <button
                              className="btn"
                              style={{ fontSize: 10, padding: "3px 8px", color: "#16A34A", borderColor: "#BBF7D0" }}
                              onClick={() => setReactivateFor(c)}
                            >
                              Reactivate
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={canAct ? 9 : 8}>
                    <EmptyState icon="📄" message="No contracts found"
                      sub="Try clearing the filters, or create a new lease from the Tenants page." />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      </>}

      {attestFor && (
        <AttestContractDrawer
          contract={attestFor.contract}
          tenant={attestFor.tenant}
          onClose={() => setAttestFor(null)}
        />
      )}
      {renewalFor && (
        <RenewalLeaseDrawer
          tenant={renewalFor.tenant}
          contract={renewalFor.contract}
          onClose={() => setRenewalFor(null)}
        />
      )}
      {terminateFor && (
        <TerminateContractDrawer
          tenant={terminateFor.tenant}
          contract={terminateFor.contract}
          onClose={() => setTerminateFor(null)}
        />
      )}
      {reactivateFor && (
        <ReactivateContractDrawer
          contract={reactivateFor}
          onClose={() => setReactivateFor(null)}
        />
      )}
      {amendFor && (
        <AmendContractDrawer
          tenant={amendFor.tenant}
          contract={amendFor.contract}
          onClose={() => setAmendFor(null)}
        />
      )}
      {revertAmendFor && (
        <RevertAmendmentDrawer
          contract={revertAmendFor}
          onClose={() => setRevertAmendFor(null)}
        />
      )}
      {editFor && (
        <EditContractDrawer
          tenant={editFor.tenant}
          contract={editFor.contract}
          onClose={() => setEditFor(null)}
        />
      )}
      {detailFor && (
        <ContractDetailDrawer
          contract={detailFor.contract}
          tenant={detailFor.tenant}
          onClose={() => setDetailFor(null)}
        />
      )}
      {deleteTarget && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 9999,
          display: "flex", alignItems: "center", justifyContent: "center" }}
          onClick={() => setDeleteTarget(null)}>
          <div style={{ background: "var(--bg)", border: "1px solid var(--bd)", borderRadius: 8,
            padding: 24, minWidth: 320, maxWidth: 420 }}
            onClick={e => e.stopPropagation()}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12, color: "#DC2626" }}>
              Force Delete Contract
            </div>
            <div style={{ fontSize: 12, color: "var(--tx2)", marginBottom: 16, lineHeight: 1.6 }}>
              This will permanently delete:<br/>
              <strong>{deleteTarget.contract.unit}</strong> — {deleteTarget.contract.tenant}<br/>
              <strong>{deleteTarget.chequeCount} cheque{deleteTarget.chequeCount !== 1 ? "s" : ""}</strong> (all statuses)<br/>
              Unit will be reset to <strong>Vacant</strong>.
              <br/><br/>
              <span style={{ color: "#DC2626" }}>This cannot be undone.</span>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button className="btn" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="btn" style={{ background: "#DC2626", color: "#fff", border: "none" }} onClick={handleForceDelete}>Delete Permanently</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
