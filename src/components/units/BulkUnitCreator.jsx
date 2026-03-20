import { useState, useMemo } from "react";
import { useApp } from "../../context/AppContext";
import { Drawer } from "../layout/Drawer";
import { 
  VALID_FLOORS, 
  sortFloors, 
  getFloorLabel, 
  generateUnitNumber,
  isValidFloor 
} from "../../utils/floors";

const UNIT_TYPES_BY_PROP_TYPE = {
  Residential: ["Parking Spot","Studio","1BR Apt","2BR Apt","3BR Apt","4+BR Apt","Townhouse","Villa"],
  Commercial:  ["Retail","Office","Showroom"],
  Industrial:  ["Yard","Warehouse","Staff Accommodation","Factory","Office"],
  "Mixed Use": ["Parking Spot","Studio","1BR Apt","2BR Apt","3BR Apt","4+BR Apt","Retail","Office","Showroom"],
  Investment:  ["Parking Spot","Studio","1BR Apt","2BR Apt","3BR Apt","4+BR Apt","Retail","Office","Showroom"],
};

const FALLBACK_TYPES = ["Shop","Office","Villa","Apartment","Warehouse","Studio","Retail"];

/**
 * BulkUnitCreator — Generate multiple units across multiple floors
 * Props: {
 *   property: Property,
 *   existingUnits: Unit[],
 *   onAddUnits: (newUnits) => void,
 *   onClose: () => void
 * }
 */
