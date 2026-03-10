import { useState } from "react";
import { useApp, useNav }  from "../context/AppContext";
import { Badge, VTog }     from "../components/ui/Badge";
import { fmt, pct }        from "../utils/format";
import { conflictWarning } from "../utils/businessRules";
import { NewPropertyDrawer }  from "../components/properties/NewPropertyDrawer";
import { NewUnitDrawer }      from "../components/units/NewUnitDrawer";
import { MaintenanceDrawer }  from "../components/properties/MaintenanceDrawer";
import { UnitsView }          from "./UnitsPage";

export function PropertiesPage() {
  const { units, role, properties, maintenanceLogs } = useApp();
  const { setNav } = useNav();
  const [propTab,        setPropTab]        = useState("properties"); // "properties" | "units"
  const [expanded,       setExpanded]       = useState(null);
  const [showNewProp,    setShowNewProp]    = useState(false);
  const [addUnitFor,     setAddUnitFor]     = useState(null);
  const [maintenanceFor, setMaintenanceFor] = useState(null);

  return (
    <>
      <div className="ph">
        <div className="ph-t">Properties</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div className="ph-s">{properties.length} properties · {units.length} units</div>
          {role === "admin" && propTab === "properties" && (
            <button className="btn btn-p" style={{ fontSize: 12 }} onClick={() => setShowNewProp(true)}>
              + New Property
            </button>
          )}
        </div>
      </div>

      <VTog
        opts={[{ v: "properties", l: "Properties" }, { v: "units", l: "Units" }]}
        val={propTab}
        set={setPropTab}
      />

      {propTab === "units" && <UnitsView />}

      {propTab === "properties" && properties.map((p) => {
        const propUnits  = units.filter((u) => u.propId === p.id);
        const occupied   = propUnits.filter((u) => u.status === "Occupied").length;
        const vacant     = propUnits.filter((u) => u.status === "Vacant").length;
        const totalUnits = propUnits.length;
        const annualRent = propUnits.filter((u) => u.status === "Occupied")
          .reduce((s, u) => s + (u.actualRent || u.expectedRent || 0), 0);
        const conflict   = conflictWarning(p);
        const isOpen     = expanded === p.id;

        return (
          <div className="card" key={p.id} style={{ marginBottom: 12 }}>
            {/* Card header */}
            <div
              className="card-h"
              style={{ cursor: "pointer", userSelect: "none" }}
              onClick={() => setExpanded(isOpen ? null : p.id)}
            >
              <div>
                <div className="card-t">{p.name}</div>
                <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>📍 {p.area} · {p.type}</div>
              </div>
              <span style={{ fontSize: 13, color: "var(--tx3)" }}>{isOpen ? "▲" : "▼"}</span>
            </div>

            {/* Summary chips */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", padding: "10px 14px", borderBottom: "1px solid var(--bd)" }}>
              <div className="stat-chip"><span className="chip-lb">Occupancy</span><span className="chip-vl">{pct(occupied, totalUnits)}%</span></div>
              <div className="stat-chip"><span className="chip-lb">Units</span><span className="chip-vl">{occupied}/{totalUnits}</span></div>
              <div className="stat-chip"><span className="chip-lb">Vacant</span><span className="chip-vl" style={{ color: vacant > 0 ? "#DC2626" : "var(--tx)" }}>{vacant}</span></div>
              <div className="stat-chip"><span className="chip-lb">Annual Rent</span><span className="chip-vl">{fmt(annualRent)}</span></div>
              <div className="stat-chip"><span className="chip-lb">Status</span><span className="chip-vl">{p.propertyStatus || "Built"}</span></div>
              <div className="stat-chip"><span className="chip-lb">Bank</span><span className="chip-vl">{p.bank}</span></div>
            </div>

            {/* Owners + value */}
            <div style={{ padding: "8px 14px", display: "flex", gap: 8, flexWrap: "wrap", borderBottom: "1px solid var(--bd)" }}>
              {p.owners.map((o) => (
                <span key={o.name} style={{ fontSize: 11, fontWeight: 700, color: "var(--ac)", background: "var(--acb)", padding: "2px 10px", borderRadius: 20 }}>
                  {o.name} {o.pct}%
                </span>
              ))}
              <span style={{ fontSize: 11, color: "var(--tx3)", alignSelf: "center" }}>Value: {fmt(p.value || 0)}</span>
              {p.govNumber && (
                <span style={{ fontSize: 11, color: "var(--tx3)", alignSelf: "center" }}>Gov: {p.govNumber}</span>
              )}
              {p.mapsUrl && (
                <a href={p.mapsUrl} target="_blank" rel="noopener noreferrer"
                  style={{ fontSize: 11, color: "var(--ac)", alignSelf: "center" }}>📍 Map</a>
              )}
              {p.bankRepresentative && (
                <span style={{ fontSize: 11, color: "var(--tx3)", alignSelf: "center" }}>
                  Bank Rep: {p.bankRepresentative.name}
                </span>
              )}
            </div>

            {conflict && <div className="al al-b" style={{ margin: "8px 14px" }}>⚠ {conflict}</div>}

            {/* Occupancy bar */}
            <div style={{ padding: "8px 14px" }}>
              <div className="o-bar"><div className="o-fill" style={{ width: pct(occupied, totalUnits) + "%" }} /></div>
            </div>

            {/* Units list */}
            {isOpen && (
              <div style={{ padding: "0 14px 14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em" }}>Units</div>
                  {role === "admin" && !["Farm","Petrol Station","School"].includes(p.type) && (
                    <button className="btn btn-p" style={{ fontSize: 11 }} onClick={() => setAddUnitFor(p)}>+ Add Unit</button>
                  )}
                </div>
                <div style={{ display: "grid", gap: 5 }}>
                  {propUnits.map((u) => (
                    <div key={u.id} style={{
                      display: "flex", alignItems: "center", gap: 10,
                      padding: "8px 10px", borderRadius: 8,
                      background: u.status === "Vacant" ? "var(--sf2)" : "var(--sf)",
                      border: "1px solid var(--bd)",
                    }}>
                      <div style={{ minWidth: 80, fontWeight: 700, fontSize: 12, color: "var(--tx)" }}>{u.no}</div>
                      <div style={{ fontSize: 11, color: "var(--tx3)", minWidth: 70 }}>{u.type}</div>
                      <div style={{ fontSize: 11, color: "var(--tx3)", minWidth: 60 }}>{u.size} sqft</div>
                      <div style={{ flex: 1, fontSize: 12, color: "var(--tx)" }}>
                        {u.status === "Occupied" ? u.tenant : <span style={{ color: "var(--tx3)" }}>— Vacant —</span>}
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx)", minWidth: 80, textAlign: "right" }}>
                        {fmt(u.status === "Occupied" ? (u.actualRent || u.expectedRent || 0) : (u.expectedRent || 0))}/yr
                      </div>
                      <Badge s={u.status === "Occupied" ? "Active" : "Vacant"} />
                    </div>
                  ))}
                </div>
                <button className="btn btn-p" style={{ marginTop: 12, fontSize: 11 }} onClick={() => setNav("tenants")}>
                  View Tenants →
                </button>

                {/* Maintenance Log sub-section */}
                <div style={{ marginTop: 16, borderTop: "1px solid var(--bd)", paddingTop: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em" }}>
                      Maintenance Log
                    </div>
                    {(role === "admin" || role === "manager") && (
                      <button className="btn btn-p" style={{ fontSize: 11 }} onClick={() => setMaintenanceFor(p)}>
                        + Log Maintenance
                      </button>
                    )}
                  </div>

                  {(maintenanceLogs[p.id] || []).length === 0 ? (
                    <div style={{ fontSize: 11, color: "var(--tx3)", padding: "6px 0" }}>
                      No maintenance entries recorded.
                    </div>
                  ) : (
                    <div style={{ display: "grid", gap: 5 }}>
                      {(maintenanceLogs[p.id] || []).slice(0, 5).map((entry) => (
                        <div key={entry.id} style={{
                          display: "flex", alignItems: "flex-start", gap: 10,
                          padding: "8px 10px", borderRadius: 8,
                          background: "var(--sf2)", border: "1px solid var(--bd)",
                        }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: 12, color: "var(--tx)" }}>{entry.description}</div>
                            <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 2 }}>
                              {entry.date} · {entry.provider}
                            </div>
                          </div>
                          <div style={{ textAlign: "right", flexShrink: 0 }}>
                            <div style={{ fontWeight: 800, fontSize: 12, color: "var(--tx)" }}>{fmt(entry.cost)}</div>
                            <span style={{
                              fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 4,
                              background: entry.paidFromReserve ? "#DBEAFE" : "#FEF3C7",
                              color:      entry.paidFromReserve ? "#1E40AF" : "#92400E",
                              marginTop: 3, display: "inline-block",
                            }}>
                              {entry.paidFromReserve ? "From Reserve" : "Owner Expense"}
                            </span>
                          </div>
                        </div>
                      ))}
                      {(maintenanceLogs[p.id] || []).length > 5 && (
                        <div style={{ fontSize: 11, color: "var(--tx3)", textAlign: "center", padding: "4px 0" }}>
                          +{(maintenanceLogs[p.id] || []).length - 5} more entries
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Drawers */}
      {showNewProp    && <NewPropertyDrawer onClose={() => setShowNewProp(false)} />}
      {addUnitFor     && <NewUnitDrawer property={addUnitFor} onClose={() => setAddUnitFor(null)} />}
      {maintenanceFor && <MaintenanceDrawer property={maintenanceFor} onClose={() => setMaintenanceFor(null)} />}
    </>
  );
}
