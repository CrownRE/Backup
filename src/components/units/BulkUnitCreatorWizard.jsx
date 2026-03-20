import { useState, useMemo } from "react";
import { useApp } from "../../context/AppContext";
import { Drawer } from "../layout/Drawer";
import { 
  VALID_FLOORS, 
  sortFloors, 
  getFloorLabel, 
  generateUnitNumber,
  isValidFloor,
  getFloorShortLabel
} from "../../utils/floors";
import { fmt } from "../../utils/format";

const UNIT_TYPES_BY_PROP_TYPE = {
  Residential: ["Parking Spot","Studio","1BR Apt","2BR Apt","3BR Apt","4+BR Apt","Townhouse","Villa"],
  Commercial:  ["Retail","Office","Showroom"],
  Industrial:  ["Yard","Warehouse","Staff Accommodation","Factory","Office"],
  "Mixed Use": ["Parking Spot","Studio","1BR Apt","2BR Apt","3BR Apt","4+BR Apt","Retail","Office","Showroom"],
  Investment:  ["Parking Spot","Studio","1BR Apt","2BR Apt","3BR Apt","4+BR Apt","Retail","Office","Showroom"],
};

const FALLBACK_TYPES = ["Shop","Office","Villa","Apartment","Warehouse","Studio","Retail"];

const WIZARD_STEPS = [
  { id: 1, title: "Select Floors", description: "Choose which floors to create units on" },
  { id: 2, title: "Units Per Floor", description: "Specify how many units per floor" },
  { id: 3, title: "Unit Templates", description: "Configure unit types and details" },
  { id: 4, title: "Review & Create", description: "Preview and confirm unit creation" }
];

/**
 * BulkUnitCreatorWizard — Multi-step wizard for creating units across floors
 */