export function BulkUnitCreator({ property, existingUnits, onAddUnits, onClose }) {
  const { units: allUnits } = useApp();
  const propertyUnits = allUnits.filter(u => u.propId === property.id);
  
  const availableFloors = property.floors || [];
  const sortedFloors = sortFloors(availableFloors);
  
  const unitTypes = UNIT_TYPES_BY_PROP_TYPE[property.type] || FALLBACK_TYPES;

  // State
  const [selectedFloors, setSelectedFloors] = useState([]);
  const [unitsPerFloor, setUnitsPerFloor] = useState("");
  const [floorTemplates, setFloorTemplates] = useState({}); // floor -> template[]
  const [previewUnits, setPreviewUnits] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState("");

  // Initialize template when floors or units per floor changes
  const initializeTemplate = (floor, count) => {
    const template = [];
    for (let i = 0; i < count; i++) {
      template.push({
        type: unitTypes[0],
        size: "",
        expectedRent: "",
        prefix: floor
      });
    }
    return template;
  };

  // Handle floor selection toggle
  const toggleFloor = (floor) => {
    setSelectedFloors(prev => {
      const isSelected = prev.includes(floor);
      if (isSelected) {
        // Remove floor
        const newFloors = prev.filter(f => f !== floor);
        // Remove template for this floor
        setFloorTemplates(t => {
          const newTemplates = { ...t };
          delete newTemplates[floor];
          return newTemplates;
        });
        return newFloors;
      } else {
        // Add floor
        const newFloors = [...prev, floor];
        // Initialize template if unitsPerFloor is set
        if (unitsPerFloor && parseInt(unitsPerFloor) > 0) {
          setFloorTemplates(t => ({
            ...t,
            [floor]: initializeTemplate(floor, parseInt(unitsPerFloor))
          }));
        }
        return newFloors;
      }
    });
  };

  // Handle units per floor change
  const handleUnitsPerFloorChange = (value) => {
    const count = parseInt(value) || "";
    setUnitsPerFloor(count);
    
    if (count && count > 0) {
      // Reinitialize templates for all selected floors
      const newTemplates = {};
      selectedFloors.forEach(floor => {
        newTemplates[floor] = initializeTemplate(floor, count);
      });
      setFloorTemplates(newTemplates);
    } else {
      setFloorTemplates({});
    }
  };

  // Update template for a floor
  const updateTemplate = (floor, index, field, value) => {
    setFloorTemplates(prev => ({
      ...prev,
      [floor]: prev[floor].map((item, i) => 
        i === index ? { ...item, [field]: value } : item
      )
    }));
  };

  // Generate preview
  const generatePreview = () => {
    setError("");
    
    if (selectedFloors.length === 0) {
      setError("Please select at least one floor.");
      return;
    }
    
    const unitsCount = parseInt(unitsPerFloor);
    if (!unitsCount || unitsCount <= 0) {
      setError("Please enter a valid number of units per floor.");
      return;
    }
    
    if (unitsCount > 50) {
      setError("Maximum 50 units per floor allowed.");
      return;
    }

    const generated = [];
    const conflicts = [];
    
    selectedFloors.forEach(floor => {
      const template = floorTemplates[floor] || [];
      for (let i = 0; i < unitsCount; i++) {
        const unitConfig = template[i] || { type: unitTypes[0], size: "", expectedRent: "", prefix: floor };
        const unitNo = generateUnitNumber(floor, i + 1);
        
        // Check for conflicts
        const existing = propertyUnits.find(u => u.no === unitNo);
        if (existing) {
          conflicts.push({ floor, unitNo, existing });
        }
        
        generated.push({
          id: `u_${crypto.randomUUID()}`,
          propId: property.id,
          prop: property.name,
          no: unitNo,
          type: unitConfig.type,
          floor: floor,
          size: parseInt(unitConfig.size) || 0,
          expectedRent: parseInt(unitConfig.expectedRent) || 0,
          actualRent: null,
          status: "Vacant",
          tenantId: null,
          tenant: null,
          _conflict: !!existing
        });
      }
    });
    
    setPreviewUnits(generated);
    setShowPreview(true);
  };

  // Handle create
  const handleCreate = () => {
    const newUnits = previewUnits.filter(u => !u._conflict);
    
    if (newUnits.length === 0) {
      setError("No new units to create. All units already exist.");
      return;
    }
    
    // Remove temporary fields
    const cleanUnits = newUnits.map(({ _conflict, ...unit }) => unit);
    
    onAddUnits(cleanUnits);
    onClose();
  };

  // Get conflicting occupied units
  const conflictingOccupied = useMemo(() => {
    return previewUnits.filter(u => 
      u._conflict && propertyUnits.find(pu => pu.no === u.no)?.status === "Occupied"
    );
  }, [previewUnits, propertyUnits]);

  // Get conflicting vacant units
  const conflictingVacant = useMemo(() => {
    return previewUnits.filter(u => 
      u._conflict && propertyUnits.find(pu => pu.no === u.no)?.status === "Vacant"
    );
  }, [previewUnits, propertyUnits]);

  // Count new units
  const newUnitsCount = useMemo(() => {
    return previewUnits.filter(u => !u._conflict).length;
  }, [previewUnits]);

  // Check if can proceed
  const canProceed = conflictingOccupied.length === 0 && newUnitsCount > 0;

  return (
    <Drawer
      title={`Bulk Create Units — ${property.name}`}
      onClose={onClose}
      footer={
        showPreview ? (
          <>
            <button 
              className="btn btn-p" 
              onClick={handleCreate}
              disabled={!canProceed}
              style={{ opacity: canProceed ? 1 : 0.6 }}
            >
              Create {newUnitsCount} Units
            </button>
            <button className="btn" onClick={() => setShowPreview(false)}>
              Back
            </button>
            <button className="btn" onClick={onClose}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button className="btn btn-p" onClick={generatePreview}>
              Preview Units
            </button>
            <button className="btn" onClick={onClose}>
              Cancel
            </button>
          </>
        )
      }
    >
      {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}

      {!showPreview ? (
        <>
          {/* Floor Selection */}
          <div className="sect-hd">Select Floors</div>
          {availableFloors.length === 0 ? (
            <div className="al al-b" style={{ marginBottom: 12 }}>
              No floors configured for this property. Please edit the property to add floors first.
            </div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
              {sortedFloors.map(floor => (
                <label 
                  key={floor}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 12px",
                    borderRadius: 6,
                    border: `1px solid ${selectedFloors.includes(floor) ? "var(--ac)" : "var(--bd)"}`,
                    background: selectedFloors.includes(floor) ? "var(--acb)" : "var(--sf2)",
                    cursor: "pointer",
                    fontSize: 12
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedFloors.includes(floor)}
                    onChange={() => toggleFloor(floor)}
                    style={{ margin: 0 }}
                  />
                  <span style={{ fontWeight: 600 }}>{floor}</span>
                  <span style={{ color: "var(--tx3)" }}>
                    ({getFloorLabel(floor)})
                  </span>
                </label>
              ))}
            </div>
          )}

          {/* Units Per Floor */}
          <div className="form-row">
            <div className="form-lb">Units Per Floor *</div>
            <input
              className="form-in"
              type="number"
              min="1"
              max="50"
              placeholder="e.g. 8"
              value={unitsPerFloor}
              onChange={(e) => handleUnitsPerFloorChange(e.target.value)}
            />
          </div>

          {/* Unit Templates */}
          {selectedFloors.length > 0 && unitsPerFloor > 0 && (
            <>
              <div className="sect-hd" style={{ marginTop: 16 }}>
                Unit Templates
              </div>
              <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 12 }}>
                Configure unit types and sizes for each floor. Unit numbers will be generated as {`{Floor}-{Number}`} (e.g., "G-01", "1-05").
              </div>
              
              {selectedFloors.map(floor => (
                <div 
                  key={floor} 
                  style={{ 
                    marginBottom: 16, 
                    padding: 12, 
                    background: "var(--sf2)", 
                    borderRadius: 8,
                    border: "1px solid var(--bd)"
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                    {floor} — {getFloorLabel(floor)}
                  </div>
                  <div style={{ display: "grid", gap: 8 }}>
                    {(floorTemplates[floor] || []).map((template, idx) => (
                      <div 
                        key={idx}
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "center",
                          padding: "8px",
                          background: "var(--sf)",
                          borderRadius: 6
                        }}
                      >
                        <div style={{ 
                          minWidth: 50, 
                          fontSize: 12, 
                          fontWeight: 600,
                          color: "var(--tx2)"
                        }}>
                          {generateUnitNumber(floor, idx + 1)}
                        </div>
                        <select
                          className="form-in"
                          style={{ flex: 1, fontSize: 12 }}
                          value={template.type}
                          onChange={(e) => updateTemplate(floor, idx, "type", e.target.value)}
                        >
                          {unitTypes.map(t => <option key={t}>{t}</option>)}
                        </select>
                        <input
                          className="form-in"
                          type="number"
                          placeholder="Size (sqft)"
                          style={{ flex: 1, fontSize: 12 }}
                          value={template.size}
                          onChange={(e) => updateTemplate(floor, idx, "size", e.target.value)}
                        />
                        <input
                          className="form-in"
                          type="number"
                          placeholder="Rent (AED)"
                          style={{ flex: 1, fontSize: 12 }}
                          value={template.expectedRent}
                          onChange={(e) => updateTemplate(floor, idx, "expectedRent", e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}
        </>
      ) : (
        <>
          {/* Preview */}
          <div className="sect-hd">Preview</div>
          
          {/* Summary */}
          <div style={{ 
            display: "flex", 
            gap: 12, 
            marginBottom: 16,
            padding: 12,
            background: "var(--sf2)",
            borderRadius: 8
          }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: "var(--ac)" }}>
                {newUnitsCount}
              </div>
              <div style={{ fontSize: 11, color: "var(--tx3)" }}>New Units</div>
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: conflictingOccupied.length > 0 ? "#DC2626" : "#15803D" }}>
                {conflictingOccupied.length}
              </div>
              <div style={{ fontSize: 11, color: "var(--tx3)" }}>Conflicts</div>
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: "var(--tx)" }}>
                {previewUnits.length}
              </div>
              <div style={{ fontSize: 11, color: "var(--tx3)" }}>Total</div>
            </div>
          </div>

          {/* Conflicts Warning */}
          {conflictingOccupied.length > 0 && (
            <div className="al al-r" style={{ marginBottom: 12 }}>
              <strong>Cannot proceed:</strong> {conflictingOccupied.length} unit(s) are occupied and cannot be overwritten:
              <ul style={{ margin: "8px 0 0 16px", padding: 0 }}>
                {conflictingOccupied.map(u => (
                  <li key={u.no}>{u.no} — {propertyUnits.find(pu => pu.no === u.no)?.tenant}</li>
                ))}
              </ul>
            </div>
          )}

          {conflictingVacant.length > 0 && (
            <div className="al al-b" style={{ marginBottom: 12 }}>
              <strong>Note:</strong> {conflictingVacant.length} vacant unit(s) already exist and will be skipped:
              <div style={{ marginTop: 4, fontSize: 11 }}>
                {conflictingVacant.map(u => u.no).join(", ")}
              </div>
            </div>
          )}

          {/* Units List */}
          <div style={{ 
            maxHeight: 300, 
            overflow: "auto",
            border: "1px solid var(--bd)",
            borderRadius: 8
          }}>
            {previewUnits.map((unit, idx) => (
              <div 
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "8px 12px",
                  borderBottom: "1px solid var(--bd)",
                  background: unit._conflict ? "#FEF2F2" : "var(--sf)",
                  fontSize: 12
                }}
              >
                <div style={{ 
                  minWidth: 60, 
                  fontWeight: 600,
                  color: unit._conflict ? "#DC2626" : "var(--tx)"
                }}>
                  {unit.no}
                </div>
                <div style={{ minWidth: 100, color: "var(--tx2)" }}>
                  {unit.type}
                </div>
                <div style={{ minWidth: 80, color: "var(--tx3)" }}>
                  {unit.size > 0 ? `${unit.size} sqft` : "—"}
                </div>
                <div style={{ flex: 1, textAlign: "right", color: "var(--tx2)" }}>
                  {unit.expectedRent > 0 ? `AED ${unit.expectedRent.toLocaleString()}/yr` : "—"}
                </div>
                {unit._conflict && (
                  <span style={{ 
                    fontSize: 10, 
                    padding: "2px 6px", 
                    borderRadius: 4,
                    background: "#FECACA",
                    color: "#991B1B"
                  }}>
                    Exists
                  </span>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </Drawer>
  );
}
