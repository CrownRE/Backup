import { useState } from "react";
import { useApp }   from "../../context/AppContext";
import { fmt }      from "../../utils/format";
import { DEFAULT_RESERVE_PCT } from "../../utils/businessRules";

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
  const [vatTrnOwnerId,     setVatTrnOwnerId]     = useState("");
  const [owners,            setOwners]            = useState([emptyOwner()]);
  const [error,             setError]             = useState("");

  const totalInvestment =
    (parseFloat(purchaseValue) || 0) + (parseFloat(capitalInvestment) || 0);

  const addOwner    = () => setOwners((o) => [...o, emptyOwner()]);
  const removeOwner = (i) => setOwners((o) => o.filter((_, idx) => idx !== i));
  const setOwnerField = (i, field, val) =>
    setOwners((o) => o.map((owner, idx) => idx === i ? { ...owner, [field]: val } : owner));

  const totalPct = owners.reduce((s, o) => s + (parseFloat(o.pct) || 0), 0);

  const handleCreate = () => {
    if (!name.trim())      { setError("Property name is required."); return; }
    if (!area.trim())      { setError("Area/location is required."); return; }
    if (!govNumber.trim()) { setError("Gov. Number is required."); return; }
    if (owners.some((o) => !o.name.trim() || !o.pct)) {
      setError("All owners must have a name and stake %."); return;
    }
    if (Math.abs(totalPct - 100) > 0.01) {
      setError(`Owner stakes must total 100%. Currently: ${totalPct}%`); return;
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
      bank:             resolvedBank,
      units:            0,
      occupied:         0,
      owners:           owners.map((o) => ({ name: o.name.trim(), pct: parseFloat(o.pct) })),
      value:            parseFloat(value)             || 0,
      purchaseValue:    parseFloat(purchaseValue)     || 0,
      capitalInvestment: parseFloat(capitalInvestment) || 0,
      totalInvestment,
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
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer">
        <div className="drw-hd">
          <div className="drw-t">New Property</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="drw-bd">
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

          <div className="sect-hd" style={{ marginTop: 16 }}>Ownership</div>
          {owners.map((o, i) => (
            <div key={i} style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
              <select
                className="form-in"
                value={o.name}
                onChange={(e) => setOwnerField(i, "name", e.target.value)}
                style={{ flex: 2 }}
              >
                <option value="">Select owner…</option>
                {(registeredOwners || []).map((ro) => (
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
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
            <button className="btn" style={{ fontSize: 11 }} onClick={addOwner}>+ Add Owner</button>
            <span style={{ fontSize: 11, color: Math.abs(totalPct - 100) < 0.01 ? "#15803D" : "#DC2626", fontWeight: 700 }}>
              Total: {totalPct}%
            </span>
          </div>
        </div>

        <div className="drw-ft">
          <button className="btn btn-p" onClick={handleCreate}>Create Property</button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </>
  );
}
