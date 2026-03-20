import { useState, useMemo } from "react";
import { useApp } from "../../context/AppContext";
import { Drawer } from "../layout/Drawer";
import { sortFloors, getFloorLabel } from "../../utils/floors";

const UNIT_TYPES = [
  "1BR Apt",
  "2BR Apt", 
  "3BR Apt",
  "4+BR Apt",
  "Studio",
  "Office",
  "Shop",
  "Retail",
  "Showroom",
  "Warehouse",
  "Yard",
  "Factory",
  "Staff Accommodation",
  "Parking Spot",
  "Townhouse",
  "Villa",
  "Apartment",
];

const UNIT_STATUSES = ["Vacant", "Occupied", "Maintenance", "Reserved"];

/**
 * EditUnitDrawer — Edit an existing unit's details
 * Props: { unit, property, onClose }
 */
export function EditUnitDrawer({ unit, property, onClose }) {
  const { units, setUnits, properties } = useApp();

  // Get available floors for this property
  const availableFloors = property?.floors || [];
  const sortedFloors = sortFloors(availableFloors);

  // Form state — pre-populated with current unit data
  const [no, setNo] = useState(unit.no || "");
  const [type, setType] = useState(unit.type || UNIT_TYPES[0]);
  const [floor, setFloor] = useState(unit.floor || (sortedFloors.length > 0 ? sortedFloors[0] : ""));
  const [size, setSize] = useState(unit.size?.toString() || "");
  const [status, setStatus] = useState(unit.status || "Vacant");
  const [expectedRent, setExpectedRent] = useState(unit.expectedRent?.toString() || "");
  const [actualRent, setActualRent] = useState(unit.actualRent?.toString() || "");
  const [notes, setNotes] = useState(unit.notes || "");
  const [serviceCharge,    setServiceCharge]    = useState(unit.serviceCharge    != null ? String(unit.serviceCharge) : "");
  const [vacancyStartDate, setVacancyStartDate] = useState(unit.vacancyStartDate || "");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  // Determine if floor can be edited (only if unit is vacant)
  const canEditFloor = unit.status === "Vacant";

  // Validation
  const validate = () => {
    if (!no.trim()) return "Unit number is required.";
    
    // Check for duplicate unit number within the same property (excluding current unit)
    const duplicate = units.find(
      (u) => u.propId === unit.propId && u.no === no.trim() && u.id !== unit.id
    );
    if (duplicate) return `Unit ${no.trim()} already exists in ${property.name}.`;
    
    // Check if floor is valid for this property
    if (floor && availableFloors.length > 0 && !availableFloors.includes(floor)) {
      return `Floor ${floor} is not configured for this property.`;
    }
    
    const sizeNum = parseInt(size);
    if (size && (isNaN(sizeNum) || sizeNum <= 0)) {
      return "Size must be a positive number.";
    }
    
    const expectedNum = parseInt(expectedRent);
    if (expectedRent && (isNaN(expectedNum) || expectedNum <= 0)) {
      return "Expected rent must be a positive number.";
    }
    
    const actualNum = parseInt(actualRent);
    if (actualRent && (isNaN(actualNum) || actualNum < 0)) {
      return "Actual rent must be a non-negative number.";
    }
    
    return null;
  };

  const validationError = useMemo(() => validate(), [no, size, expectedRent, actualRent, floor, units]);

  const handleSave = async () => {
    setError("");
    const err = validate();
    if (err) {
      setError(err);
      return;
    }

    setIsSaving(true);

    try {
      const updatedUnit = {
        ...unit,
        no: no.trim(),
        type,
        floor: floor || null,
        size: parseInt(size) || 0,
        status,
        expectedRent: parseInt(expectedRent) || 0,
        actualRent: actualRent ? parseInt(actualRent) : null,
        notes: notes.trim() || null,
        serviceCharge:    serviceCharge    ? parseInt(serviceCharge) : null,
        vacancyStartDate: status === "Vacant" ? (vacancyStartDate || unit.vacancyStartDate || null) : null,
      };

      setUnits((us) => us.map((u) => (u.id === updatedUnit.id ? updatedUnit : u)));
      onClose();
    } catch (err) {
      setError("Failed to save changes. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const isValid = !validationError;

  return (
    <Drawer
      title={`Edit Unit — ${unit.no}`}
      onClose={onClose}
      footer={
        <>
          <button
            className="btn btn-p"
            onClick={handleSave}
            disabled={!isValid || isSaving}
            style={{ opacity: !isValid || isSaving ? 0.6 : 1 }}
          >
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
          <button className="btn" onClick={onClose} disabled={isSaving}>
            Cancel
          </button>
        </>
      }
    >
      {error && (
        <div className="al al-r" style={{ marginBottom: 10 }}>
          {error}
        </div>
      )}

      <div className="sect-hd">Unit Details</div>

      <div className="form-row">
        <div className="form-lb required">Unit Number</div>
        <input
          className="form-in"
          placeholder="e.g. Shop-12 or APT-201"
          value={no}
          onChange={(e) => setNo(e.target.value)}
        />
      </div>

      <div className="form-row">
        <div className="form-lb">Unit Type</div>
        <select className="form-in" value={type} onChange={(e) => setType(e.target.value)}>
          {UNIT_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>

      {/* Floor dropdown - editable only if vacant */}
      <div className="form-row">
        <div className="form-lb">Floor</div>
        {availableFloors.length > 0 ? (
          canEditFloor ? (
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
            <div 
              className="form-in" 
              style={{ 
                background: "var(--sf2)", 
                color: "var(--tx2)",
                cursor: "not-allowed" 
              }}
              title="Floor can only be changed for vacant units"
            >
              {floor ? `${floor} — ${getFloorLabel(floor)}` : "Not assigned"}
              <span style={{ 
                fontSize: 11, 
                color: "var(--tx3)", 
                marginLeft: 8,
                fontStyle: "italic"
              }}>
                (Locked — unit is occupied)
              </span>
            </div>
          )
        ) : (
          <div className="form-in" style={{ background: "var(--sf2)", color: "var(--tx3)" }}>
            No floors configured for this property
          </div>
        )}
      </div>

      <div className="form-row">
        <div className="form-lb">Size (sqft)</div>
        <input
          className="form-in"
          type="number"
          min="1"
          placeholder="e.g. 800"
          value={size}
          onChange={(e) => setSize(e.target.value)}
        />
      </div>

      <div className="form-row">
        <div className="form-lb">Status</div>
        <select className="form-in" value={status} onChange={(e) => setStatus(e.target.value)}>
          {UNIT_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="sect-hd" style={{ marginTop: 16 }}>
        Rent Information
      </div>

      <div className="form-row">
        <div className="form-lb required">Expected Rent (AED/year)</div>
        <input
          className="form-in"
          type="number"
          min="1"
          placeholder="e.g. 85000"
          value={expectedRent}
          onChange={(e) => setExpectedRent(e.target.value)}
        />
      </div>

      <div className="form-row">
        <div className="form-lb">Actual Rent (AED/year)</div>
        <input
          className="form-in"
          type="number"
          min="0"
          placeholder={status === "Occupied" ? "e.g. 85000" : "N/A when not occupied"}
          value={actualRent}
          onChange={(e) => setActualRent(e.target.value)}
          disabled={status !== "Occupied"}
        />
        {status !== "Occupied" && (
          <div className="form-hint">Actual rent only applies to occupied units</div>
        )}
      </div>

      <div className="sect-hd" style={{ marginTop: 16 }}>Notes</div>

      <div className="form-row">
        <textarea
          className="form-in"
          rows={4}
          placeholder="Additional notes about this unit..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          style={{ resize: "vertical", minHeight: 80 }}
        />
      </div>

      <div className="sect-hd" style={{ marginTop: 16 }}>Financials</div>
      <div className="form-row">
        <div className="form-lb">Service Charge (AED/year)</div>
        <input
          className="form-in"
          type="number"
          min="0"
          placeholder="e.g. 3000 — common area maintenance"
          value={serviceCharge}
          onChange={(e) => setServiceCharge(e.target.value)}
        />
      </div>
      {status === "Vacant" && (
        <div className="form-row">
          <div className="form-lb">Vacancy Start Date</div>
          <input
            className="form-in"
            type="date"
            value={vacancyStartDate}
            onChange={(e) => setVacancyStartDate(e.target.value)}
          />
        </div>
      )}

      <div className="info-row" style={{ marginTop: 12, fontSize: 11 }}>
        <span className="info-lb">Property</span>
        <span className="info-vl">{property?.name}</span>
      </div>
      <div className="info-row" style={{ fontSize: 11 }}>
        <span className="info-lb">Current Tenant</span>
        <span className="info-vl">{unit.tenant || "—"}</span>
      </div>
      <div className="info-row" style={{ fontSize: 11 }}>
        <span className="info-lb">Current Floor</span>
        <span className="info-vl">{unit.floor || "—"}</span>
      </div>
    </Drawer>
  );
}
