import { useState, useMemo } from "react";
import { useApp }     from "../context/AppContext";
import { Badge }      from "../components/ui/Badge";
import { fmt }        from "../utils/format";
import { TODAY }      from "../utils/dates";
import { getFloorShortLabel } from "../utils/floors";
import { NewUnitDrawer } from "../components/units/NewUnitDrawer";
import { EditUnitDrawer } from "../components/units/EditUnitDrawer";

function LeadForm({ unit, onAdd, onClose }) {
  const [name,  setName]  = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const handle = () => {
    if (!name.trim()) return;
    onAdd({ id: `lead_${crypto.randomUUID()}`, unitId: unit.id, unit: unit.no, prop: unit.prop, name: name.trim(), phone: phone.trim(), notes: notes.trim(), date: TODAY, status: "Inquiry" });
    onClose();
  };
  return (
    <div style={{ padding: "10px 0", borderTop: "1px solid var(--bd)", marginTop: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", marginBottom: 6, textTransform: "uppercase" }}>Add Lead</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <input className="form-in" placeholder="Name *" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: "1 1 120px" }} />
        <input className="form-in" placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} style={{ flex: "1 1 110px" }} />
        <input className="form-in" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} style={{ flex: "2 1 180px" }} />
        <button className="btn btn-p" style={{ fontSize: 11 }} onClick={handle}>+ Add</button>
        <button className="btn" style={{ fontSize: 11 }} onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

const UNIT_TYPES   = ["All", "Shop", "Office", "Villa", "Apartment", "Warehouse", "Studio", "Retail"];
const STATUS_OPTS  = ["All", "Occupied", "Vacant"];

// Inline-editable row for Bulk Manager mode
function BulkRow({ unit, onChange, onDelete }) {
  return (
    <tr>
      <td><input className="form-in" style={{ minWidth: 80 }} value={unit.no}   onChange={(e) => onChange("no",   e.target.value)} /></td>
      <td>
        <select className="form-in" value={unit.type} onChange={(e) => onChange("type", e.target.value)}>
          {["Shop","Office","Villa","Apartment","Warehouse","Studio","Retail"].map((t) => <option key={t}>{t}</option>)}
        </select>
      </td>
      <td><input className="form-in" type="number" style={{ minWidth: 70 }} value={unit.size} onChange={(e) => onChange("size", parseInt(e.target.value) || 0)} /></td>
      <td><input className="form-in" type="number" style={{ minWidth: 80 }} value={unit.expectedRent} onChange={(e) => onChange("expectedRent", parseInt(e.target.value) || 0)} /></td>
      <td>
        <select className="form-in" value={unit.status} onChange={(e) => onChange("status", e.target.value)}>
          <option>Vacant</option><option>Occupied</option>
        </select>
      </td>
      <td style={{ color: "var(--tx3)", fontSize: 11 }}>{unit.tenant || "—"}</td>
      <td>
        <button className="btn" style={{ fontSize: 11, color: "#DC2626" }} onClick={onDelete}>✕</button>
      </td>
    </tr>
  );
}

export function UnitsView() {
  const { units, setUnits, role, properties, leads, addLead, updateLead } = useApp();
  const [propFilter,   setPropFilter]   = useState("All");
  const [typeFilter,   setTypeFilter]   = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [search,       setSearch]       = useState("");
  const [bulkMode,     setBulkMode]     = useState(false);
  const [addUnitFor,   setAddUnitFor]   = useState(null);  // property for NewUnitDrawer
  const [bulkEdits,    setBulkEdits]    = useState(null);  // local copy for bulk editing
  const [showLeadFor,  setShowLeadFor]  = useState(null);  // unit id showing add-lead form
  const [editUnit,     setEditUnit]     = useState(null);  // unit being edited

  // Enter bulk mode: clone current units for editing
  const enterBulk = () => {
    setBulkEdits(units.map((u) => ({ ...u })));
    setBulkMode(true);
  };
  const saveBulk = () => { setUnits(bulkEdits); setBulkMode(false); setBulkEdits(null); };
  const cancelBulk = () => { setBulkMode(false); setBulkEdits(null); };

  const editRow = (id, field, val) =>
    setBulkEdits((us) => us.map((u) => u.id === id ? { ...u, [field]: val } : u));
  const deleteRow = (id) =>
    setBulkEdits((us) => us.filter((u) => u.id !== id));

  const canAct      = ["admin", "leasing", "manager"].includes(role);
  const propOptions = ["All", ...properties.map((p) => p.name)];

  const list = (bulkMode ? bulkEdits : units).filter((u) => {
    if (propFilter   !== "All" && u.prop   !== propFilter)   return false;
    if (typeFilter   !== "All" && u.type   !== typeFilter)   return false;
    if (statusFilter !== "All" && u.status !== statusFilter) return false;
    if (search && ![u.no, u.tenant || "", u.prop].some((v) => v.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  });

  const vacantCount   = list.filter((u) => u.status === "Vacant").length;
  const occupiedCount = list.filter((u) => u.status === "Occupied").length;
  const totalRent     = list.filter((u) => u.status === "Occupied").reduce((s, u) => s + (u.actualRent || u.expectedRent || 0), 0);

  const grouped = propFilter === "All"
    ? properties.map((p) => ({ prop: p, items: list.filter((u) => u.propId === p.id) })).filter((g) => g.items.length > 0)
    : [{ prop: properties.find((p) => p.name === propFilter), items: list }];

  return (
    <>
      {/* Filters */}
      <div className="card" style={{ padding: "10px 14px" }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input className="form-in" placeholder="Search unit, tenant…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ minWidth: 160 }} />
          <select className="form-in" style={{ minWidth: 150 }} value={propFilter} onChange={(e) => setPropFilter(e.target.value)}>
            {propOptions.map((o) => <option key={o}>{o}</option>)}
          </select>
          <select className="form-in" style={{ minWidth: 120 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            {UNIT_TYPES.map((o) => <option key={o}>{o}</option>)}
          </select>
          <div style={{ display: "flex", gap: 4 }}>
            {STATUS_OPTS.map((s) => (
              <button key={s} className={`btn ${statusFilter === s ? "btn-p" : ""}`} style={{ fontSize: 11, padding: "4px 10px" }} onClick={() => setStatusFilter(s)}>{s}</button>
            ))}
          </div>
          {role === "admin" && !bulkMode && (
            <button className="btn btn-a" style={{ fontSize: 11, marginLeft: "auto" }} onClick={enterBulk}>Bulk Manager</button>
          )}
          {bulkMode && (
            <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
              <button className="btn btn-g" style={{ fontSize: 11 }} onClick={saveBulk}>Save All</button>
              <button className="btn"       style={{ fontSize: 11 }} onClick={cancelBulk}>Cancel</button>
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <div className="stat-chip"><span className="chip-lb">Showing</span><span className="chip-vl">{list.length}</span></div>
          <div className="stat-chip"><span className="chip-lb">Occupied</span><span className="chip-vl" style={{ color: "#15803D" }}>{occupiedCount}</span></div>
          <div className="stat-chip"><span className="chip-lb">Vacant</span><span className="chip-vl" style={{ color: vacantCount > 0 ? "#DC2626" : "var(--tx)" }}>{vacantCount}</span></div>
          <div className="stat-chip"><span className="chip-lb">Annual Rent</span><span className="chip-vl">{fmt(totalRent)}</span></div>
        </div>
      </div>

      {/* BULK MANAGER — editable table */}
      {bulkMode && (
        <div className="card" style={{ padding: 14, overflowX: "auto" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--ac)", marginBottom: 10 }}>
            Bulk Manager — edit cells directly, then Save All
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr style={{ borderBottom: "2px solid var(--bd)" }}>
                {["Unit No","Type","Size (sqft)","Exp. Rent (AED/yr)","Status","Tenant",""].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "4px 6px", color: "var(--tx3)", fontWeight: 700, fontSize: 11 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((u) => (
                <BulkRow
                  key={u.id}
                  unit={u}
                  onChange={(field, val) => editRow(u.id, field, val)}
                  onDelete={() => deleteRow(u.id)}
                />
              ))}
            </tbody>
          </table>
          {list.length === 0 && (
            <div style={{ padding: 16, color: "var(--tx3)", textAlign: "center", fontSize: 12 }}>No units match current filters.</div>
          )}
        </div>
      )}

      {/* NORMAL VIEW — grouped cards */}
      {!bulkMode && grouped.map(({ prop, items }) => prop && items.length > 0 && (
        <div className="card" key={prop.id} style={{ marginBottom: 12 }}>
          <div className="card-h">
            <span className="card-t">{prop.name}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 11, color: "var(--tx3)" }}>
                {items.filter((u) => u.status === "Occupied").length}/{items.length} occupied
              </span>
              {role === "admin" && (
                <button className="btn btn-p" style={{ fontSize: 10, padding: "2px 8px" }} onClick={() => setAddUnitFor(prop)}>+ Add</button>
              )}
            </div>
          </div>
          <div style={{ display: "grid", gap: 4, padding: "0 14px 14px" }}>
            {items.map((u) => (
              <div key={u.id}>
              <div style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: "8px 10px", borderRadius: 8,
                background: u.status === "Vacant" ? "var(--sf2)" : "var(--sf)",
                border: "1px solid var(--bd)",
              }}>
                <div style={{ minWidth: 88, fontWeight: 700, fontSize: 12, color: "var(--ac)" }}>{u.no}</div>
                <div style={{ fontSize: 11, color: "var(--tx3)", minWidth: 80 }}>{u.type}</div>
                {u.floor && (
                  <div 
                    style={{ 
                      fontSize: 10, 
                      color: "var(--ac)", 
                      minWidth: 30,
                      background: "var(--acb)",
                      padding: "2px 6px",
                      borderRadius: 10,
                      textAlign: "center",
                      fontWeight: 600
                    }}
                    title={`Floor: ${u.floor}`}
                  >
                    {getFloorShortLabel(u.floor)}
                  </div>
                )}
                <div style={{ fontSize: 11, color: "var(--tx3)", minWidth: 65 }}>{u.size.toLocaleString()} sqft</div>
                <div style={{ flex: 1, fontSize: 12, color: u.status === "Vacant" ? "var(--tx3)" : "var(--tx)", fontStyle: u.status === "Vacant" ? "italic" : "normal" }}>
                  {u.status === "Occupied" ? u.tenant : "Vacant"}
                </div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx)", minWidth: 80, textAlign: "right" }}>
                  {fmt(u.status === "Occupied" ? (u.actualRent || u.expectedRent || 0) : (u.expectedRent || 0))}/yr
                </div>
                <Badge s={u.status === "Occupied" ? "Active" : "Vacant"} />
                {u.status === "Vacant" && canAct && (
                  <button
                    className="btn"
                    style={{ fontSize: 10, padding: "2px 8px" }}
                    onClick={(e) => { e.stopPropagation(); setShowLeadFor(showLeadFor === u.id ? null : u.id); }}
                  >
                    {leads.filter((l) => l.unitId === u.id).length > 0
                      ? `Leads (${leads.filter((l) => l.unitId === u.id).length})`
                      : "+ Lead"}
                  </button>
                )}
                {role === "admin" && (
                  <button
                    className="btn"
                    style={{ fontSize: 10, padding: "2px 8px" }}
                    onClick={(e) => { e.stopPropagation(); setEditUnit(u); }}
                    title="Edit unit"
                  >
                    ✎ Edit
                  </button>
                )}
              </div>
              {/* Leads panel for this vacant unit */}
              {u.status === "Vacant" && (showLeadFor === u.id || leads.filter((l) => l.unitId === u.id).length > 0) && (
                <div style={{ marginTop: 6, padding: "8px 10px", background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
                  {leads.filter((l) => l.unitId === u.id).map((lead) => (
                    <div key={lead.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 0", borderBottom: "1px solid var(--bd)", fontSize: 11 }}>
                      <div>
                        <strong style={{ color: "var(--tx)" }}>{lead.name}</strong>
                        {lead.phone && <span style={{ color: "var(--tx3)", marginLeft: 8 }}>{lead.phone}</span>}
                        {lead.notes && <span style={{ color: "var(--tx3)", marginLeft: 8 }}>— {lead.notes}</span>}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: "var(--tx3)", fontSize: 10 }}>{lead.date}</span>
                        <select
                          className="form-in"
                          style={{ fontSize: 10, padding: "1px 4px", height: 22, width: 90 }}
                          value={lead.status}
                          onChange={(e) => updateLead({ ...lead, status: e.target.value })}
                        >
                          {["Inquiry", "Viewing Scheduled", "Offer Made", "Closed", "Not Interested"].map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                  {showLeadFor === u.id && (
                    <LeadForm unit={u} onAdd={addLead} onClose={() => setShowLeadFor(null)} />
                  )}
                  {showLeadFor !== u.id && leads.filter((l) => l.unitId === u.id).length > 0 && canAct && (
                    <button className="btn" style={{ fontSize: 10, marginTop: 6 }} onClick={() => setShowLeadFor(u.id)}>
                      + Add Another Lead
                    </button>
                  )}
                </div>
              )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {!bulkMode && list.length === 0 && (
        <div className="card" style={{ padding: 24, textAlign: "center", color: "var(--tx3)" }}>No units match your filters.</div>
      )}

      {/* New Unit Drawer */}
      {addUnitFor && <NewUnitDrawer property={addUnitFor} onClose={() => setAddUnitFor(null)} />}

      {/* Edit Unit Drawer */}
      {editUnit && (
        <EditUnitDrawer
          unit={editUnit}
          property={properties.find((p) => p.id === editUnit.propId)}
          onClose={() => setEditUnit(null)}
        />
      )}
    </>
  );
}

export function UnitsPage() {
  const { units, properties } = useApp();
  return (
    <>
      <div className="ph">
        <div className="ph-t">Units</div>
        <div className="ph-s">{units.length} units across {properties.length} properties</div>
      </div>
      <UnitsView />
    </>
  );
}
