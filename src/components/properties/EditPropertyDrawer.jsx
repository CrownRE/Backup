import { useState, useMemo } from "react";
import { useApp } from "../../context/AppContext";
import { fmt } from "../../utils/format";
import { BANK_ACCOUNT_REPS } from "../../utils/businessRules";
import { Drawer } from "../layout/Drawer";
import { VALID_FLOORS, sortFloors, getFloorLabel, canRemoveFloor, getFloorsWithUnits, getUnitCountOnFloor } from "../../utils/floors";

const PROP_TYPES = ["Commercial", "Residential", "Industrial", "Mixed-Use", "Investment", "Petrol Station", "School", "Farm"];
const PROP_STATUSES = ["Built", "Unbuilt", "Developing"];
const BANK_OPTIONS = ["None", "ENBD ****4521", "ADCB ****7789", "FAB ****3344"];

const emptyOwner = () => ({ name: "", pct: "" });

export function EditPropertyDrawer({ property, onClose }) {
  const { setProperties, owners: registeredOwners, units } = useApp();

  // Initialize state from property data
  const [name, setName] = useState(property.name || "");
  const [area, setArea] = useState(property.area || "");
  const [type, setType] = useState(property.type || "Commercial");
  const [govNumber, setGovNumber] = useState(property.govNumber || "");
  const [mapsUrl, setMapsUrl] = useState(property.mapsUrl || "");
  const [value, setValue] = useState(property.value || "");
  const [acquisitionDate,        setAcquisitionDate]        = useState(property.acquisitionDate        || "");
  const [lastValuationDate,      setLastValuationDate]      = useState(property.lastValuationDate      || "");
  const [mortgageLender,         setMortgageLender]         = useState(property.mortgageLender         || "");
  const [mortgageBalance,        setMortgageBalance]        = useState(property.mortgageBalance        != null ? String(property.mortgageBalance)        : "");
  const [mortgageRate,           setMortgageRate]           = useState(property.mortgageRate           != null ? String(property.mortgageRate)           : "");
  const [mortgageEndDate,        setMortgageEndDate]        = useState(property.mortgageEndDate        || "");
  const [insuranceProvider,      setInsuranceProvider]      = useState(property.insuranceProvider      || "");
  const [insuranceAnnualPremium, setInsuranceAnnualPremium] = useState(property.insuranceAnnualPremium != null ? String(property.insuranceAnnualPremium) : "");
  const [insuranceExpiryDate,    setInsuranceExpiryDate]    = useState(property.insuranceExpiryDate    || "");
  const [depreciationMethod,     setDepreciationMethod]     = useState(property.depreciationMethod     || "Straight-Line");
  const [usefulLifeYears,        setUsefulLifeYears]        = useState(property.usefulLifeYears        != null ? String(property.usefulLifeYears)        : "");
  const [accumulatedDepreciation,setAccumulatedDepreciation]= useState(property.accumulatedDepreciation!= null ? String(property.accumulatedDepreciation): "");
  const [propertyStatus, setPropertyStatus] = useState(property.propertyStatus || "Built");
  const [bank, setBank] = useState(property.bank || "None");
  const [customBank, setCustomBank] = useState("");
  const [bankRepresentative, setBankRepresentative] = useState(property.bankRepresentative || null);
  const [owners, setOwners] = useState(
    property.owners?.length > 0 
      ? property.owners.map(o => ({ name: o.name, pct: o.pct.toString() }))
      : [emptyOwner()]
  );
  const [floors, setFloors] = useState(property.floors || []);
  const [floorInput, setFloorInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  // Property units for floor conflict checking
  const propertyUnits = units.filter(u => u.propId === property.id);
  
  // Get floors that cannot be removed (have units)
  const floorsWithUnits = useMemo(() => {
    return getFloorsWithUnits(units, property.id, floors);
  }, [units, property.id, floors]);

  // Check if using custom bank (not in predefined list)
  const isCustomBank = useMemo(() => {
    return property.bank && !BANK_OPTIONS.includes(property.bank) && property.bank !== "None";
  }, [property.bank]);

  // Initialize custom bank if needed
  useState(() => {
    if (isCustomBank) {
      setBank("other");
      setCustomBank(property.bank);
    }
  });

  // Calculate total percentage
  const totalPct = owners.reduce((s, o) => s + (parseFloat(o.pct) || 0), 0);
  const isTotalValid = Math.abs(totalPct - 100) < 0.01;
  
  // Check for duplicate owners
  const ownerNames = owners.map(o => o.name.trim()).filter(n => n);
  const hasDuplicates = ownerNames.length !== new Set(ownerNames).size;

  // Get available bank representatives based on selected bank
  const bankRepOptions = useMemo(() => {
    if (!bank || bank === "None" || bank === "other") return [];
    const rep = BANK_ACCOUNT_REPS[bank];
    if (rep?.representative) return [rep.representative];
    return [];
  }, [bank]);

  // Owner management functions
  const addOwner = () => setOwners((o) => [...o, emptyOwner()]);
  const removeOwner = (i) => setOwners((o) => o.filter((_, idx) => idx !== i));
  const setOwnerField = (i, field, val) =>
    setOwners((o) => o.map((owner, idx) => idx === i ? { ...owner, [field]: val } : owner));

  // Floor management
  const addFloor = () => {
    if (!floorInput) return;
    if (floors.includes(floorInput)) {
      setFloorInput("");
      return;
    }
    setFloors(prev => sortFloors([...prev, floorInput]));
    setFloorInput("");
  };

  const removeFloor = (floorToRemove) => {
    // Check if floor has units
    const unitCount = getUnitCountOnFloor(propertyUnits, floorToRemove);
    if (unitCount > 0) {
      setError(`Cannot remove ${floorToRemove}: ${unitCount} unit(s) exist on this floor. Remove or reassign units first.`);
      return;
    }
    setFloors(prev => prev.filter(f => f !== floorToRemove));
    setError("");
  };

  // Handle bank change - update representative options
  const handleBankChange = (newBank) => {
    setBank(newBank);
    if (newBank !== "other" && newBank !== "None") {
      const rep = BANK_ACCOUNT_REPS[newBank];
      setBankRepresentative(rep?.representative || null);
    } else {
      setBankRepresentative(null);
    }
  };

  // Validation
  const validate = () => {
    if (!name.trim()) return "Property name is required.";
    if (name.trim().length < 2) return "Property name must be at least 2 characters.";
    if (!area.trim()) return "Area/location is required.";
    if (!type) return "Property type is required.";
    if (value && (isNaN(parseFloat(value)) || parseFloat(value) <= 0)) {
      return "Property value must be a positive number.";
    }
    if (owners.length === 0) return "At least one owner is required.";
    if (owners.some((o) => !o.name.trim())) return "All owners must have a name.";
    if (owners.some((o) => !o.pct || parseFloat(o.pct) <= 0)) {
      return "All owners must have a valid percentage greater than 0.";
    }
    // Check for duplicate owners
    const ownerNames = owners.map(o => o.name.trim());
    if (new Set(ownerNames).size !== ownerNames.length) {
      return "Duplicate owners are not allowed.";
    }
    if (!isTotalValid) return `Owner percentages must total 100%. Currently: ${totalPct}%`;
    if (bank === "None") return "Bank account is required.";
    if (floors.length === 0) return "At least one floor is required.";
    return null;
  };

  const handleSave = async () => {
    setError("");
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);

    try {
      const resolvedBank = bank === "other" ? customBank.trim() : bank;
      const rep = resolvedBank !== "None" ? BANK_ACCOUNT_REPS[resolvedBank] : null;

      const updatedProperty = {
        ...property,
        name: name.trim(),
        area: area.trim(),
        type,
        govNumber: govNumber.trim(),
        mapsUrl: mapsUrl.trim() || null,
        value: parseFloat(value) || 0,
        acquisitionDate:         acquisitionDate        || null,
        lastValuationDate:       lastValuationDate       || null,
        mortgageLender:          mortgageLender.trim()   || null,
        mortgageBalance:         mortgageBalance         ? parseFloat(mortgageBalance)         : null,
        mortgageRate:            mortgageRate            ? parseFloat(mortgageRate)            : null,
        mortgageEndDate:         mortgageEndDate         || null,
        insuranceProvider:       insuranceProvider.trim()|| null,
        insuranceAnnualPremium:  insuranceAnnualPremium  ? parseFloat(insuranceAnnualPremium)  : null,
        insuranceExpiryDate:     insuranceExpiryDate     || null,
        depreciationMethod:      depreciationMethod      || null,
        usefulLifeYears:         usefulLifeYears         ? parseInt(usefulLifeYears)           : null,
        accumulatedDepreciation: accumulatedDepreciation ? parseFloat(accumulatedDepreciation) : null,
        propertyStatus,
        floors: [...floors],
        bank: resolvedBank,
        bankRepresentative: bankRepresentative || rep?.representative || property.bankRepresentative,
        owners: owners.map((o) => ({ name: o.name.trim(), pct: parseFloat(o.pct) })),
      };

      setProperties((ps) => ps.map((p) => (p.id === updatedProperty.id ? updatedProperty : p)));
      onClose();
    } catch (err) {
      setError("Failed to save changes. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const isValid = !validate();

  return (
    <Drawer
      title={`Edit Property — ${property.name}`}
      onClose={onClose}
      footer={<>
        <button 
          className="btn btn-p" 
          onClick={handleSave} 
          disabled={!isValid || isSaving}
          style={{ opacity: !isValid || isSaving ? 0.6 : 1 }}
        >
          {isSaving ? "Saving..." : "Save Changes"}
        </button>
        <button className="btn" onClick={onClose} disabled={isSaving}>Cancel</button>
      </>}
    >
      {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}

      <div className="sect-hd">Property Details</div>

      <div className="form-row">
        <div className="form-lb">Property Name *</div>
        <input 
          className="form-in" 
          placeholder="e.g. Al Noor Heights" 
          value={name} 
          onChange={(e) => setName(e.target.value)} 
        />
      </div>

      <div className="form-row">
        <div className="form-lb">Area / Location *</div>
        <input 
          className="form-in" 
          placeholder="e.g. Al Nahda, Sharjah" 
          value={area} 
          onChange={(e) => setArea(e.target.value)} 
        />
      </div>

      <div className="form-row">
        <div className="form-lb">Type *</div>
        <select className="form-in" value={type} onChange={(e) => setType(e.target.value)}>
          {PROP_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>

      <div className="form-row">
        <div className="form-lb">Government Number</div>
        <input 
          className="form-in" 
          placeholder="e.g. SHJ-GOV-2001" 
          value={govNumber} 
          onChange={(e) => setGovNumber(e.target.value)} 
        />
      </div>

      <div className="form-row">
        <div className="form-lb">Google Maps URL</div>
        <input 
          className="form-in" 
          placeholder="https://maps.google.com/..." 
          value={mapsUrl} 
          onChange={(e) => setMapsUrl(e.target.value)} 
        />
      </div>

      <div className="form-row">
        <div className="form-lb">Property Status</div>
        <select className="form-in" value={propertyStatus} onChange={(e) => setPropertyStatus(e.target.value)}>
          {PROP_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {/* Floors Section */}
      <div className="sect-hd" style={{ marginTop: 16 }}>Floors *</div>
      <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8 }}>
        Manage floors for this property. Floors with units cannot be removed.
      </div>
      
      {/* Floor tags with unit counts */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        {floors.map((floor) => {
          const unitCount = getUnitCountOnFloor(propertyUnits, floor);
          const canRemove = unitCount === 0;
          
          return (
            <span 
              key={floor}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 10px",
                background: canRemove ? "var(--acb)" : "#F3F4F6",
                color: canRemove ? "var(--ac)" : "var(--tx2)",
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 600,
                opacity: canRemove ? 1 : 0.8
              }}
              title={canRemove ? "Click × to remove" : `${unitCount} unit(s) on this floor`}
            >
              {floor}
              {unitCount > 0 && (
                <span style={{ 
                  fontSize: 10, 
                  background: "var(--sf)", 
                  padding: "1px 5px", 
                  borderRadius: 10 
                }}>
                  {unitCount}
                </span>
              )}
              {canRemove ? (
                <button
                  onClick={() => removeFloor(floor)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontSize: 14,
                    lineHeight: 1,
                    padding: 0,
                    color: "var(--ac)"
                  }}
                  title="Remove floor"
                >
                  ×
                </button>
              ) : (
                <span style={{ fontSize: 12, color: "var(--tx3)", marginLeft: 2 }}>🔒</span>
              )}
            </span>
          );
        })}
        {floors.length === 0 && (
          <span style={{ fontSize: 12, color: "var(--tx3)", fontStyle: "italic" }}>
            No floors configured
          </span>
        )}
      </div>

      {/* Add floor */}
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <select 
          className="form-in" 
          value={floorInput}
          onChange={(e) => setFloorInput(e.target.value)}
          style={{ flex: 1 }}
        >
          <option value="">Select floor to add...</option>
          {VALID_FLOORS.filter(f => !floors.includes(f)).map((f) => (
            <option key={f} value={f}>
              {f} — {getFloorLabel(f)}
            </option>
          ))}
        </select>
        <button 
          className="btn" 
          onClick={addFloor}
          disabled={!floorInput}
          style={{ opacity: floorInput ? 1 : 0.6 }}
        >
          + Add
        </button>
      </div>

      <div className="sect-hd" style={{ marginTop: 16 }}>Financials</div>

      <div className="form-row">
        <div className="form-lb">Property Value (AED)</div>
        <input 
          className="form-in" 
          type="number" 
          min="0"
          placeholder="e.g. 12000000" 
          value={value} 
          onChange={(e) => setValue(e.target.value)} 
        />
      </div>

      <div className="sect-hd" style={{ marginTop: 16 }}>Acquisition & Valuation</div>
      <div className="form-row">
        <div className="form-lb">Acquisition Date</div>
        <input className="form-in" type="date" value={acquisitionDate} onChange={(e) => setAcquisitionDate(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Last Valuation Date</div>
        <input className="form-in" type="date" value={lastValuationDate} onChange={(e) => setLastValuationDate(e.target.value)} />
      </div>

      <div className="sect-hd" style={{ marginTop: 16 }}>Mortgage</div>
      <div className="form-row">
        <div className="form-lb">Lender</div>
        <input className="form-in" placeholder="e.g. Emirates NBD" value={mortgageLender} onChange={(e) => setMortgageLender(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Outstanding Balance (AED)</div>
        <input className="form-in" type="number" min="0" placeholder="e.g. 3500000" value={mortgageBalance} onChange={(e) => setMortgageBalance(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Interest Rate (%)</div>
        <input className="form-in" type="number" min="0" step="0.01" placeholder="e.g. 4.25" value={mortgageRate} onChange={(e) => setMortgageRate(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Maturity Date</div>
        <input className="form-in" type="date" value={mortgageEndDate} onChange={(e) => setMortgageEndDate(e.target.value)} />
      </div>

      <div className="sect-hd" style={{ marginTop: 16 }}>Insurance</div>
      <div className="form-row">
        <div className="form-lb">Insurer</div>
        <input className="form-in" placeholder="e.g. Oman Insurance" value={insuranceProvider} onChange={(e) => setInsuranceProvider(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Annual Premium (AED)</div>
        <input className="form-in" type="number" min="0" placeholder="e.g. 18000" value={insuranceAnnualPremium} onChange={(e) => setInsuranceAnnualPremium(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Policy Expiry</div>
        <input className="form-in" type="date" value={insuranceExpiryDate} onChange={(e) => setInsuranceExpiryDate(e.target.value)} />
      </div>

      <div className="sect-hd" style={{ marginTop: 16 }}>Depreciation</div>
      <div className="form-row">
        <div className="form-lb">Method</div>
        <select className="form-in" value={depreciationMethod} onChange={(e) => setDepreciationMethod(e.target.value)}>
          <option>Straight-Line</option>
          <option>Declining Balance</option>
          <option>None</option>
        </select>
      </div>
      <div className="form-row">
        <div className="form-lb">Useful Life (years)</div>
        <input className="form-in" type="number" min="1" placeholder="e.g. 40" value={usefulLifeYears} onChange={(e) => setUsefulLifeYears(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-lb">Accumulated Depreciation (AED)</div>
        <input className="form-in" type="number" min="0" placeholder="e.g. 450000" value={accumulatedDepreciation} onChange={(e) => setAccumulatedDepreciation(e.target.value)} />
      </div>

      <div className="sect-hd" style={{ marginTop: 16 }}>Bank Account</div>

      <div className="form-row">
        <div className="form-lb">Bank Account *</div>
        <select className="form-in" value={bank} onChange={(e) => handleBankChange(e.target.value)}>
          {BANK_OPTIONS.map((b) => <option key={b}>{b}</option>)}
          <option value="other">Other (enter manually)</option>
        </select>
      </div>

      {bank === "other" && (
        <div className="form-row">
          <div className="form-lb">Bank Account No.</div>
          <input 
            className="form-in" 
            placeholder="e.g. HSBC ****1234" 
            value={customBank} 
            onChange={(e) => setCustomBank(e.target.value)} 
          />
        </div>
      )}

      {bank !== "None" && bank !== "other" && bankRepOptions.length > 0 && (
        <div className="form-row">
          <div className="form-lb">Bank Representative</div>
          <select 
            className="form-in" 
            value={bankRepresentative?.name || ""} 
            onChange={(e) => {
              const selected = bankRepOptions.find(r => r.name === e.target.value);
              setBankRepresentative(selected || null);
            }}
          >
            <option value="">Select representative...</option>
            {bankRepOptions.map((rep) => (
              <option key={rep.name} value={rep.name}>{rep.name}</option>
            ))}
          </select>
        </div>
      )}

      <div className="sect-hd" style={{ marginTop: 16 }}>Ownership *</div>
      
      {owners.map((o, i) => {
        // Get list of owners already selected in other rows
        const selectedOwners = owners
          .filter((_, idx) => idx !== i)
          .map(owner => owner.name.trim())
          .filter(name => name);
        
        return (
        <div key={i} style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
          <select
            className="form-in"
            value={o.name}
            onChange={(e) => setOwnerField(i, "name", e.target.value)}
            style={{ flex: 2 }}
          >
            <option value="">Select owner...</option>
            {(registeredOwners || [])
              .filter((ro) => !selectedOwners.includes(ro.name))
              .map((ro) => (
                <option key={ro.id} value={ro.name}>{ro.name}</option>
              ))}
          </select>
          <input
            className="form-in"
            type="number"
            placeholder="%"
            min="1"
            max="100"
            value={o.pct}
            onChange={(e) => setOwnerField(i, "pct", e.target.value)}
            style={{ flex: 1, minWidth: 60 }}
          />
          {owners.length > 1 && (
            <button 
              className="btn" 
              style={{ fontSize: 12, padding: "4px 8px" }} 
              onClick={() => removeOwner(i)}
              title="Remove owner"
            >
              ✕
            </button>
          )}
        </div>
        );
      })}
      
      {hasDuplicates && (
        <div className="al al-r" style={{ marginTop: 8, fontSize: 11 }}>
          ⚠ Duplicate owners selected. Each owner can only appear once.
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
        <button className="btn" style={{ fontSize: 11 }} onClick={addOwner}>+ Add Owner</button>
        <span style={{ 
          fontSize: 11, 
          color: hasDuplicates ? "#DC2626" : (isTotalValid ? "#15803D" : "#DC2626"), 
          fontWeight: 700 
        }}>
          Total: {totalPct}%{hasDuplicates && " (Duplicates found)"}{!isTotalValid && !hasDuplicates && " ⚠️ Must equal 100%"}
        </span>
      </div>

      {!isTotalValid && (
        <div className="al al-r" style={{ marginTop: 10, fontSize: 11 }}>
          Owner percentages must total exactly 100% before saving.
        </div>
      )}
    </Drawer>
  );
}