export function BulkUnitCreatorWizard({ property, onClose }) {
  const { units: allUnits, setUnits } = useApp();
  const propertyUnits = allUnits.filter(u => u.propId === property.id);
  
  const availableFloors = property.floors || [];
  const sortedFloors = sortFloors(availableFloors);
  
  const unitTypes = UNIT_TYPES_BY_PROP_TYPE[property.type] || FALLBACK_TYPES;

  // Wizard state
  const [currentStep, setCurrentStep] = useState(1);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  
  // Step 1: Floor selection
  const [selectedFloors, setSelectedFloors] = useState([]);
  
  // Step 2: Units per floor
  const [unitsPerFloor, setUnitsPerFloor] = useState("");
  const [useSameTemplate, setUseSameTemplate] = useState(true);
  
  // Step 3: Templates
  const [globalTemplate, setGlobalTemplate] = useState([]);
  const [floorTemplates, setFloorTemplates] = useState({});
  
  // Initialize global template when units per floor changes
  const initializeGlobalTemplate = (count) => {
    const template = [];
    for (let i = 0; i < count; i++) {
      template.push({
        type: unitTypes[0],
        size: "",
        expectedRent: ""
      });
    }
    setGlobalTemplate(template);
  };
  
  // Initialize floor-specific templates
  const initializeFloorTemplates = (floors, count, copyFromGlobal = true) => {
    const templates = {};
    floors.forEach(floor => {
      templates[floor] = [];
      for (let i = 0; i < count; i++) {
        templates[floor].push({
          type: copyFromGlobal && globalTemplate[i] ? globalTemplate[i].type : unitTypes[0],
          size: copyFromGlobal && globalTemplate[i] ? globalTemplate[i].size : "",
          expectedRent: copyFromGlobal && globalTemplate[i] ? globalTemplate[i].expectedRent : ""
        });
      }
    });
    setFloorTemplates(templates);
  };

  // Toggle floor selection
  const toggleFloor = (floor) => {
    setSelectedFloors(prev => {
      const isSelected = prev.includes(floor);
      if (isSelected) {
        const newFloors = prev.filter(f => f !== floor);
        // Remove template for this floor
        setFloorTemplates(t => {
          const newTemplates = { ...t };
          delete newTemplates[floor];
          return newTemplates;
        });
        return newFloors;
      } else {
        return [...prev, floor];
      }
    });
  };

  // Update global template
  const updateGlobalTemplate = (index, field, value) => {
    setGlobalTemplate(prev => prev.map((item, i) => 
      i === index ? { ...item, [field]: value } : item
    ));
  };

  // Update floor-specific template
  const updateFloorTemplate = (floor, index, field, value) => {
    setFloorTemplates(prev => ({
      ...prev,
      [floor]: prev[floor].map((item, i) => 
        i === index ? { ...item, [field]: value } : item
      )
    }));
  };

  // Generate preview units
  const generatePreviewUnits = () => {
    const generated = [];
    const count = parseInt(unitsPerFloor) || 0;
    
    selectedFloors.forEach(floor => {
      const template = useSameTemplate ? globalTemplate : (floorTemplates[floor] || []);
      for (let i = 0; i < count; i++) {
        const unitConfig = template[i] || { type: unitTypes[0], size: "", expectedRent: "" };
        const unitNo = generateUnitNumber(floor, i + 1);
        
        // Check for existing unit
        const existing = propertyUnits.find(u => u.no === unitNo);
        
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
          _existing: existing,
          _isNew: !existing
        });
      }
    });
    
    return generated;
  };

  const previewUnits = useMemo(() => {
    if (currentStep !== 4) return [];
    return generatePreviewUnits();
  }, [currentStep, selectedFloors, unitsPerFloor, globalTemplate, floorTemplates, useSameTemplate]);

  // Counts for summary
  const newUnitsCount = previewUnits.filter(u => u._isNew).length;
  const existingUnitsCount = previewUnits.filter(u => !u._isNew).length;
  const occupiedConflicts = previewUnits.filter(u => 
    u._existing && u._existing.status === "Occupied"
  );

  // Navigation handlers
  const canProceed = () => {
    switch (currentStep) {
      case 1:
        return selectedFloors.length > 0;
      case 2:
        const count = parseInt(unitsPerFloor);
        return count && count > 0 && count <= 50;
      case 3:
        return true;
      case 4:
        return occupiedConflicts.length === 0 && newUnitsCount > 0;
      default:
        return false;
    }
  };

  const handleNext = () => {
    setError("");
    
    if (currentStep === 2) {
      const count = parseInt(unitsPerFloor);
      initializeGlobalTemplate(count);
      initializeFloorTemplates(selectedFloors, count, true);
    }
    
    if (currentStep < 4) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    setError("");
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleCreate = async () => {
    setIsCreating(true);
    setError("");
    
    try {
      const newUnits = previewUnits.filter(u => u._isNew).map(({ _existing, _isNew, ...unit }) => unit);
      
      if (newUnits.length === 0) {
        setError("No new units to create.");
        setIsCreating(false);
        return;
      }
      
      setUnits(prev => [...prev, ...newUnits]);
      onClose();
    } catch (err) {
      setError("Failed to create units. Please try again.");
      setIsCreating(false);
    }
  };

  // Step indicator
  const StepIndicator = () => (
    <div style={{ 
      display: "flex", 
      justifyContent: "space-between",
      marginBottom: 20,
      padding: "12px 16px",
      background: "var(--sf2)",
      borderRadius: 8
    }}>
      {WIZARD_STEPS.map((step, idx) => (
        <div 
          key={step.id}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            flex: 1,
            opacity: step.id < currentStep ? 1 : step.id === currentStep ? 1 : 0.5
          }}
        >
          <div style={{
            width: 28,
            height: 28,
            borderRadius: "50%",
            background: step.id < currentStep ? "#15803D" : step.id === currentStep ? "var(--ac)" : "var(--bd)",
            color: step.id <= currentStep ? "#fff" : "var(--tx2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 12,
            fontWeight: 700,
            marginBottom: 4
          }}>
            {step.id < currentStep ? "✓" : step.id}
          </div>
          <div style={{ fontSize: 10, fontWeight: 600, color: "var(--tx)" }}>
            {step.title}
          </div>
        </div>
      ))}
    </div>
  );

  // Step 1: Select Floors
  const Step1Floors = () => (
    <>
      <div className="sect-hd">Select Floors</div>
      <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 12 }}>
        Choose which floors to create units on. You can select multiple floors.
      </div>
      
      {sortedFloors.length === 0 ? (
        <div className="al al-b" style={{ marginBottom: 12 }}>
          No floors configured for this property. Please edit the property to add floors first.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 8 }}>
          {sortedFloors.map(floor => {
            const isSelected = selectedFloors.includes(floor);
            const unitCount = propertyUnits.filter(u => u.floor === floor).length;
            
            return (
              <button
                key={floor}
                onClick={() => toggleFloor(floor)}
                style={{
                  padding: "12px 8px",
                  borderRadius: 8,
                  border: `2px solid ${isSelected ? "var(--ac)" : "var(--bd)"}`,
                  background: isSelected ? "var(--acb)" : "var(--sf)",
                  cursor: "pointer",
                  textAlign: "center"
                }}
              >
                <div style={{ fontSize: 18, fontWeight: 700, color: "var(--tx)" }}>
                  {floor}
                </div>
                <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 2 }}>
                  {getFloorLabel(floor)}
                </div>
                {unitCount > 0 && (
                  <div style={{ fontSize: 10, color: "var(--ac)", marginTop: 4 }}>
                    {unitCount} units exist
                  </div>
                )}
                {isSelected && (
                  <div style={{ 
                    fontSize: 14, 
                    color: "#15803D",
                    marginTop: 4
                  }}>
                    ✓ Selected
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
      
      {selectedFloors.length > 0 && (
        <div style={{ marginTop: 16, padding: 12, background: "var(--acb)", borderRadius: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ac)" }}>
            {selectedFloors.length} floor(s) selected
          </div>
          <div style={{ fontSize: 11, color: "var(--tx2)", marginTop: 4 }}>
            {selectedFloors.map(getFloorShortLabel).join(", ")}
          </div>
        </div>
      )}
    </>
  );

  // Step 2: Units Per Floor
  const Step2Count = () => (
    <>
      <div className="sect-hd">Units Per Floor</div>
      <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 16 }}>
        Specify how many units to create on each selected floor.
      </div>
      
      <div className="form-row">
        <div className="form-lb">Number of Units Per Floor *</div>
        <input
          className="form-in"
          type="number"
          min="1"
          max="50"
          placeholder="e.g. 8"
          value={unitsPerFloor}
          onChange={(e) => setUnitsPerFloor(e.target.value)}
        />
        <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 4 }}>
          Maximum 50 units per floor. Total units: {selectedFloors.length * (parseInt(unitsPerFloor) || 0)}
        </div>
      </div>
      
      <div style={{ marginTop: 20 }}>
        <div className="form-lb">Template Configuration</div>
        <label style={{ 
          display: "flex", 
          alignItems: "center", 
          gap: 8, 
          padding: 12, 
          background: "var(--sf2)",
          borderRadius: 8,
          cursor: "pointer"
        }}>
          <input
            type="radio"
            checked={useSameTemplate}
            onChange={() => setUseSameTemplate(true)}
          />
          <div>
            <div style={{ fontWeight: 600 }}>Use same template for all floors</div>
            <div style={{ fontSize: 11, color: "var(--tx3)" }}>All floors will have identical unit types</div>
          </div>
        </label>
        
        <label style={{ 
          display: "flex", 
          alignItems: "center", 
          gap: 8, 
          padding: 12, 
          background: "var(--sf2)",
          borderRadius: 8,
          cursor: "pointer",
          marginTop: 8
        }}>
          <input
            type="radio"
            checked={!useSameTemplate}
            onChange={() => setUseSameTemplate(false)}
          />
          <div>
            <div style={{ fontWeight: 600 }}>Configure each floor separately</div>
            <div style={{ fontSize: 11, color: "var(--tx3)" }}>Customize unit types per floor</div>
          </div>
        </label>
      </div>
      
      {selectedFloors.length > 0 && unitsPerFloor && (
        <div style={{ marginTop: 16, padding: 12, background: "var(--acb)", borderRadius: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ac)" }}>
            Will create {selectedFloors.length * parseInt(unitsPerFloor)} total units
          </div>
          <div style={{ fontSize: 11, color: "var(--tx2)" }}>
            {unitsPerFloor} units × {selectedFloors.length} floors
          </div>
        </div>
      )}
    </>
  );

  // Step 3: Templates
  const Step3Templates = () => {
    const count = parseInt(unitsPerFloor) || 0;
    
    return (
      <>
        <div className="sect-hd">Unit Templates</div>
        <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 12 }}>
          Configure unit types, sizes, and expected rent. Unit numbers will be generated as {"{Floor}-{Number}"} (e.g., "G-01", "1-05").
        </div>
        
        {useSameTemplate ? (
          // Global template for all floors
          <div style={{ 
            border: "1px solid var(--bd)", 
            borderRadius: 8,
            overflow: "hidden"
          }}>
            <div style={{ 
              padding: "10px 12px", 
              background: "var(--sf2)",
              fontWeight: 600,
              borderBottom: "1px solid var(--bd)"
            }}>
              Template for All Floors
            </div>
            <div style={{ maxHeight: 300, overflow: "auto" }}>
              {globalTemplate.map((template, idx) => (
                <div 
                  key={idx}
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                    padding: "10px 12px",
                    borderBottom: "1px solid var(--bd)",
                    background: idx % 2 === 0 ? "var(--sf)" : "var(--sf2)"
                  }}
                >
                  <div style={{ 
                    minWidth: 60, 
                    fontSize: 12, 
                    fontWeight: 600,
                    color: "var(--tx2)"
                  }}>
                    Unit {idx + 1}
                  </div>
                  <select
                    className="form-in"
                    style={{ flex: 1.5, fontSize: 12 }}
                    value={template.type}
                    onChange={(e) => updateGlobalTemplate(idx, "type", e.target.value)}
                  >
                    {unitTypes.map(t => <option key={t}>{t}</option>)}
                  </select>
                  <input
                    className="form-in"
                    type="number"
                    placeholder="Size (sqft)"
                    style={{ flex: 1, fontSize: 12 }}
                    value={template.size}
                    onChange={(e) => updateGlobalTemplate(idx, "size", e.target.value)}
                  />
                  <input
                    className="form-in"
                    type="number"
                    placeholder="Rent (AED)"
                    style={{ flex: 1, fontSize: 12 }}
                    value={template.expectedRent}
                    onChange={(e) => updateGlobalTemplate(idx, "expectedRent", e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        ) : (
          // Per-floor templates
          <div style={{ maxHeight: 400, overflow: "auto" }}>
            {selectedFloors.map(floor => (
              <div 
                key={floor}
                style={{ 
                  marginBottom: 12,
                  border: "1px solid var(--bd)", 
                  borderRadius: 8,
                  overflow: "hidden"
                }}
              >
                <div style={{ 
                  padding: "10px 12px", 
                  background: "var(--acb)",
                  fontWeight: 600,
                  borderBottom: "1px solid var(--bd)"
                }}>
                  {floor} — {getFloorLabel(floor)}
                </div>
                <div>
                  {(floorTemplates[floor] || []).map((template, idx) => (
                    <div 
                      key={idx}
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        padding: "8px 12px",
                        borderBottom: "1px solid var(--bd)",
                        background: idx % 2 === 0 ? "var(--sf)" : "var(--sf2)"
                      }}
                    >
                      <div style={{ 
                        minWidth: 60, 
                        fontSize: 11, 
                        fontWeight: 600,
                        color: "var(--tx2)"
                      }}>
                        {generateUnitNumber(floor, idx + 1)}
                      </div>
                      <select
                        className="form-in"
                        style={{ flex: 1.5, fontSize: 12 }}
                        value={template.type}
                        onChange={(e) => updateFloorTemplate(floor, idx, "type", e.target.value)}
                      >
                        {unitTypes.map(t => <option key={t}>{t}</option>)}
                      </select>
                      <input
                        className="form-in"
                        type="number"
                        placeholder="Size"
                        style={{ flex: 1, fontSize: 12 }}
                        value={template.size}
                        onChange={(e) => updateFloorTemplate(floor, idx, "size", e.target.value)}
                      />
                      <input
                        className="form-in"
                        type="number"
                        placeholder="Rent"
                        style={{ flex: 1, fontSize: 12 }}
                        value={template.expectedRent}
                        onChange={(e) => updateFloorTemplate(floor, idx, "expectedRent", e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </>
    );
  };

  // Step 4: Review
  const Step4Review = () => {
    const groupedByFloor = previewUnits.reduce((acc, unit) => {
      if (!acc[unit.floor]) acc[unit.floor] = [];
      acc[unit.floor].push(unit);
      return acc;
    }, {});
    
    return (
      <>
        <div className="sect-hd">Review & Create</div>
        
        {/* Summary Cards */}
        <div style={{ 
          display: "grid", 
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 12,
          marginBottom: 16
        }}>
          <div style={{ 
            padding: 16, 
            background: "#15803D", 
            color: "#fff",
            borderRadius: 8,
            textAlign: "center"
          }}>
            <div style={{ fontSize: 28, fontWeight: 700 }}>{newUnitsCount}</div>
            <div style={{ fontSize: 11, opacity: 0.9 }}>New Units</div>
          </div>
          <div style={{ 
            padding: 16, 
            background: occupiedConflicts.length > 0 ? "#DC2626" : "#D97706", 
            color: "#fff",
            borderRadius: 8,
            textAlign: "center"
          }}>
            <div style={{ fontSize: 28, fontWeight: 700 }}>{existingUnitsCount}</div>
            <div style={{ fontSize: 11, opacity: 0.9 }}>Already Exist</div>
          </div>
          <div style={{ 
            padding: 16, 
            background: "var(--sf2)", 
            border: "1px solid var(--bd)",
            borderRadius: 8,
            textAlign: "center"
          }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: "var(--tx)" }}>
              {selectedFloors.length}
            </div>
            <div style={{ fontSize: 11, color: "var(--tx3)" }}>Floors</div>
          </div>
        </div>

        {/* Conflict Warning */}
        {occupiedConflicts.length > 0 && (
          <div className="al al-r" style={{ marginBottom: 12 }}>
            <strong>Cannot create:</strong> {occupiedConflicts.length} unit(s) are occupied and cannot be overwritten.
            <ul style={{ margin: "8px 0 0 16px", padding: 0 }}>
              {occupiedConflicts.map(u => (
                <li key={u.no}>{u.no} — {u._existing.tenant}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Units by Floor */}
        <div style={{ maxHeight: 300, overflow: "auto", border: "1px solid var(--bd)", borderRadius: 8 }}>
          {Object.entries(groupedByFloor).map(([floor, units]) => (
            <div key={floor}>
              <div style={{ 
                padding: "8px 12px", 
                background: "var(--acb)",
                fontWeight: 600,
                fontSize: 12,
                borderBottom: "1px solid var(--bd)"
              }}>
                {floor} — {getFloorLabel(floor)} ({units.length} units)
              </div>
              <div>
                {units.map((unit, idx) => (
                  <div 
                    key={idx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "6px 12px",
                      borderBottom: "1px solid var(--bd)",
                      background: unit._isNew ? "var(--sf)" : "#FEF2F2",
                      fontSize: 12
                    }}
                  >
                    <div style={{ 
                      minWidth: 60, 
                      fontWeight: 600,
                      color: unit._isNew ? "var(--tx)" : "#DC2626"
                    }}>
                      {unit.no}
                    </div>
                    <div style={{ minWidth: 100, color: "var(--tx2)" }}>
                      {unit.type}
                    </div>
                    <div style={{ minWidth: 70, color: "var(--tx3)" }}>
                      {unit.size > 0 ? `${unit.size} sqft` : "—"}
                    </div>
                    <div style={{ flex: 1, textAlign: "right", color: "var(--tx2)" }}>
                      {unit.expectedRent > 0 ? fmt(unit.expectedRent) : "—"}
                    </div>
                    {!unit._isNew && (
                      <span style={{ 
                        fontSize: 10, 
                        padding: "2px 6px", 
                        borderRadius: 4,
                        background: unit._existing.status === "Occupied" ? "#FECACA" : "#FEF3C7",
                        color: unit._existing.status === "Occupied" ? "#991B1B" : "#92400E"
                      }}>
                        {unit._existing.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </>
    );
  };

  // Footer buttons based on step
  const getFooter = () => {
    const buttons = [];
    
    if (currentStep > 1) {
      buttons.push(
        <button key="back" className="btn" onClick={handleBack}>
          ← Back
        </button>
      );
    }
    
    if (currentStep < 4) {
      buttons.push(
        <button 
          key="next" 
          className="btn btn-p" 
          onClick={handleNext}
          disabled={!canProceed()}
          style={{ opacity: canProceed() ? 1 : 0.6 }}
        >
          Next →
        </button>
      );
    } else {
      buttons.push(
        <button 
          key="create" 
          className="btn btn-p" 
          onClick={handleCreate}
          disabled={!canProceed() || isCreating}
          style={{ opacity: canProceed() && !isCreating ? 1 : 0.6 }}
        >
          {isCreating ? "Creating..." : `Create ${newUnitsCount} Units`}
        </button>
      );
    }
    
    buttons.push(
      <button key="cancel" className="btn" onClick={onClose} disabled={isCreating}>
        Cancel
      </button>
    );
    
    return <>{buttons}</>;
  };

  return (
    <Drawer
      title="Bulk Create Units — Wizard"
      onClose={onClose}
      footer={getFooter()}
    >
      <StepIndicator />
      
      {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}
      
      <div style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: "var(--tx)" }}>
          {WIZARD_STEPS[currentStep - 1].title}
        </div>
        <div style={{ fontSize: 12, color: "var(--tx3)" }}>
          {WIZARD_STEPS[currentStep - 1].description}
        </div>
      </div>
      
      {currentStep === 1 && <Step1Floors />}
      {currentStep === 2 && <Step2Count />}
      {currentStep === 3 && <Step3Templates />}
      {currentStep === 4 && <Step4Review />}
    </Drawer>
  );
}

export default BulkUnitCreatorWizard;
