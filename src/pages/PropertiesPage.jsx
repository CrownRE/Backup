import { useState, useMemo } from "react";
import { useApp, useNav, useDark }  from "../context/AppContext";
import { Badge, VTog }     from "../components/ui/Badge";
import { fmt, pct, fmtDate } from "../utils/format";
import { conflictWarning } from "../utils/businessRules";
import { groupUnitsByFloor } from "../utils/floors";
import { NewPropertyDrawer }  from "../components/properties/NewPropertyDrawer";
import { EditPropertyDrawer } from "../components/properties/EditPropertyDrawer";
import { NewUnitDrawer }      from "../components/units/NewUnitDrawer";
import { EditUnitDrawer }     from "../components/units/EditUnitDrawer";
import { MaintenanceDrawer }  from "../components/properties/MaintenanceDrawer";
import { PropertyPhotos }     from "../components/properties/PropertyPhotos";
import { PhotoViewer }        from "../components/properties/PhotoViewer";
import { PropertyTabs }       from "../components/properties/PropertyTabs";
import { UnitsView }          from "./UnitsPage";

export function PropertiesPage() {
  const { units, role, properties, setProperties, contracts, maintenanceLogs, capitalContributions, developmentCharges, equityTransfers, updatePropertyPhotos } = useApp();
  const { setNav, navParam } = useNav();
  const dark = useDark();
  const [propTab,        setPropTab]        = useState("properties"); // "properties" | "units"
  const [expanded,       setExpanded]       = useState(null);
  const [showNewProp,    setShowNewProp]    = useState(false);
  const [addUnitFor,     setAddUnitFor]     = useState(null);
  const [maintenanceFor, setMaintenanceFor] = useState(null);
  const [editProperty,   setEditProperty]   = useState(null);
  const [editUnit,       setEditUnit]       = useState(null);
  const [photosFor,      setPhotosFor]      = useState(null);
  const [viewerPhoto,    setViewerPhoto]    = useState(null);
  const [viewerIndex,    setViewerIndex]    = useState(0);
  const [viewerPhotos,   setViewerPhotos]   = useState([]);

  // Search and filter state
  const [searchQuery,     setSearchQuery]     = useState("");
  const [filterType,      setFilterType]      = useState("All");
  const [filterStatus,    setFilterStatus]    = useState("All");
  const [filterOccupancy, setFilterOccupancy] = useState("All");
  const [filterOwner,     setFilterOwner]     = useState("All");

  // Get unique property types from data
  const propertyTypes = useMemo(() => {
    const types = new Set(properties.map(p => p.type));
    return ["All", ...Array.from(types)];
  }, [properties]);

  // Get unique owners from data
  const ownerOptions = useMemo(() => {
    const owners = new Set();
    properties.forEach(p => {
      p.owners.forEach(o => owners.add(o.name));
    });
    return ["All", ...Array.from(owners)];
  }, [properties]);

  // Check if any filters are active
  const hasActiveFilters = searchQuery || filterType !== "All" || filterStatus !== "All" || filterOccupancy !== "All" || filterOwner !== "All";

  // Clear all filters
  const clearFilters = () => {
    setSearchQuery("");
    setFilterType("All");
    setFilterStatus("All");
    setFilterOccupancy("All");
    setFilterOwner("All");
  };

  // Filtered properties
  const filteredProperties = useMemo(() => {
    return properties.filter(p => {
      // Search across: property name, area, gov number, owner names
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesArea = p.area.toLowerCase().includes(q);
        const matchesGov = p.govNumber?.toLowerCase().includes(q);
        const matchesOwner = p.owners.some(o => o.name.toLowerCase().includes(q));
        if (!matchesName && !matchesArea && !matchesGov && !matchesOwner) return false;
      }
      
      // Type filter
      if (filterType !== "All" && p.type !== filterType) return false;
      
      // Status filter
      if (filterStatus !== "All" && p.propertyStatus !== filterStatus) return false;
      
      // Occupancy filter
      if (filterOccupancy !== "All") {
        const propUnits = units.filter(u => u.propId === p.id);
        const occupied = propUnits.filter(u => u.status === "Occupied").length;
        const occupancyRate = propUnits.length > 0 ? occupied / propUnits.length : 0;
        
        if (filterOccupancy === "Fully Occupied" && occupancyRate < 1) return false;
        if (filterOccupancy === "Partially Occupied" && (occupancyRate === 0 || occupancyRate === 1)) return false;
        if (filterOccupancy === "Vacant" && occupancyRate > 0) return false;
      }
      
      // Owner filter
      if (filterOwner !== "All" && !p.owners.some(o => o.name === filterOwner)) return false;
      
      return true;
    });
  }, [properties, units, searchQuery, filterType, filterStatus, filterOccupancy, filterOwner]);

  const handleDeleteProperty = (property) => {
    // 1. Check for units
    const propUnits = units.filter((u) => u.propId === property.id);
    if (propUnits.length > 0) {
      alert(`Cannot delete: Property has ${propUnits.length} unit(s). Remove all units first.`);
      return;
    }

    // 2. Check for active/pending contracts (double-check)
    const activeContracts = contracts.filter(
      (c) => c.propId === property.id && ["Active", "Pending"].includes(c.status)
    );
    if (activeContracts.length > 0) {
      alert(`Cannot delete: Property has ${activeContracts.length} active contract(s).`);
      return;
    }

    // 3. Check for capital / maintenance records that would be orphaned
    const hasMaintenanceLogs  = maintenanceLogs[property.id]?.length > 0;
    const hasCapitalRecords   = (capitalContributions  || []).some((c) => c.propertyId === property.id)
                             || (developmentCharges    || []).some((c) => c.propertyId === property.id)
                             || (equityTransfers       || []).some((c) => c.propertyId === property.id);

    if (hasMaintenanceLogs) {
      alert(`Cannot delete: Property has maintenance logs. Resolve or archive all maintenance issues first.`);
      return;
    }
    if (hasCapitalRecords) {
      alert(`Cannot delete: Property has capital contribution, development charge, or equity transfer records. These must be retained for audit.`);
      return;
    }

    // 4. Build confirmation message
    let confirmMsg = `Delete property "${property.name}"?\n\n`;
    confirmMsg += "This action cannot be undone.\n\n";
    confirmMsg += "Consequences:\n";
    confirmMsg += "• Property will be permanently removed\n";
    confirmMsg += "• Historical reports may show missing references";

    // 4. Confirm deletion
    if (!confirm(confirmMsg)) return;

    // 5. Delete property
    setProperties((ps) => ps.filter((p) => p.id !== property.id));

    // Collapse card if it was expanded
    if (expanded === property.id) {
      setExpanded(null);
    }
  };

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

      {/* Search and Filter Controls */}
      {propTab === "properties" && (
        <div style={{ marginBottom: 16 }}>
          {/* Filter row - flexbox with gap */}
          <div className="filter-row" style={{ 
            display: "flex", 
            gap: 10, 
            flexWrap: "wrap",
            alignItems: "center"
          }}>
            {/* Search input */}
            <input
              type="text"
              className="form-in"
              placeholder="Search properties..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ flex: "1 1 200px", minWidth: 180 }}
            />
            
            {/* Type filter */}
            <select
              className="form-in"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              style={{ minWidth: 130 }}
            >
              {propertyTypes.map(type => (
                <option key={type} value={type}>{type === "All" ? "All Types" : type}</option>
              ))}
            </select>
            
            {/* Status filter */}
            <select
              className="form-in"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{ minWidth: 130 }}
            >
              <option value="All">All Status</option>
              <option value="Built">Built</option>
              <option value="Unbuilt">Unbuilt</option>
              <option value="Developing">Developing</option>
            </select>
            
            {/* Occupancy filter */}
            <select
              className="form-in"
              value={filterOccupancy}
              onChange={(e) => setFilterOccupancy(e.target.value)}
              style={{ minWidth: 150 }}
            >
              <option value="All">All Occupancy</option>
              <option value="Fully Occupied">Fully Occupied</option>
              <option value="Partially Occupied">Partially Occupied</option>
              <option value="Vacant">Vacant</option>
            </select>
            
            {/* Owner filter */}
            <select
              className="form-in"
              value={filterOwner}
              onChange={(e) => setFilterOwner(e.target.value)}
              style={{ minWidth: 150 }}
            >
              {ownerOptions.map(owner => (
                <option key={owner} value={owner}>{owner === "All" ? "All Owners" : owner}</option>
              ))}
            </select>
            
            {/* Clear filters button */}
            {hasActiveFilters && (
              <button
                className="btn"
                onClick={clearFilters}
                style={{ fontSize: 12, whiteSpace: "nowrap" }}
                title="Clear all filters"
              >
                ✕ Clear
              </button>
            )}
          </div>
          
          {/* Results count */}
          {hasActiveFilters && (
            <div style={{ 
              fontSize: 12, 
              color: "var(--tx3)", 
              marginTop: 8,
              padding: "4px 0"
            }}>
              Showing {filteredProperties.length} of {properties.length} properties
            </div>
          )}
        </div>
      )}

      {propTab === "properties" && filteredProperties.map((p) => {
        const propUnits  = units.filter((u) => u.propId === p.id);
        const occupied   = propUnits.filter((u) => u.status === "Occupied").length;
        const vacant     = propUnits.filter((u) => u.status === "Vacant").length;
        const totalUnits = propUnits.length;
        const annualRent = propUnits.filter((u) => u.status === "Occupied")
          .reduce((s, u) => s + (u.actualRent || u.expectedRent || 0), 0);
        const conflict   = conflictWarning(p);
        const isOpen     = expanded === p.id;

        // Group units by floor for display
        const unitsByFloor = groupUnitsByFloor(propUnits);
        const hasMultipleFloors = Object.keys(unitsByFloor).length > 1;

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
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {role === "admin" && (
                  <>
                    <button 
                      className="btn" 
                      style={{ fontSize: 11, padding: "4px 10px" }} 
                      onClick={(e) => { e.stopPropagation(); setEditProperty(p); }}
                      title="Edit Property"
                    >
                      ✎ Edit
                    </button>
                    <button 
                      className="btn btn-d" 
                      style={{ fontSize: 11, padding: "4px 10px" }} 
                      onClick={(e) => { e.stopPropagation(); handleDeleteProperty(p); }}
                      title="Delete Property"
                    >
                      🗑 Delete
                    </button>
                  </>
                )}
                <span style={{ fontSize: 13, color: "var(--tx3)" }}>{isOpen ? "▲" : "▼"}</span>
              </div>
            </div>

            {/* Summary chips */}
            <div className="flex-row flex-wrap" style={{ padding: "10px 14px", borderBottom: "1px solid var(--bd)" }}>
              <div className="stat-chip"><span className="chip-lb">Occupancy</span><span className="chip-vl">{pct(occupied, totalUnits)}%</span></div>
              <div className="stat-chip"><span className="chip-lb">Units</span><span className="chip-vl">{occupied}/{totalUnits}</span></div>
              <div className="stat-chip"><span className="chip-lb">Vacant</span><span className="chip-vl" style={{ color: vacant > 0 ? "#DC2626" : "var(--tx)" }}>{vacant}</span></div>
              <div className="stat-chip"><span className="chip-lb">Annual Rent</span><span className="chip-vl">{fmt(annualRent)}</span></div>
              <div className="stat-chip"><span className="chip-lb">Status</span><span className="chip-vl">{p.propertyStatus || "Built"}</span></div>
              <div className="stat-chip"><span className="chip-lb">Floors</span><span className="chip-vl">{(p.floors || []).length}</span></div>
              <div className="stat-chip"><span className="chip-lb">Bank</span><span className="chip-vl">{p.bank}</span></div>
            </div>

            {/* Owners + value */}
            <div className="flex-row flex-wrap" style={{ padding: "8px 14px", borderBottom: "1px solid var(--bd)" }}>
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

            {/* Ownership & Capital Section */}
            {isOpen && (
              <div style={{ padding: "12px 14px", borderTop: "1px solid var(--bd)", background: dark ? "rgba(30,36,64,0.3)" : "rgba(238,242,255,0.5)" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 10 }}>
                  Ownership & Capital
                </div>
                <div style={{ display: "grid", gap: 12 }}>
                  {p.owners.map((owner) => {
                    const shareMarketValue = (p.value || 0) * (owner.pct / 100);
                    const shareInvestment = (p.totalInvestment || 0) * (owner.pct / 100);
                    return (
                      <div key={owner.name} style={{ display: "grid", gap: 4 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--tx)" }}>
                          Owner: {owner.name} ({owner.pct}%)
                        </div>
                        <div style={{ paddingLeft: 12, display: "grid", gap: 2 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                            <span style={{ color: "var(--tx3)" }}>• Share of Market Value:</span>
                            <span style={{ color: "var(--tx)", fontWeight: 600 }}>{fmt(shareMarketValue)}</span>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                            <span style={{ color: "var(--tx3)" }}>• Share of Investment:</span>
                            <span style={{ color: "var(--tx)", fontWeight: 600 }}>{fmt(shareInvestment)}</span>
                          </div>
                          {owner.revenueStartDate && (
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                              <span style={{ color: "var(--tx3)" }}>• Revenue Start:</span>
                              <span style={{ color: "var(--ac)", fontWeight: 600 }}>{fmtDate(owner.revenueStartDate)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button
                  className="btn"
                  style={{ marginTop: 12, fontSize: 11 }}
                  onClick={() => setNav("capital", p.id)}
                >
                  View Capital History →
                </button>
              </div>
            )}

            {conflict && <div className="al al-b" style={{ margin: "8px 14px" }}>⚠ {conflict}</div>}

            {/* Occupancy bar */}
            <div style={{ padding: "8px 14px" }}>
              <div className="o-bar"><div className="o-fill" style={{ width: pct(occupied, totalUnits) + "%" }} /></div>
            </div>

            {/* Photos section - shown when expanded */}
            {isOpen && (
              <div style={{ padding: "8px 14px", borderTop: "1px solid var(--bd)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em" }}>
                    Photos
                  </div>
                  {(p.photos || []).length > 4 && (
                    <button 
                      className="btn" 
                      style={{ fontSize: 11, padding: "2px 8px" }} 
                      onClick={() => {
                        setViewerPhotos(p.photos);
                        setViewerIndex(0);
                        setViewerPhoto(p.photos[0]);
                      }}
                    >
                      View All ({p.photos.length})
                    </button>
                  )}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                  {(p.photos || []).slice(0, 4).map((photo, idx) => (
                    <div 
                      key={photo.id} 
                      style={{ position: "relative", cursor: "pointer" }}
                      onClick={() => {
                        setViewerPhotos(p.photos);
                        setViewerIndex(idx);
                        setViewerPhoto(photo);
                      }}
                    >
                      <img 
                        src={photo.url} 
                        alt={photo.name || `Photo ${idx + 1}`}
                        style={{ 
                          width: "100%", 
                          height: 80, 
                          objectFit: "cover", 
                          borderRadius: 4,
                          border: photo.isPrimary ? "2px solid var(--ac)" : "1px solid var(--bd)"
                        }} 
                      />
                      {photo.isPrimary && (
                        <div style={{
                          position: "absolute",
                          top: 2,
                          left: 2,
                          background: "var(--ac)",
                          color: "#fff",
                          fontSize: 8,
                          fontWeight: 700,
                          padding: "1px 4px",
                          borderRadius: 3,
                        }}>★</div>
                      )}
                    </div>
                  ))}
                  {(!p.photos || p.photos.length === 0) && (
                    <div style={{ 
                      gridColumn: "1 / -1",
                      color: "var(--tx3)", 
                      fontSize: 11, 
                      padding: "12px 0",
                      fontStyle: "italic"
                    }}>
                      No photos uploaded
                    </div>
                  )}
                </div>
                {role === "admin" && (
                  <button 
                    className="btn" 
                    style={{ fontSize: 11, marginTop: 8 }} 
                    onClick={() => setPhotosFor(p)}
                  >
                    {p.photos?.length > 0 ? "Manage Photos" : "Add Photos"}
                  </button>
                )}
              </div>
            )}

            {/* Property Tabs - Units, Tasks, Maintenance, Documents */}
            {isOpen && (
              <PropertyTabs property={p} dark={dark} />
            )}
          </div>
        );
      })}

      {/* Empty state when no properties match filters */}
      {propTab === "properties" && filteredProperties.length === 0 && (
        <div style={{ 
          textAlign: "center", 
          padding: "40px 20px",
          color: "var(--tx3)",
          background: "var(--sf)",
          borderRadius: 8,
          border: "1px dashed var(--bd)"
        }}>
          <div style={{ fontSize: 14, marginBottom: 8 }}>No properties match your filters</div>
          <button className="btn btn-p" onClick={clearFilters} style={{ fontSize: 12 }}>
            Clear Filters
          </button>
        </div>
      )}

      {/* Drawers */}
      {showNewProp    && <NewPropertyDrawer onClose={() => setShowNewProp(false)} />}
      {editProperty   && <EditPropertyDrawer property={editProperty} onClose={() => setEditProperty(null)} />}
      {addUnitFor     && <NewUnitDrawer property={addUnitFor} onClose={() => setAddUnitFor(null)} />}
      {editUnit       && (
        <EditUnitDrawer
          unit={editUnit}
          property={properties.find((p) => p.id === editUnit.propId)}
          onClose={() => setEditUnit(null)}
        />
      )}
      {maintenanceFor && <MaintenanceDrawer property={maintenanceFor} onClose={() => setMaintenanceFor(null)} />}
      {photosFor      && (
        <PropertyPhotos 
          property={photosFor} 
          onClose={() => setPhotosFor(null)}
          onPhotosChange={(photos) => updatePropertyPhotos(photosFor.id, photos)}
        />
      )}
      
      {/* Photo Viewer Modal */}
      {viewerPhoto && (
        <PhotoViewer
          photo={viewerPhoto}
          currentIndex={viewerIndex}
          total={viewerPhotos.length}
          onClose={() => {
            setViewerPhoto(null);
            setViewerPhotos([]);
            setViewerIndex(0);
          }}
          onNext={() => {
            const nextIdx = (viewerIndex + 1) % viewerPhotos.length;
            setViewerIndex(nextIdx);
            setViewerPhoto(viewerPhotos[nextIdx]);
          }}
          onPrev={() => {
            const prevIdx = (viewerIndex - 1 + viewerPhotos.length) % viewerPhotos.length;
            setViewerIndex(prevIdx);
            setViewerPhoto(viewerPhotos[prevIdx]);
          }}
        />
      )}
    </>
  );
}


