import { useState, useEffect } from "react";
import { useApp, useNav }      from "../context/AppContext";
import { Badge }               from "../components/ui/Badge";
import { fmt }                 from "../utils/format";
import { daysUntil }           from "../utils/dates";
import { renewalUrgency, urgencyColor } from "../utils/businessRules";
import { NewLeaseDrawer }      from "../components/leases/NewLeaseDrawer";
import { StatusButtonGroup }  from "../components/filters/StatusButtonGroup";
import { TenantDrawer }       from "../components/tenants/TenantDrawer";

export function TenantsPage() {
  const { tenants, cheques, contracts, getActiveContract, getActiveContracts, role, comms, addComm } = useApp();
  const { navParam } = useNav();
  const [search,          setSearch]       = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter,       setFilter]       = useState("All");
  const [selected,     setSelected]     = useState(null);
  const [showNewLease, setShowNewLease] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 150);
    return () => clearTimeout(t);
  }, [search]);

  // Auto-open tenant drawer when navigated here from Contracts page
  useEffect(() => {
    if (navParam?.openTenantId) {
      const t = tenants.find((t) => t.id === navParam.openTenantId);
      if (t) setSelected(t);
    }
  }, [navParam, tenants]);

  const STATUS_FILTERS = ["All", "Active", "Pending"];

  const list = tenants.filter((t) => {
    const cts = getActiveContracts(t.id);
    const c   = cts[0];
    const matchSearch = !debouncedSearch || [t.name, ...cts.map((x) => x.unit), ...cts.map((x) => x.prop)].some((v) =>
      v?.toLowerCase().includes(debouncedSearch.toLowerCase())
    );
    const matchFilter = filter === "All" || cts.some((x) => x.status === filter);
    return matchSearch && matchFilter;
  });

  return (
    <>
      <div className="ph">
        <div className="ph-t">Tenants</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div className="ph-s">Search by name or phone. Click a row to view lease and cheque history. · {tenants.length} total</div>
          {(role === "admin" || role === "leasing") && (
            <button className="btn btn-p" style={{ fontSize: 12 }} onClick={() => setShowNewLease(true)}>
              + New Lease
            </button>
          )}
        </div>
      </div>

      {/* Search + filter bar */}
      <div className="card" style={{ padding: "10px 14px" }}>
        <div className="flex-row flex-wrap">
          <input
            className="form-in"
            placeholder="Search tenant, unit, property…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, minWidth: 180 }}
          />
          <StatusButtonGroup options={STATUS_FILTERS} value={filter} onChange={setFilter} />
        </div>
      </div>

      {/* Tenant list */}
      <div className="card">
        <div className="card-h"><span className="card-t">Tenants ({list.length})</span></div>

        {list.length === 0 && (
          <div style={{ padding: 20, color: "var(--tx3)", fontSize: 13, textAlign: "center" }}>
            No tenants match your search.
          </div>
        )}

        {list.map((t) => {
          const activeCts = getActiveContracts(t.id);
          const c         = activeCts[0]; // first contract for lease end / status display
          const daysLeft  = daysUntil(c?.leaseEnd);
          const urgency   = renewalUrgency(daysLeft);

          const unitLabel = activeCts.length > 1
            ? `${activeCts.length} units · ${[...new Set(activeCts.map((x) => x.prop))].join(", ")}`
            : [c?.unit, ...(c?.additionalUnitNames || []), ...(c?.subUnits?.map(s => s.unit) || [])].filter(Boolean).join(", ") + (c?.prop ? ` · ${c.prop}` : "") || "—";

          return (
            <div
              key={t.id}
              className="tr-it"
              style={{ cursor: "pointer" }}
              onClick={() => setSelected(t)}
            >
              {/* Type icon */}
              <div className="tr-ic" style={{
                background: t.type === "Industrial" ? "#F5F3FF"
                          : t.type === "Residential" ? "#ECFDF5" : "#EFF6FF"
              }}>
                {t.type === "Industrial" ? "🏭" : t.type === "Residential" ? "🏡" : "🏢"}
              </div>

              {/* Main info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--tx)" }}>{t.name}</div>
                <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 2 }}>{unitLabel}</div>
              </div>

              {/* Lease end + days */}
              <div style={{ textAlign: "center", minWidth: 70 }}>
                <div style={{ fontSize: 11, color: "var(--tx3)" }}>{c?.leaseEnd ?? "—"}</div>
                {urgency ? (
                  <div style={{ fontSize: 10, fontWeight: 700, color: urgencyColor, marginTop: 2 }}>
                    {daysLeft}d · {urgency}
                  </div>
                ) : (
                  <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 2 }}>{daysLeft}d left</div>
                )}
              </div>

              {/* Rent + status */}
              <div style={{ textAlign: "right", minWidth: 90 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "var(--tx)" }}>{fmt(c?.totalRent ?? c?.rent ?? 0)}/yr</div>
                <Badge s={c?.status ?? "—"} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Tenant detail drawer */}
      {selected && (
        <TenantDrawer
          tenant={selected}
          contract={getActiveContract(selected.id)}
          allContracts={contracts}
          cheques={cheques}
          commsMap={comms}
          onAddComm={addComm}
          onClose={() => setSelected(null)}
        />
      )}

      {/* New Lease drawer */}
      {showNewLease && <NewLeaseDrawer onClose={() => setShowNewLease(false)} />}
    </>
  );
}
