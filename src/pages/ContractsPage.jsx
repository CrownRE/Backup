import { useState, useMemo, useEffect } from "react";
import { useApp }                      from "../context/AppContext";
import { useNav }                      from "../context/AppContext";
import { Badge, EmptyState, VTog }     from "../components/ui/Badge";
import { fmt }                         from "../utils/format";
import { TODAY, daysUntil, addDays }   from "../utils/dates";
import { RenewalLeaseDrawer }          from "../components/leases/RenewalLeaseDrawer";
import { TerminateContractDrawer }     from "../components/leases/TerminateContractDrawer";
import { AmendContractDrawer }         from "../components/leases/AmendContractDrawer";
import { RenewalsTable }               from "../components/renewals/RenewalsTable";
import { NoticesArchive }              from "../components/renewals/NoticesArchive";

export function ContractsPage() {
  const { contracts, tenants, properties, role } = useApp();
  const { setNav } = useNav();

  const [contractTab,     setContractTab]     = useState("contracts"); // "contracts" | "renewals"
  const [search,          setSearch]          = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [propFilter,  setPropFilter]  = useState("All");
  const [renewalFor,   setRenewalFor]  = useState(null);
  const [terminateFor, setTerminateFor] = useState(null);
  const [amendFor,     setAmendFor]    = useState(null);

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
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input
            className="form-in"
            placeholder="Search tenant, unit, contract #…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, minWidth: 180 }}
          />
          <select className="form-in" style={{ width: "auto" }}
            value={propFilter} onChange={(e) => setPropFilter(e.target.value)}>
            <option value="All">All Properties</option>
            {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <div style={{ display: "flex", gap: 4 }}>
            {STATUS_OPTS.map((s) => (
              <button
                key={s}
                className={`btn ${statusFilter === s ? "btn-p" : ""}`}
                style={{ fontSize: 11, padding: "4px 10px" }}
                onClick={() => setStatusFilter(s)}
              >
                {s}
              </button>
            ))}
          </div>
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
                return (
                  <tr key={c.id} style={ejari ? { background: "rgba(220,38,38,0.04)" } : {}}>
                    <td>
                      <div
                        className="td-m"
                        style={{ cursor: "pointer", color: "var(--ac)", textDecoration: "underline" }}
                        onClick={() => setNav("tenants", { openTenantId: c.tenantId })}
                        title="Go to tenant details"
                      >
                        {c.tenant}
                      </div>
                    </td>
                    <td style={{ fontFamily: "monospace", fontSize: 12 }}>{c.unit}</td>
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
                      <td>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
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
                          {["Active", "Pending"].includes(c.status) && canTerminate && t && (
                            <button
                              className="btn"
                              style={{ fontSize: 10, padding: "3px 8px", color: "#DC2626", borderColor: "#FECACA" }}
                              onClick={() => setTerminateFor({ tenant: t, contract: c })}
                            >
                              Terminate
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
      {amendFor && (
        <AmendContractDrawer
          tenant={amendFor.tenant}
          contract={amendFor.contract}
          onClose={() => setAmendFor(null)}
        />
      )}
    </>
  );
}
