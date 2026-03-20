import { useState } from "react";
import { useApp }   from "../../context/AppContext";
import { fmt }      from "../../utils/format";
import { DEFAULT_RESERVE_PCT } from "../../utils/businessRules";
import { Drawer }   from "../layout/Drawer";
import { VALID_FLOORS, sortFloors, getFloorLabel, getDefaultFloors } from "../../utils/floors";

const PROP_TYPES    = ["Commercial","Residential","Industrial","Mixed-Use","Investment","Petrol Station","School","Farm"];
const PROP_STATUSES = ["Built","Unbuilt","Developing"];
const BANKS         = ["None","ENBD ****4521","ADCB ****7789","FAB ****3344"];

const emptyOwner = () => ({ name: "", pct: "" });

export function NewPropertyDrawer({ onClose }) {
  const { setProperties, owners: registeredOwners } = useApp();

  const [name,              setName]              = useState("");
  const [companyCode,       setCompanyCode]       = useState("");
  const [area,              setArea]              = useState("");
  const [govNumber,         setGovNumber]         = useState("");
  const [deedNumber,        setDeedNumber]        = useState("");
  const [mapsUrl,           setMapsUrl]           = useState("");
  const [type,              setType]              = useState("Commercial");
  const [propertyStatus,    setPropertyStatus]    = useState("Built");
  const [bank,              setBank]              = useState("None");
  const [customBank,        setCustomBank]        = useState("");
  const [value,             setValue]             = useState("");
  const [purchaseValue,     setPurchaseValue]     = useState("");
  const [capitalInvestment, setCapitalInvestment] = useState("");
  const [acquisitionDate,        setAcquisitionDate]        = useState("");
  const [lastValuationDate,      setLastValuationDate]      = useState("");
  const [mortgageLender,         setMortgageLender]         = useState("");
  const [mortgageBalance,        setMortgageBalance]        = useState("");
  const [mortgageRate,           setMortgageRate]           = useState("");
  const [mortgageEndDate,        setMortgageEndDate]        = useState("");
  const [insuranceProvider,      setInsuranceProvider]      = useState("");
  const [insuranceAnnualPremium, setInsuranceAnnualPremium] = useState("");
  const [insuranceExpiryDate,    setInsuranceExpiryDate]    = useState("");
  const [depreciationMethod,     setDepreciationMethod]     = useState("Straight-Line");
  const [usefulLifeYears,        setUsefulLifeYears]        = useState("");
  const [accumulatedDepreciation,setAccumulatedDepreciation]= useState("");
  const [vatTrnOwnerId,     setVatTrnOwnerId]     = useState("");
  const [owners,            setOwners]            = useState([emptyOwner()]);
  const [floors,            setFloors]            = useState(getDefaultFloors());
  const [floorInput,        setFloorInput]        = useState("");
  const [error,             setError]             = useState("");

  const totalInvestment =
    (parseFloat(purchaseValue) || 0) + (parseFloat(capitalInvestment) || 0);

  const addOwner    = () => setOwners((o) => [...o, emptyOwner()]);
  const removeOwner = (i) => setOwners((o) => o.filter((_, idx) => idx !== i));
  const setOwnerField = (i, field, val) =>
    setOwners((o) => o.map((owner, idx) => idx === i ? { ...owner, [field]: val } : owner));

  const totalPct = owners.reduce((s, o) => s + (parseFloat(o.pct) || 0), 0);
  
  // Check for duplicate owners
  const ownerNames = owners.map(o => o.name.trim()).filter(n => n);
  const hasDuplicates = ownerNames.length !== new Set(ownerNames).size;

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

  const removeFloor = (floor) => {
    setFloors(prev => prev.filter(f => f !== floor));
  };

  const handleCreate = () => {
    if (!name.trim())      { setError("Property name is required."); return; }
    if (!area.trim())      { setError("Area/location is required."); return; }
    if (!govNumber.trim()) { setError("Gov. Number is required."); return; }
    if (owners.some((o) => !o.name.trim() || !o.pct)) {
      setError("All owners must have a name and stake %."); return;
    }
    if (hasDuplicates) {
      setError("Duplicate owners are not allowed. Each owner can only appear once."); return;
    }
    if (Math.abs(totalPct - 100) > 0.01) {
      setError(`Owner stakes must total 100%. Currently: ${totalPct}%`); return;
    }
    if (floors.length === 0) {
      setError("At least one floor is required."); return;
    }
    const resolvedBank = bank === "other" ? customBank.trim() : bank;

    const newProp = {
      id:               `p_${crypto.randomUUID()}`,
      name:             name.trim(),
      companyCode:      companyCode.trim(),
      area:             area.trim(),
      govNumber:        govNumber.trim(),
      deedNumber:       deedNumber.trim() || null,
      mapsUrl:          mapsUrl.trim()    || null,
      type,
      propertyStatus,
      floors:           [...floors],
      bank:             resolvedBank,
      units:            0,
      occupied:         0,
      owners:           owners.map((o) => ({ name: o.name.trim(), pct: parseFloat(o.pct) })),
      value:            parseFloat(value)             || 0,
      purchaseValue:    parseFloat(purchaseValue)     || 0,
      capitalInvestment: parseFloat(capitalInvestment) || 0,
      totalInvestment,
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
      vatTrnOwnerId:    vatTrnOwnerId || null,
      maintenanceReservePct:     DEFAULT_RESERVE_PCT,
      maintenanceReserveBalance: 0,
      bankAccountHolder:  { roleId: "manager",    name: "Omar Al-Nasser"  },
      bankRepresentative: { roleId: "accountant", name: "Ahmed Al-Sayed" },
    };

    setProperties((ps) => [...ps, newProp]);
    onClose();
  };

  return (
    <Drawer
      title="New Property"
      onClose={onClose}
      footer={<>
        <button className="btn btn-p" onClick={handleCreate}>Create Property</button>
        <button className="btn" onClick={onClose}>Cancel</button>
      </>}
    >
          {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}

          <div className="sect-hd">Property Details</div>

          <div className="form-row">
            <div className="form-lb">Property Name *</div>
            <input className="form-in" placeholder="e.g. Al Noor Heights" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Company Code</div>
            <input className="form-in" placeholder="e.g. AW-004" value={companyCode} onChange={(e) => setCompanyCode(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Area / Location *</div>
            <input className="form-in" placeholder="e.g. Al Nahda, Sharjah" value={area} onChange={(e) => setArea(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Gov. Number *</div>
            <input className="form-in" placeholder="e.g. SHJ-GOV-2001" value={govNumber} onChange={(e) => setGovNumber(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Deed Number</div>
            <input className="form-in" placeholder="Leave blank if not yet issued" value={deedNumber} onChange={(e) => setDeedNumber(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Google Maps URL</div>
            <input className="form-in" placeholder="https://maps.google.com/..." value={mapsUrl} onChange={(e) => setMapsUrl(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Type</div>
            <select className="form-in" value={type} onChange={(e) => setType(e.target.value)}>
              {PROP_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-row">
            <div className="form-lb">Property Status</div>
            <select className="form-in" value={propertyStatus} onChange={(e) => setPropertyStatus(e.target.value)}>
              {PROP_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="form-row">
            <div className="form-lb">Bank Account</div>
            <select className="form-in" value={bank} onChange={(e) => setBank(e.target.value)}>
              {BANKS.map((b) => <option key={b}>{b}</option>)}
              <option value="other">Other (enter manually)</option>
            </select>
          </div>
          {bank === "other" && (
            <div className="form-row">
              <div className="form-lb">Bank Account No.</div>
              <input className="form-in" placeholder="e.g. HSBC ****1234" value={customBank} onChange={(e) => setCustomBank(e.target.value)} />
            </div>
          )}

          {/* Floors Section */}
          <div className="sect-hd" style={{ marginTop: 16 }}>Floors *</div>
          <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8 }}>
            Add floors to this property. Units can only be created on configured floors.
          </div>
          
          {/* Floor tags */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            {floors.map((floor) => (
              <span 
                key={floor}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 10px",
                  background: "var(--acb)",
                  color: "var(--ac)",
                  borderRadius: 20,
                  fontSize: 12,
                  fontWeight: 600
                }}
              >
                {floor}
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
              </span>
            ))}
            {floors.length === 0 && (
              <span style={{ fontSize: 12, color: "var(--tx3)", fontStyle: "italic" }}>
                No floors added yet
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
            <input className="form-in" type="number" placeholder="e.g. 12000000" value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Purchase Value (AED)</div>
            <input className="form-in" type="number" placeholder="e.g. 9000000" value={purchaseValue} onChange={(e) => setPurchaseValue(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Capital Investment (AED)</div>
            <input className="form-in" type="number" placeholder="e.g. 1500000" value={capitalInvestment} onChange={(e) => setCapitalInvestment(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-lb">Total Investment (AED)</div>
            <div className="form-in" style={{ background: "var(--sf2)", color: "var(--tx2)", cursor: "default" }}>
              {totalInvestment > 0 ? fmt(totalInvestment) : "—"}
            </div>
          </div>

          <div className="form-row">
            <div className="form-lb">VAT Filing TRN</div>
            <select className="form-in" value={vatTrnOwnerId} onChange={(e) => setVatTrnOwnerId(e.target.value)}>
              <option value="">— None —</option>
              {(registeredOwners || []).filter((o) => o.trn).map((o) => (
                <option key={o.id} value={o.id}>{o.name} · {o.trn}</option>
              ))}
            </select>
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

          <div className="sect-hd" style={{ marginTop: 16 }}>Ownership</div>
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
                <option value="">Select owner…</option>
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
                <button className="btn" style={{ fontSize: 12, padding: "4px 8px" }} onClick={() => removeOwner(i)}>✕</button>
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
              color: hasDuplicates ? "#DC2626" : (Math.abs(totalPct - 100) < 0.01 ? "#15803D" : "#DC2626"), 
              fontWeight: 700 
            }}>
              Total: {totalPct}%{hasDuplicates && " (Duplicates found)"}
            </span>
          </div>
    </Drawer>
  );
}
