import { useState, useEffect } from "react";
import { useApp }              from "../../context/AppContext";
import { Drawer }              from "../layout/Drawer";
import { sortFloors, generateUnitNumber, getFloorLabel } from "../../utils/floors";
import { BulkUnitCreatorWizard } from "./BulkUnitCreatorWizard";

const UNIT_TYPES_BY_PROP_TYPE = {
  Residential: ["Parking Spot","Studio","1BR Apt","2BR Apt","3BR Apt","4+BR Apt","Townhouse","Villa"],
  Commercial:  ["Retail","Office","Showroom"],
  Industrial:  ["Yard","Warehouse","Staff Accommodation","Factory","Office"],
  "Mixed-Use": ["Parking Spot","Studio","1BR Apt","2BR Apt","3BR Apt","4+BR Apt","Retail","Office","Showroom"],
  Investment:  ["Parking Spot","Studio","1BR Apt","2BR Apt","3BR Apt","4+BR Apt","Retail","Office","Showroom"],
};

const FALLBACK_TYPES = ["Shop","Office","Villa","Apartment","Warehouse","Studio","Retail"];

export function NewUnitDrawer({ property, onClose }) {
  const { setUnits, units, tenants } = useApp();

  const unitTypes = UNIT_TYPES_BY_PROP_TYPE[property.type] || FALLBACK_TYPES;
  
  // Get available floors for this property
  const availableFloors = property.floors || [];
  const sortedFloors = sortFloors(availableFloors);
  const defaultFloor = sortedFloors.length > 0 ? sortedFloors[0] : "";

  const [no,           setNo]           = useState("");
  const [type,         setType]         = useState(unitTypes[0]);
  const [floor,        setFloor]        = useState(defaultFloor);
  const [size,         setSize]         = useState("");
  const [expectedRent, setExpectedRent] = useState("");
  const [serviceCharge, setServiceCharge] = useState("");
  const [rentHint,     setRentHint]     = useState("");
  const [bulk,         setBulk]         = useState(false);
  const [showBulkCreator, setShowBulkCreator] = useState(false);
  const [prefix,       setPrefix]       = useState("");
  const [from,         setFrom]         = useState("");
  const [to,           setTo]           = useState("");
  const [error,        setError]        = useState("");

  // Auto-calc expected rent from most recently occupied unit with same number suffix
  useEffect(() => {
    if (!no || bulk) { setRentHint(""); return; }
    const suffix = no.replace(/[^0-9]/g, "").slice(-2);
    if (!suffix) { setRentHint(""); return; }

    const matches = units
      .filter((u) =>
        u.propId === property.id &&
        u.status === "Occupied" &&
        u.no.replace(/[^0-9]/g, "").slice(-2) === suffix
      )
      .map((u) => ({ u, tenant: (tenants || []).find((t) => t.id === u.tenantId) }))
      .filter((x) => x.tenant)
      .sort((a, b) => b.tenant.leaseStart.localeCompare(a.tenant.leaseStart));

    if (matches.length > 0) {
      const val = String(matches[0].u.actualRent || matches[0].u.expectedRent || "");
      setExpectedRent(val);
      setRentHint(`Auto-filled from unit ${matches[0].u.no} — edit if needed`);
    } else {
      setRentHint("");
    }
  }, [no, bulk, units, tenants, property.id]);

  // Update floor if property floors change
  useEffect(() => {
    if (sortedFloors.length > 0 && !sortedFloors.includes(floor)) {
      setFloor(sortedFloors[0]);
    }
  }, [property.floors]);

  const handleCreate = () => {
    setError("");

    if (!bulk) {
      if (!no.trim()) { setError("Unit number is required."); return; }
      if (!floor) { setError("Floor is required."); return; }
      if (units.some((u) => u.propId === property.id && u.no === no.trim())) {
        setError(`Unit ${no.trim()} already exists in ${property.name}.`); return;
      }
      const newUnit = {
        id:           `u_${crypto.randomUUID()}`,
        propId:       property.id,
        prop:         property.name,
        no:           no.trim(),
        type,
        floor:        floor,
        size:         parseInt(size)  || 0,
        expectedRent: parseInt(expectedRent) || 0,
        serviceCharge: serviceCharge ? parseInt(serviceCharge) : null,
        actualRent:   null,
        status:       "Vacant",
        tenantId:     null,
        tenant:       null,
      };
      setUnits((us) => [...us, newUnit]);
    } else {
      const fromN = parseInt(from);
      const toN   = parseInt(to);
      if (!prefix.trim())                           { setError("Prefix is required for bulk creation."); return; }
      if (isNaN(fromN) || isNaN(toN) || fromN > toN) { setError("Invalid range. From must be ≤ To."); return; }
      if (toN - fromN > 49)                         { setError("Maximum 50 units per bulk operation."); return; }

      const newUnits = [];
      for (let n = fromN; n <= toN; n++) {
        const unitNo = `${prefix.trim()}${String(n).padStart(2, "0")}`;
        if (!units.some((u) => u.propId === property.id && u.no === unitNo)) {
          newUnits.push({
            id:           `u_${crypto.randomUUID()}`,
            propId:       property.id,
            prop:         property.name,
            no:           unitNo,
            type,
            floor:        floor,
            size:         parseInt(size)  || 0,
            expectedRent: parseInt(expectedRent) || 0,
            serviceCharge: serviceCharge ? parseInt(serviceCharge) : null,
            actualRent:   null,
            status:       "Vacant",
            tenantId:     null,
            tenant:       null,
          });
        }
      }
      if (newUnits.length === 0) { setError("All units in that range already exist."); return; }
      setUnits((us) => [...us, ...newUnits]);
    }
    onClose();
  };

  // Check if property has floors configured
  const hasFloors = availableFloors.length > 0;

  if (showBulkCreator) {
    return (
      <BulkUnitCreatorWizard
        property={property}
        onClose={() => setShowBulkCreator(false)}
      />
    );
  }

  return (
    <Drawer
      title={`Add Unit — ${property.name}`}
      onClose={onClose}
      footer={<>
        <button className="btn btn-p" onClick={handleCreate}>
          {bulk ? "Create Units" : "Create Unit"}
        </button>
        <button className="btn" onClick={onClose}>Cancel</button>
      </>}
    >
          {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}

          {!hasFloors && (
            <div className="al al-b" style={{ marginBottom: 12 }}>
              <strong>No floors configured.</strong> Please edit the property to add floors before creating units.
            </div>
          )}

          {/* Mode toggle */}
          <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
            <button className={`btn ${!bulk ? "btn-p" : ""}`} style={{ fontSize: 11 }} onClick={() => setBulk(false)}>Single Unit</button>
            <button className={`btn ${bulk ? "btn-p" : ""}`}  style={{ fontSize: 11 }} onClick={() => setBulk(true)}>Bulk Create</button>
            <button 
              className="btn" 
              style={{ fontSize: 11, marginLeft: "auto" }} 
              onClick={() => setShowBulkCreator(true)}
              title="Advanced bulk creator with floor templates"
            >
              Advanced Bulk…
            </button>
          </div>

          {/* Single unit */}
          {!bulk && (
            <div className="form-row">
              <div className="form-lb">Unit Number *</div>
              <input className="form-in" placeholder="e.g. Shop-12 or APT-201" value={no} onChange={(e) => setNo(e.target.value)} />
            </div>
          )}

          {/* Bulk mode */}
          {bulk && (
            <>
              <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 10 }}>
                Generates units: [Prefix][From] → [Prefix][To], e.g. "Office-" 01→05 = Office-01 to Office-05
              </div>
              <div className="form-row">
                <div className="form-lb">Prefix *</div>
                <input className="form-in" placeholder="e.g. Shop-, APT-, WH-" value={prefix} onChange={(e) => setPrefix(e.target.value)} />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <div className="form-row" style={{ flex: 1 }}>
                  <div className="form-lb">From #</div>
                  <input className="form-in" type="number" placeholder="1" value={from} onChange={(e) => setFrom(e.target.value)} />
                </div>
                <div className="form-row" style={{ flex: 1 }}>
                  <div className="form-lb">To #</div>
                  <input className="form-in" type="number" placeholder="10" value={to} onChange={(e) => setTo(e.target.value)} />
                </div>
              </div>
              {prefix && from && to && parseInt(from) <= parseInt(to) && (
                <div style={{ fontSize: 11, color: "var(--ac)", marginBottom: 8, fontWeight: 600 }}>
                  Preview: {prefix}{String(parseInt(from)).padStart(2,"0")} → {prefix}{String(parseInt(to)).padStart(2,"0")} ({parseInt(to) - parseInt(from) + 1} units)
                </div>
              )}
            </>
          )}

          {/* Floor dropdown */}
          <div className="form-row">
            <div className="form-lb">Floor *</div>
            {hasFloors ? (
              <select 
                className="form-in" 
                value={floor} 
                onChange={(e) => setFloor(e.target.value)}
              >
                {sortedFloors.map((f) => (
                  <option key={f} value={f}>
                    {f} — {getFloorLabel(f)}
                  </option>
                ))}
              </select>
            ) : (
              <div className="form-in" style={{ background: "var(--sf2)", color: "var(--tx3)" }}>
                No floors available — configure in property settings
              </div>
            )}
          </div>

          {/* Common fields */}
          <div className="form-row">
            <div className="form-lb">Unit Type</div>
            <select className="form-in" value={type} onChange={(e) => setType(e.target.value)}>
              {unitTypes.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-row">
            <div className="form-lb">Size (sqft)</div>
            <input className="form-in" type="number" placeholder="e.g. 800" value={size} onChange={(e) => setSize(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Expected Rent (AED)</div>
            <input
              className="form-in"
              type="number"
              placeholder="e.g. 85000"
              value={expectedRent}
              onChange={(e) => { setExpectedRent(e.target.value); setRentHint(""); }}
            />
          </div>
          {rentHint && (
            <div style={{ fontSize: 11, color: "var(--ac)", marginBottom: 6, marginTop: -4 }}>
              {rentHint}
            </div>
          )}
          <div className="form-row">
            <div className="form-lb">Service Charge (AED/year)</div>
            <input className="form-in" type="number" min="0" placeholder="e.g. 3000 (optional)" value={serviceCharge} onChange={(e) => setServiceCharge(e.target.value)} />
          </div>

          <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 6 }}>
            All new units are created as <strong>Vacant</strong>. Assign a tenant via New Lease.
          </div>
    </Drawer>
  );
}
