import { useState, useEffect } from "react";
import { useApp, useNav }      from "../context/AppContext";
import { Badge }               from "../components/ui/Badge";
import { fmt }                 from "../utils/format";
import { TODAY, daysUntil }    from "../utils/dates";
import { renewalUrgency }      from "../utils/businessRules";
import { useEscapeKey }        from "../utils/hooks";
import { NewLeaseDrawer }      from "../components/leases/NewLeaseDrawer";

const COMM_TYPES = ["Call", "WhatsApp", "Email", "Visit", "Notice", "Other"];

function TenantDrawer({ tenant, contract, allContracts, cheques, commsMap, onAddComm, onClose }) {
  useEscapeKey(onClose);
  const [tab, setTab] = useState("details");
  // Comms
  const tenantComms = (commsMap[tenant.id] || []);
  const [commType,  setCommType]  = useState("Call");
  const [commNotes, setCommNotes] = useState("");
  const [commDate,  setCommDate]  = useState(TODAY);

  const tenantCheques   = cheques.filter((c) => c.tenant === tenant.name);
  const tenantContracts = allContracts
    .filter((c) => c.tenantId === tenant.id)
    .sort((a, b) => (b.leaseStart > a.leaseStart ? 1 : -1));
  const daysLeft = daysUntil(contract?.leaseEnd);

  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer">
        <div className="drw-hd">
          <div className="drw-t">{tenant.name}</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="drw-bd">
          {contract && <Badge s={contract.status} />}

          {/* Tab bar */}
          <div style={{ display: "flex", gap: 4, marginTop: 12, marginBottom: 12, flexWrap: "wrap" }}>
            {[
              { key: "details",   label: "Details" },
              { key: "cheques",   label: `Cheques (${tenantCheques.length})` },
              { key: "contracts", label: `Contracts (${tenantContracts.length})` },
              { key: "comms",     label: `Comms (${tenantComms.length})` },
            ].map((item) => (
              <button
                key={item.key}
                className={`btn ${tab === item.key ? "btn-p" : ""}`}
                style={{ fontSize: 11, padding: "4px 10px" }}
                onClick={() => setTab(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* ── Details tab ── */}
          {tab === "details" && (
            <div>
              <div className="info-row"><span className="info-lb">Type</span>        <span className="info-vl">{tenant.type}</span></div>
              <div className="info-row"><span className="info-lb">Unit</span>         <span className="info-vl">{contract?.unit ?? "—"} · {contract?.prop ?? "—"}</span></div>
              <div className="info-row"><span className="info-lb">Phone</span>        <span className="info-vl">{tenant.phone}</span></div>
              {tenant.phone2         && <div className="info-row"><span className="info-lb">Phone 2</span>       <span className="info-vl">{tenant.phone2}</span></div>}
              {tenant.companyContact && <div className="info-row"><span className="info-lb">Contact Person</span><span className="info-vl">{tenant.companyContact}</span></div>}
              {tenant.workplace      && <div className="info-row"><span className="info-lb">Place of Work</span> <span className="info-vl">{tenant.workplace}</span></div>}
              <div className="info-row"><span className="info-lb">Email</span>        <span className="info-vl">{tenant.email}</span></div>
              <div className="info-row"><span className="info-lb">Emirates ID</span>  <span className="info-vl">{tenant.emiratesId}</span></div>
              <div className="info-row"><span className="info-lb">Nationality</span>  <span className="info-vl">{tenant.nationality}</span></div>

              {contract && (
                <>
                  <div style={{ marginTop: 10, marginBottom: 6, fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                    Current Lease
                  </div>
                  <div className="info-row"><span className="info-lb">Lease Start</span>  <span className="info-vl">{contract.leaseStart}</span></div>
                  <div className="info-row"><span className="info-lb">Lease End</span>    <span className="info-vl">{contract.leaseEnd}</span></div>
                  <div className="info-row">
                    <span className="info-lb">Days Left</span>
                    <span className="info-vl" style={{ color: daysLeft <= 30 ? "#DC2626" : daysLeft <= 60 ? "#D97706" : "inherit" }}>
                      {daysLeft}d
                    </span>
                  </div>
                  <div className="info-row"><span className="info-lb">Annual Rent</span>  <span className="info-vl" style={{ fontWeight: 800 }}>{fmt(contract.rent)}</span></div>
                  <div className="info-row"><span className="info-lb">Payment</span>       <span className="info-vl">{contract.paymentFrequency} · {contract.chequeCount} cheque(s)</span></div>
                  {contract.securityDeposit > 0 && (
                    <div className="info-row"><span className="info-lb">Security Deposit</span> <span className="info-vl">{fmt(contract.securityDeposit)}</span></div>
                  )}
                  <div className="info-row"><span className="info-lb">VAT</span>           <span className="info-vl">{contract.vatRate > 0 ? `${contract.vatRate}% applicable` : "Exempt"}</span></div>
                  {contract.rentFreezeTo && (
                    <div className="info-row"><span className="info-lb">Rent Freeze To</span>  <span className="info-vl">{contract.rentFreezeTo}</span></div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── Cheques tab ── */}
          {tab === "cheques" && (
            <div>
              {tenantCheques.length === 0 ? (
                <div style={{ color: "var(--tx3)", fontSize: 12, textAlign: "center", padding: 20 }}>No cheques found.</div>
              ) : (() => {
                const sorted = [...tenantCheques].sort((a, b) => (a.due < b.due ? -1 : 1));
                const subsByParent = {};
                sorted.forEach((c) => {
                  if (c.replacesId) {
                    if (!subsByParent[c.replacesId]) subsByParent[c.replacesId] = [];
                    subsByParent[c.replacesId].push(c);
                  }
                });
                Object.values(subsByParent).forEach((arr) => arr.sort((a, b) => (a.due < b.due ? -1 : 1)));
                const rootItems = sorted.filter((c) => !c.replacesId);
                return rootItems.flatMap((c, i) => {
                  const subs = subsByParent[c.id] || [];
                  return [
                    <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: subs.length === 0 ? "1px solid var(--bd)" : "none" }}>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "var(--tx)" }}>{i + 1}. {c.no}</div>
                        <div style={{ fontSize: 10, color: "var(--tx3)" }}>Due {c.due}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 12, fontWeight: 800 }}>{fmt(c.totalWithVat || c.amount)}</div>
                        {c.vatAmount > 0 && (
                          <div style={{ fontSize: 10, color: "#D97706" }}>incl. {fmt(c.vatAmount)} VAT</div>
                        )}
                        {subs.length > 0
                          ? <span style={{ fontSize: 10, fontWeight: 700, color: "var(--tx2)", background: "var(--sf2)", border: "1px solid var(--bd)", borderRadius: 4, padding: "1px 5px" }}>Substituted</span>
                          : <Badge s={c.status} />
                        }
                      </div>
                    </div>,
                    ...subs.map((sub, si) => (
                      <div key={sub.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0 5px 16px", borderBottom: "1px solid var(--bd)" }}>
                        <div>
                          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--tx2)" }}>{i + 1}{String.fromCharCode(97 + si)}. {sub.no}</div>
                          <div style={{ fontSize: 10, color: "var(--tx3)" }}>Due {sub.due}</div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: 11, fontWeight: 700 }}>{fmt(sub.totalWithVat || sub.amount)}</div>
                          {sub.vatAmount > 0 && (
                            <div style={{ fontSize: 10, color: "#D97706" }}>incl. {fmt(sub.vatAmount)} VAT</div>
                          )}
                          <Badge s={sub.status} />
                        </div>
                      </div>
                    )),
                  ];
                });
              })()}
            </div>
          )}

          {/* ── Contracts tab ── */}
          {tab === "contracts" && (
            <div>
              {tenantContracts.length === 0 ? (
                <div style={{ color: "var(--tx3)", fontSize: 12, textAlign: "center", padding: 20 }}>No contracts found.</div>
              ) : tenantContracts.map((c) => (
                <div key={c.id} style={{ borderBottom: "1px solid var(--bd)", paddingBottom: 10, marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--tx)" }}>
                        {c.contractNo || "No Contract #"} · {c.unit}
                      </div>
                      <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 2 }}>
                        {c.leaseStart} → {c.leaseEnd}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 11, fontWeight: 800 }}>{fmt(c.rent)}/yr</div>
                      <Badge s={c.status} />
                    </div>
                  </div>
                  {c.history && c.history.length > 0 && (
                    <div style={{ marginTop: 6 }}>
                      {c.history.map((h, i) => (
                        <div key={i} className="hist-item">{h}</div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {/* ── Comms tab ── */}
          {tab === "comms" && (
            <div>
              {/* Add new comm entry */}
              <div style={{ padding: "10px", background: "var(--sf2)", borderRadius: 8, marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", marginBottom: 8, textTransform: "uppercase" }}>Log Communication</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <select className="form-in" style={{ fontSize: 11, flex: "0 0 100px" }} value={commType} onChange={(e) => setCommType(e.target.value)}>
                    {COMM_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <input className="form-in" type="date" style={{ fontSize: 11, flex: "0 0 130px" }} value={commDate} onChange={(e) => setCommDate(e.target.value)} />
                  <input
                    className="form-in"
                    placeholder="Notes…"
                    style={{ fontSize: 11, flex: "1 1 160px" }}
                    value={commNotes}
                    onChange={(e) => setCommNotes(e.target.value)}
                  />
                  <button
                    className="btn btn-p"
                    style={{ fontSize: 11 }}
                    onClick={() => {
                      if (!commNotes.trim()) return;
                      onAddComm(tenant.id, { id: `comm_${crypto.randomUUID()}`, date: commDate, type: commType, notes: commNotes.trim() });
                      setCommNotes("");
                    }}
                  >+ Log</button>
                </div>
              </div>
              {/* Existing comms */}
              {tenantComms.length === 0 ? (
                <div style={{ color: "var(--tx3)", fontSize: 12, textAlign: "center", padding: 16 }}>No communications logged yet.</div>
              ) : (
                <div>
                  {tenantComms.map((c) => (
                    <div key={c.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--bd)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: "var(--ac)" }}>{c.type}</span>
                        <span style={{ fontSize: 10, color: "var(--tx3)" }}>{c.date}</span>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--tx)", marginTop: 3 }}>{c.notes}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function TenantsPage() {
  const { tenants, cheques, contracts, getActiveContract, role, comms, addComm } = useApp();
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
    const c = getActiveContract(t.id);
    const matchSearch = !debouncedSearch || [t.name, c?.unit, c?.prop].some((v) =>
      v?.toLowerCase().includes(debouncedSearch.toLowerCase())
    );
    const matchFilter = filter === "All" || c?.status === filter;
    return matchSearch && matchFilter;
  });

  return (
    <>
      <div className="ph">
        <div className="ph-t">Tenants</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div className="ph-s">Search by name, phone, or Emirates ID. Click a row to view lease and cheque history. · {tenants.length} total</div>
          {(role === "admin" || role === "leasing") && (
            <button className="btn btn-p" style={{ fontSize: 12 }} onClick={() => setShowNewLease(true)}>
              + New Lease
            </button>
          )}
        </div>
      </div>

      {/* Search + filter bar */}
      <div className="card" style={{ padding: "10px 14px" }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input
            className="form-in"
            placeholder="Search tenant, unit, property…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, minWidth: 180 }}
          />
          <div style={{ display: "flex", gap: 4 }}>
            {STATUS_FILTERS.map((f) => (
              <button
                key={f}
                className={`btn ${filter === f ? "btn-p" : ""}`}
                style={{ fontSize: 11, padding: "4px 10px" }}
                onClick={() => setFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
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
          const c        = getActiveContract(t.id);
          const daysLeft = daysUntil(c?.leaseEnd);
          const urgency  = renewalUrgency(daysLeft);
          const urgencyColor = urgency === "Urgent" ? "#DC2626" : urgency === "High" ? "#D97706" : "#2563EB";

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
                <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 2 }}>
                  {c?.unit ?? "—"} · {c?.prop ?? "—"}
                </div>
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
                <div style={{ fontSize: 12, fontWeight: 800, color: "var(--tx)" }}>{fmt(c?.rent ?? 0)}/yr</div>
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
