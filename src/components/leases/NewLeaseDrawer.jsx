import { useState, useMemo, useEffect, useRef } from "react";
import { useApp }                               from "../../context/AppContext";
import { fmt, fmtDate }                         from "../../utils/format";
import { addDays, addYears, addMonths, nextChequeNo } from "../../utils/dates";
import { useEscapeKey } from "../../utils/hooks";

const CHEQUE_COUNTS = [1, 2, 4, 6, 12];

const TENANT_TYPES  = ["Commercial", "Residential", "Industrial"];
const NATIONALITIES = [
  "UAE","Saudi Arabia","Kuwait","Bahrain","Qatar","Oman","Jordan","Egypt","Lebanon","Syria",
  "Iraq","Yemen","Libya","Morocco","Tunisia","Algeria","Sudan","India","Pakistan","Bangladesh",
  "Sri Lanka","Nepal","Philippines","Indonesia","Malaysia","China","Japan","South Korea",
  "United Kingdom","United States","Canada","Australia","France","Germany","Italy","Spain",
  "Netherlands","Switzerland","Sweden","Norway","Denmark","Russia","Turkey","Iran","Afghanistan",
  "South Africa","Nigeria","Kenya","Ethiopia","Ghana","Other",
];


function Row({ label, children, hint }) {
  return (
    <div className="form-row">
      <div className="form-lb">{label}</div>
      {children}
      {hint && <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 3 }}>{hint}</div>}
    </div>
  );
}

export function NewLeaseDrawer({ onClose }) {
  const { properties, units, cheques, addTenant, addContract, updateContract, setUnits, setCheques, addExpense } = useApp();
  useEscapeKey(onClose);

  const [step,  setStep]  = useState(1);
  const [error, setError] = useState("");

  // ── Step 1: Tenant info ──────────────────────────────────────────────────────
  const [name,           setName]           = useState("");
  const [tenantType,     setTenantType]     = useState("Commercial");
  const [phone,          setPhone]          = useState("+971 ");
  const [phone2,         setPhone2]         = useState("");
  const [companyContact, setCompanyContact] = useState("");
  const [workplace,      setWorkplace]      = useState("");
  const [email,          setEmail]          = useState("");
  const [emiratesId,     setEmiratesId]     = useState("");
  const [nationality,    setNationality]    = useState("UAE");

  // ── Step 2: Contract terms ───────────────────────────────────────────────────
  const [propId,          setPropId]          = useState("");
  const [unitId,          setUnitId]          = useState("");
  const [subUnits,        setSubUnits]        = useState([]); // [{ unitId, unit, fee }]
  const [leaseStart,      setLeaseStart]      = useState("");
  const [leaseEnd,        setLeaseEnd]        = useState("");
  const [leaseEndEdited,  setLeaseEndEdited]  = useState(false);
  const [rent,            setRent]            = useState("");
  const [rentEdited,      setRentEdited]      = useState(false);
  const [chequeCount,     setChequeCount]     = useState(4);
  const [graceDays,       setGraceDays]       = useState(5);
  const [securityDeposit, setSecurityDeposit] = useState("5000");
  const [depositTouched,  setDepositTouched]  = useState(false);
  const [vatEnabled,      setVatEnabled]      = useState(true);
  const [vatMode,         setVatMode]         = useState("included"); // "included" | "separate"
  const [rentFreezeTo,    setRentFreezeTo]    = useState("");
  const [customAmounts,   setCustomAmounts]   = useState([]);
  const [amountsEdited,   setAmountsEdited]   = useState(false);

  // ── Step 3: Attestation ──────────────────────────────────────────────────────
  const [contractNo,      setContractNo]      = useState("");
  const [chequeNos,       setChequeNos]       = useState([]);
  const [vatChequeNo,     setVatChequeNo]     = useState("");
  const [depositChequeNo, setDepositChequeNo] = useState("");
  const [attestFee,       setAttestFee]       = useState("");
  const [attestDesc,      setAttestDesc]      = useState("Ejari attestation fee");

  // IDs created in step 2, used when attesting in step 3
  const createdTenantIdRef    = useRef(null);
  const createdContractRef    = useRef(null);
  const createdChequeIdsRef   = useRef([]);
  const createdVatChequeIdRef = useRef(null);

  // ── Derived ──────────────────────────────────────────────────────────────────
  const selectedProp     = properties.find((p) => p.id === propId);
  const allVacantInProp  = units.filter((u) => u.propId === propId && u.status === "Vacant");
  const primaryVacant    = allVacantInProp; // for primary selector (no exclusion needed)
  const selectedUnit     = units.find((u) => u.id === unitId);
  const selectedSubUnitIds = new Set([unitId, ...subUnits.map((s) => s.unitId)]);

  const totalRent      = (parseInt(rent) || 0) + subUnits.reduce((s, u) => s + (parseInt(u.fee) || 0), 0);
  const vatAmt         = vatEnabled ? Math.round(totalRent * 0.05) : 0;
  const monthsPerCheque = 12 / chequeCount;

  // ── Effects ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    setVatEnabled(tenantType === "Commercial" || tenantType === "Industrial");
  }, [tenantType]);

  useEffect(() => {
    if (!depositTouched) {
      setSecurityDeposit(tenantType === "Residential" ? "2000" : "5000");
    }
  }, [tenantType, depositTouched]);

  useEffect(() => {
    if (leaseStart) {
      if (!leaseEndEdited) setLeaseEnd(addYears(leaseStart, 1));
      setRentFreezeTo(addYears(leaseStart, 3));
    }
  }, [leaseStart, leaseEndEdited]);

  useEffect(() => {
    if (selectedUnit && !rentEdited && selectedUnit.expectedRent) {
      setRent(String(selectedUnit.expectedRent));
    }
  }, [selectedUnit, rentEdited]);

  useEffect(() => {
    if (totalRent > 0 && chequeCount > 0 && !amountsEdited) {
      const base  = Math.floor(totalRent / chequeCount);
      const extra = totalRent - base * chequeCount;
      setCustomAmounts(Array.from({ length: chequeCount }, (_, i) => (i === 0 ? base + extra : base)));
    }
  }, [chequeCount, totalRent, amountsEdited]);

  // ── Schedule ──────────────────────────────────────────────────────────────────
  const schedule = useMemo(() => {
    if (!leaseStart || totalRent <= 0) return [];
    return Array.from({ length: chequeCount }, (_, i) => ({
      index:  i + 1,
      due:    addMonths(leaseStart, i * monthsPerCheque),
      amount: customAmounts[i] ?? Math.round(totalRent / chequeCount),
    }));
  }, [leaseStart, totalRent, chequeCount, customAmounts, monthsPerCheque]);

  const scheduleTotal = customAmounts.reduce((s, a) => s + (parseInt(a) || 0), 0);
  const scheduleValid = totalRent > 0 && scheduleTotal === totalRent;

  // ── Validation ────────────────────────────────────────────────────────────────
  const validateStep1 = () => {
    if (!name.trim())                          { setError("Tenant name is required."); return false; }
    if (!phone.trim() || phone === "+971 ")    { setError("Phone number is required."); return false; }
    if (phone.trim().replace(/\s/g, "").length < 10) { setError("Phone number appears too short."); return false; }
    if (!email.trim() || !email.includes("@")) { setError("Valid email is required."); return false; }
    if (emiratesId && !/^784-\d{4}-\d{7}-\d$/.test(emiratesId.trim())) {
      setError("Emirates ID must be in format 784-XXXX-XXXXXXX-X.");
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (!propId)                      { setError("Please select a property."); return false; }
    if (!unitId)                      { setError("Please select a unit."); return false; }
    if (!leaseStart)                  { setError("Lease start date is required."); return false; }
    if (!leaseEnd)                    { setError("Lease end date is required."); return false; }
    if (leaseEnd <= leaseStart)       { setError("Lease end must be after start."); return false; }
    if (!rent || parseInt(rent) <= 0) { setError("Annual rent is required."); return false; }
    if (!scheduleValid)               { setError(`Cheque total (AED ${fmt(scheduleTotal)}) must equal total rent (AED ${fmt(totalRent)}).`); return false; }
    return true;
  };

  // ── Create lease → end of step 2 ─────────────────────────────────────────────
  const handleCreate = () => {
    setError("");
    if (!validateStep2()) return;

    const today     = new Date();
    const dateLabel = today.toLocaleDateString("en-AE", { day: "numeric", month: "short", year: "numeric" });

    const tenantId   = `t_${crypto.randomUUID()}`;
    const contractId = `ct_${crypto.randomUUID()}`;
    createdTenantIdRef.current = tenantId;

    const freqLabel = chequeCount === 12 ? "monthly" : chequeCount === 4 ? "quarterly"
                    : chequeCount === 2  ? "biannual" : "annual";

    addTenant({
      id:             tenantId,
      name:           name.trim(),
      type:           tenantType,
      phone,
      phone2:         phone2.trim() || null,
      companyContact: tenantType !== "Residential" ? companyContact.trim() || null : null,
      workplace:      tenantType === "Residential"  ? workplace.trim()  || null : null,
      email,
      emiratesId,
      nationality,
      activeContractId: contractId,
    });

    const newContract = {
      id:               contractId,
      tenantId,
      tenant:           name.trim(),
      unit:             selectedUnit.no,
      unitId,
      prop:             selectedProp.name,
      propId,
      subUnits,
      leaseStart,
      leaseEnd,
      status:           "Pending",
      rent:             parseInt(rent),
      totalRent,
      chequeCount,
      paymentFrequency: freqLabel,
      gracePeriodDays:  graceDays,
      securityDeposit:  parseInt(securityDeposit) || 0,
      vatRate:          vatEnabled ? 5 : 0,
      vatMode,
      rentFreezeTo:     rentFreezeTo || null,
      contractNo:       "",
      attestedAt:       null,
      depositStatus:    "Held",
      depositDeductions:    [],
      depositRefundedAmount: null,
      depositSettledAt:     null,
      history:          [`Lease created — ${dateLabel}`],
    };
    addContract(newContract);
    createdContractRef.current = newContract;

    // Build rent cheques
    let chNo = nextChequeNo(cheques);
    const rentCheques = schedule.map((s) => {
      const vatPerCheque = vatEnabled && vatMode === "included" ? Math.round(s.amount * 0.05) : 0;
      return {
        id:           `c_${crypto.randomUUID()}`,
        contractId,
        tenant:       name.trim(),
        unit:         selectedUnit.no,
        prop:         selectedProp.name,
        amount:       s.amount,
        vatAmount:    vatPerCheque,
        totalWithVat: s.amount + vatPerCheque,
        due:          s.due,
        bank:         selectedProp.bank,
        no:           `CH-${chNo++}`,
        status:       "Upcoming",
        bounceCount:  0,
        penalty:      0,
        penaltyWaived: false,
        history:      [`Lease created — due ${s.due}`],
      };
    });
    createdChequeIdsRef.current = rentCheques.map((c) => c.id);
    setChequeNos(rentCheques.map(() => ""));

    // Build VAT cheque (separate mode)
    const allNewCheques = [...rentCheques];
    createdVatChequeIdRef.current = null;
    if (vatEnabled && vatMode === "separate" && vatAmt > 0) {
      const vatId = `c_vat_${crypto.randomUUID()}`;
      createdVatChequeIdRef.current = vatId;
      allNewCheques.push({
        id:           vatId,
        contractId,
        tenant:       name.trim(),
        unit:         selectedUnit.no,
        prop:         selectedProp.name,
        amount:       vatAmt,
        vatAmount:    vatAmt,
        totalWithVat: vatAmt,
        due:          leaseStart,
        bank:         selectedProp.bank,
        no:           `CH-${chNo++}`,
        status:       "Upcoming",
        bounceCount:  0,
        penalty:      0,
        penaltyWaived: false,
        isVatCheque:  true,
        history:      [`VAT cheque — ${dateLabel}`],
      });
    }

    setCheques((cs) => [...cs, ...allNewCheques]);

    // Mark units as Pending
    const pendingIds = new Set([unitId, ...subUnits.map((s) => s.unitId)]);
    setUnits((us) => us.map((u) => {
      if (!pendingIds.has(u.id)) return u;
      const fee = u.id === unitId ? parseInt(rent) : (subUnits.find((s) => s.unitId === u.id)?.fee || 0);
      return { ...u, status: "Pending", tenantId, tenant: name.trim(),
               actualRent: parseInt(fee), expectedRent: u.expectedRent };
    }));

    setStep(3);
  };

  // ── Attest lease → end of step 3 ─────────────────────────────────────────────
  const handleAttest = () => {
    setError("");
    if (!contractNo.trim())               { setError("Tenancy contract number is required."); return; }
    if (parseInt(securityDeposit) > 0 && !depositChequeNo.trim()) {
      setError("Security deposit cheque number is required."); return;
    }
    if (chequeNos.some((n) => !n.trim())) { setError("All rent cheque numbers must be filled."); return; }
    if (vatEnabled && vatMode === "separate" && vatAmt > 0 && !vatChequeNo.trim()) {
      setError("VAT cheque number is required."); return;
    }

    const today     = new Date();
    const dateLabel = today.toLocaleDateString("en-AE", { day: "numeric", month: "short", year: "numeric" });
    const tenantId  = createdTenantIdRef.current;

    // Update rent cheques with real numbers + Collected
    setCheques((cs) => cs.map((c) => {
      const idx = createdChequeIdsRef.current.indexOf(c.id);
      if (idx === -1) return c;
      return { ...c, no: chequeNos[idx].trim(), status: "Collected",
               history: [...(c.history || []), `Collected at attestation — ${dateLabel}`] };
    }));

    // Update VAT cheque
    if (createdVatChequeIdRef.current && vatChequeNo.trim()) {
      const vatId = createdVatChequeIdRef.current;
      setCheques((cs) => cs.map((c) =>
        c.id === vatId
          ? { ...c, no: vatChequeNo.trim(), status: "Collected",
              history: [...(c.history || []), `Collected at attestation — ${dateLabel}`] }
          : c
      ));
    }

    // Create security deposit cheque
    if (parseInt(securityDeposit) > 0 && depositChequeNo.trim()) {
      setCheques((cs) => [...cs, {
        id:           `c_dep_${crypto.randomUUID()}`,
        contractId:   createdContractRef.current?.id,
        tenant:       name.trim(),
        unit:         selectedUnit.no,
        prop:         selectedProp.name,
        amount:       parseInt(securityDeposit),
        vatAmount:    0,
        totalWithVat: parseInt(securityDeposit),
        due:          leaseStart,
        bank:         selectedProp.bank,
        no:           depositChequeNo.trim(),
        status:       "Collected",
        bounceCount:  0,
        penalty:      0,
        penaltyWaived: false,
        isDeposit:    true,
        history:      [`Security deposit collected — ${dateLabel}`],
      }]);
    }

    // Activate contract
    updateContract({
      ...createdContractRef.current,
      status:     "Active",
      contractNo: contractNo.trim(),
      attestedAt: today.toISOString().split("T")[0],
      history:    [...(createdContractRef.current?.history || []), `Attested (Ejari #${contractNo.trim()}) — ${dateLabel}`],
    });

    // Units → Occupied
    const occupiedIds = new Set([unitId, ...subUnits.map((s) => s.unitId)]);
    setUnits((us) => us.map((u) => occupiedIds.has(u.id) ? { ...u, status: "Occupied" } : u));

    // Attestation expense
    const fee = parseInt(attestFee) || 0;
    if (fee > 0) {
      addExpense({
        id:          `exp_${crypto.randomUUID()}`,
        type:        "Attestation",
        description: attestDesc.trim() || "Ejari attestation fee",
        amount:      fee,
        propId,
        prop:        selectedProp.name,
        tenantId,
        tenant:      name.trim(),
        date:        today.toISOString().split("T")[0],
      });
    }

    onClose();
  };

  // ── Sub-unit helpers ──────────────────────────────────────────────────────────
  const addSubUnit    = () => setSubUnits((s) => [...s, { unitId: "", unit: "", fee: "" }]);
  const removeSubUnit = (i) => setSubUnits((s) => s.filter((_, idx) => idx !== i));
  const updateSubUnit = (i, field, val) =>
    setSubUnits((s) => s.map((u, idx) => (idx !== i ? u : { ...u, [field]: val })));

  const availableForSub = (curId) =>
    allVacantInProp.filter((u) => u.id === curId || !selectedSubUnitIds.has(u.id));

  const canAddMoreSubUnits = allVacantInProp.some((u) => !selectedSubUnitIds.has(u.id));

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer">
        <div className="drw-hd">
          <div className="drw-t">New Lease</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>

        {/* Step tabs */}
        <div style={{ display: "flex", borderBottom: "1px solid var(--bd)" }}>
          {["Tenant Info", "Contract Terms", "Attestation"].map((label, idx) => (
            <div key={label}
              style={{
                flex: 1, textAlign: "center", padding: "8px 4px", fontSize: 11, fontWeight: 700,
                color:        step === idx + 1 ? "var(--ac)" : step > idx + 1 ? "var(--tx2)" : "var(--tx3)",
                borderBottom: step === idx + 1 ? "2px solid var(--ac)" : "2px solid transparent",
                cursor:       idx + 1 < step ? "pointer" : "default",
              }}
              onClick={() => idx + 1 < step && setStep(idx + 1)}
            >
              {step > idx + 1 ? "✓ " : `${idx + 1}. `}{label}
            </div>
          ))}
        </div>

        <div className="drw-bd">
          {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}

          {/* ── STEP 1 ────────────────────────────────────────────────────── */}
          {step === 1 && (
            <>
              <Row label="Full Name / Company *">
                <input className="form-in" placeholder="e.g. ABC Trading LLC"
                  value={name} onChange={(e) => setName(e.target.value)} />
              </Row>
              <Row label="Tenant Type">
                <select className="form-in" value={tenantType} onChange={(e) => setTenantType(e.target.value)}>
                  {TENANT_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Row>
              <Row label="Phone *">
                <input className="form-in" placeholder="+971 50 123 4567"
                  value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Row>
              <Row label="Phone 2 (optional)">
                <input className="form-in" placeholder="+971 55 ..."
                  value={phone2} onChange={(e) => setPhone2(e.target.value)} />
              </Row>
              {(tenantType === "Commercial" || tenantType === "Industrial") && (
                <Row label="Contact Person">
                  <input className="form-in" placeholder="e.g. Mohammed Al-Rashidi"
                    value={companyContact} onChange={(e) => setCompanyContact(e.target.value)} />
                </Row>
              )}
              {tenantType === "Residential" && (
                <Row label="Place of Work">
                  <input className="form-in" placeholder="e.g. Dubai Municipality"
                    value={workplace} onChange={(e) => setWorkplace(e.target.value)} />
                </Row>
              )}
              <Row label="Email *">
                <input className="form-in" type="email" placeholder="accounts@company.ae"
                  value={email} onChange={(e) => setEmail(e.target.value)} />
              </Row>
              <Row label="Emirates ID">
                <input className="form-in" placeholder="784-XXXX-XXXXXXX-X"
                  value={emiratesId} onChange={(e) => setEmiratesId(e.target.value)} />
              </Row>
              <Row label="Nationality">
                <input className="form-in" list="nat-list" placeholder="Type or select…"
                  value={nationality} onChange={(e) => setNationality(e.target.value)} />
                <datalist id="nat-list">
                  {NATIONALITIES.map((n) => <option key={n} value={n} />)}
                </datalist>
              </Row>
            </>
          )}

          {/* ── STEP 2 ────────────────────────────────────────────────────── */}
          {step === 2 && (
            <>
              <Row label="Property *">
                <select className="form-in" value={propId}
                  onChange={(e) => { setPropId(e.target.value); setUnitId(""); setSubUnits([]); }}>
                  <option value="">— Select property —</option>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Row>

              {propId && (
                <Row label="Primary Unit *">
                  {primaryVacant.length === 0
                    ? <div style={{ fontSize: 11, color: "#DC2626", padding: "6px 0" }}>No vacant units.</div>
                    : (
                      <select className="form-in" value={unitId}
                        onChange={(e) => { setUnitId(e.target.value); setRentEdited(false); }}>
                        <option value="">— Select unit —</option>
                        {primaryVacant.map((u) => (
                          <option key={u.id} value={u.id}>{u.no} · {u.type} · {u.size.toLocaleString()} sqft</option>
                        ))}
                      </select>
                    )
                  }
                </Row>
              )}

              {/* Sub-units */}
              {unitId && (
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>
                    Sub-units (parking, storage, etc.)
                  </div>
                  {subUnits.map((su, i) => (
                    <div key={i} style={{ display: "flex", gap: 6, marginBottom: 6, alignItems: "center" }}>
                      <select className="form-in" style={{ flex: 2 }} value={su.unitId}
                        onChange={(e) => {
                          const u = units.find((u) => u.id === e.target.value);
                          updateSubUnit(i, "unitId", e.target.value);
                          updateSubUnit(i, "unit", u?.no || "");
                        }}>
                        <option value="">— Select unit —</option>
                        {availableForSub(su.unitId).map((u) => (
                          <option key={u.id} value={u.id}>{u.no} · {u.type}</option>
                        ))}
                      </select>
                      <input className="form-in" type="number" placeholder="Fee (AED)" style={{ flex: 1 }}
                        value={su.fee}
                        onChange={(e) => { updateSubUnit(i, "fee", e.target.value); setAmountsEdited(false); }} />
                      <button className="btn" style={{ fontSize: 11 }} onClick={() => removeSubUnit(i)}>✕</button>
                    </div>
                  ))}
                  {canAddMoreSubUnits && (
                    <button className="btn" style={{ fontSize: 11 }} onClick={addSubUnit}>＋ Add Sub-unit</button>
                  )}
                </div>
              )}

              {selectedProp && (
                <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 10 }}>
                  Bank: <strong style={{ color: "var(--tx)" }}>{selectedProp.bank}</strong>
                </div>
              )}

              {/* Dates */}
              <div style={{ display: "flex", gap: 8 }}>
                <div className="form-row" style={{ flex: 1 }}>
                  <div className="form-lb">Lease Start *</div>
                  <input className="form-in" type="date" value={leaseStart}
                    onChange={(e) => { setLeaseStart(e.target.value); setLeaseEndEdited(false); }} />
                </div>
                <div className="form-row" style={{ flex: 1 }}>
                  <div className="form-lb">Lease End *</div>
                  <input className="form-in" type="date" value={leaseEnd}
                    onChange={(e) => { setLeaseEnd(e.target.value); setLeaseEndEdited(true); }} />
                </div>
              </div>

              {/* Expected rent + Annual rent */}
              {selectedUnit?.expectedRent > 0 && (
                <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 4 }}>
                  Expected rent: <strong style={{ color: "var(--tx)" }}>AED {fmt(selectedUnit.expectedRent)}</strong>
                </div>
              )}
              <Row label="Annual Rent (AED) *">
                <input className="form-in" type="number" placeholder="e.g. 120000" value={rent}
                  onChange={(e) => { setRent(e.target.value); setRentEdited(true); setAmountsEdited(false); }} />
              </Row>
              {subUnits.some((s) => parseInt(s.fee) > 0) && (
                <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 6 }}>
                  Primary: <strong>AED {fmt(parseInt(rent) || 0)}</strong>
                  {" + Sub-units: "}<strong>AED {fmt(subUnits.reduce((s, u) => s + (parseInt(u.fee) || 0), 0))}</strong>
                  {" = Total: "}<strong style={{ color: "var(--tx)" }}>AED {fmt(totalRent)}</strong>
                </div>
              )}

              {/* Number of cheques */}
              <Row label="Number of Cheques">
                <div style={{ display: "flex", gap: 4 }}>
                  {CHEQUE_COUNTS.map((n) => (
                    <button key={n}
                      className={`btn ${chequeCount === n ? "btn-p" : ""}`}
                      style={{ fontSize: 11, padding: "4px 12px" }}
                      onClick={() => { setChequeCount(n); setAmountsEdited(false); }}>
                      {n}
                    </button>
                  ))}
                </div>
              </Row>

              {/* Grace period */}
              <Row label="Grace Period (days)">
                <input className="form-in" type="number" value={graceDays}
                  onChange={(e) => setGraceDays(parseInt(e.target.value) || 0)} style={{ maxWidth: 80 }} />
                {leaseStart && graceDays > 0 && (
                  <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 3 }}>
                    Grace until: <strong style={{ color: "var(--tx)" }}>{fmtDate(addDays(leaseStart, graceDays))}</strong>
                  </div>
                )}
              </Row>

              {/* Security deposit */}
              <Row label="Security Deposit (AED)"
                hint={!depositTouched ? `Auto-filled for ${tenantType} tenants` : undefined}>
                <input className="form-in" type="number" value={securityDeposit}
                  onChange={(e) => { setSecurityDeposit(e.target.value); setDepositTouched(true); }} />
              </Row>

              {/* VAT */}
              <Row label="VAT (5%)">
                <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 12.5, padding: "4px 0" }}>
                  <input type="checkbox" checked={vatEnabled} onChange={(e) => setVatEnabled(e.target.checked)}
                    style={{ width: 14, height: 14, cursor: "pointer" }} />
                  Apply 5% VAT
                  <span style={{ fontSize: 10, color: "var(--tx3)", marginLeft: 4 }}>(auto for Commercial / Industrial)</span>
                </label>
                {vatEnabled && totalRent > 0 && (
                  <>
                    <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 4 }}>
                      Rent: <strong>{fmt(totalRent)}</strong>
                      {" · "}VAT: <strong style={{ color: "#D97706" }}>{fmt(vatAmt)}</strong>
                      {" · "}Total: <strong style={{ color: "var(--tx)" }}>{fmt(totalRent + vatAmt)}</strong>
                    </div>
                    <div style={{ display: "flex", gap: 4, marginTop: 6 }}>
                      {[["included","Included in cheques"],["separate","Separate combined cheque"]].map(([v, l]) => (
                        <button key={v} className={`btn ${vatMode === v ? "btn-p" : ""}`}
                          style={{ fontSize: 11 }} onClick={() => setVatMode(v)}>{l}</button>
                      ))}
                    </div>
                  </>
                )}
              </Row>

              {/* Rent freeze */}
              <Row label="Rent Freeze Until" hint="Defaults to lease start + 3 years (first contract)">
                <input className="form-in" type="date" value={rentFreezeTo}
                  onChange={(e) => setRentFreezeTo(e.target.value)} />
              </Row>

              {/* Editable cheque schedule */}
              {schedule.length > 0 && totalRent > 0 && (
                <div style={{ marginTop: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em" }}>
                      Cheque Schedule — {schedule.length} cheque{schedule.length > 1 ? "s" : ""}
                    </div>
                    {amountsEdited && (
                      <button className="btn" style={{ fontSize: 10 }}
                        onClick={() => setAmountsEdited(false)}>↺ Reset</button>
                    )}
                  </div>

                  <div style={{ border: "1px solid var(--bd)", borderRadius: 8, overflow: "hidden" }}>
                    {/* Security deposit info row */}
                    {parseInt(securityDeposit) > 0 && (
                      <div style={{
                        display: "flex", justifyContent: "space-between", alignItems: "center",
                        padding: "6px 10px", borderBottom: "1px solid var(--bd)", fontSize: 11,
                        background: "rgba(16,185,129,.07)",
                      }}>
                        <span style={{ color: "#059669", fontWeight: 700 }}>🔒 Security Deposit · {leaseStart}</span>
                        <strong style={{ color: "#059669" }}>AED {fmt(parseInt(securityDeposit))}</strong>
                      </div>
                    )}

                    {/* Rent cheque rows — editable */}
                    {schedule.map((s, i) => (
                      <div key={s.index} style={{
                        display: "flex", justifyContent: "space-between", alignItems: "center",
                        padding: "5px 10px", borderBottom: "1px solid var(--bd)", fontSize: 12,
                      }}>
                        <span style={{ color: "var(--tx3)" }}>#{s.index} · Due {s.due}</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          {vatEnabled && vatMode === "included" && (
                            <span style={{ fontSize: 10, color: "#D97706" }}>
                              +{fmt(Math.round(s.amount * 0.05))} VAT = {fmt(s.amount + Math.round(s.amount * 0.05))}
                            </span>
                          )}
                          <input
                            type="number"
                            style={{
                              width: 110, padding: "3px 6px", fontSize: 12, fontWeight: 700,
                              border: "1px solid var(--bd)", borderRadius: 6,
                              background: "var(--sf2)", color: "var(--tx)",
                            }}
                            value={customAmounts[i] ?? ""}
                            onChange={(e) => {
                              const arr = [...customAmounts];
                              arr[i] = parseInt(e.target.value) || 0;
                              setCustomAmounts(arr);
                              setAmountsEdited(true);
                            }}
                          />
                        </div>
                      </div>
                    ))}

                    {/* Separate VAT cheque row */}
                    {vatEnabled && vatMode === "separate" && vatAmt > 0 && (
                      <div style={{
                        display: "flex", justifyContent: "space-between", alignItems: "center",
                        padding: "6px 10px", fontSize: 11, background: "rgba(217,119,6,.07)",
                      }}>
                        <span style={{ color: "#D97706", fontWeight: 700 }}>VAT Cheque (5% annual)</span>
                        <strong style={{ color: "#D97706" }}>AED {fmt(vatAmt)}</strong>
                      </div>
                    )}
                  </div>

                  {/* Running total + validation + grand total */}
                  <div style={{ fontSize: 11, marginTop: 6 }}>
                    {!scheduleValid && (
                      <div style={{ color: "#DC2626", fontWeight: 700, textAlign: "right" }}>
                        ⚠ Rent cheque total AED {fmt(scheduleTotal)} ≠ Annual rent AED {fmt(totalRent)} — adjust to match.
                      </div>
                    )}
                    {scheduleValid && (
                      <div style={{ textAlign: "right", color: "var(--tx3)", lineHeight: 1.8 }}>
                        {vatEnabled && vatMode === "included"
                          ? <>Rent cheques (incl. VAT): <strong style={{ color: "var(--tx)" }}>{fmt(scheduleTotal + vatAmt)}</strong>{" "}
                              <span style={{ fontSize: 10 }}>({fmt(scheduleTotal)} rent + {fmt(vatAmt)} VAT)</span></>
                          : <>Rent cheques: <strong style={{ color: "var(--tx)" }}>{fmt(scheduleTotal)}</strong></>
                        }
                        {vatEnabled && vatMode === "separate" && vatAmt > 0 && (
                          <> · VAT cheque: <strong style={{ color: "#D97706" }}>{fmt(vatAmt)}</strong></>
                        )}
                        {parseInt(securityDeposit) > 0 && (
                          <> · Deposit: <strong style={{ color: "#059669" }}>{fmt(parseInt(securityDeposit))}</strong></>
                        )}
                        {" · "}
                        <strong style={{ color: "var(--ac)", fontSize: 12 }}>
                          Grand Total: AED {fmt(scheduleTotal + vatAmt + (parseInt(securityDeposit) || 0))}
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── STEP 3: ATTESTATION ─────────────────────────────────────────── */}
          {step === 3 && (
            <>
              <div className="al al-i" style={{ marginBottom: 12, fontSize: 12 }}>
                Lease created — unit is <strong>Pending</strong>. Enter the physical cheque numbers and confirm
                attestation to mark the unit <strong>Occupied</strong>.
              </div>

              <Row label="Tenancy Contract No. *" hint="Ejari or official contract number">
                <input className="form-in" placeholder="e.g. EJARI-2025-XXXXXX"
                  value={contractNo} onChange={(e) => setContractNo(e.target.value)} />
              </Row>

              {/* Security deposit cheque */}
              {parseInt(securityDeposit) > 0 && (
                <Row label={`Deposit Cheque No. (AED ${fmt(parseInt(securityDeposit))})`}>
                  <input className="form-in" placeholder="Physical cheque number"
                    value={depositChequeNo} onChange={(e) => setDepositChequeNo(e.target.value)} />
                </Row>
              )}

              {/* Rent cheque numbers */}
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", margin: "10px 0 6px" }}>
                Rent Cheques — enter physical cheque numbers
              </div>
              <div style={{ border: "1px solid var(--bd)", borderRadius: 8, overflow: "hidden", marginBottom: 10 }}>
                {schedule.map((s, i) => (
                  <div key={i} style={{
                    display: "flex", alignItems: "center", gap: 8,
                    padding: "6px 10px", borderBottom: "1px solid var(--bd)", fontSize: 12,
                  }}>
                    <div style={{ flex: 1, color: "var(--tx3)" }}>
                      #{s.index} · {s.due} ·{" "}
                      {vatEnabled && vatMode === "included" ? (
                        <>
                          <strong style={{ color: "var(--tx)" }}>{fmt(s.amount)}</strong>
                          <span style={{ fontSize: 10, marginLeft: 4, color: "#D97706" }}>
                            + {fmt(Math.round(s.amount * 0.05))} VAT = {fmt(s.amount + Math.round(s.amount * 0.05))}
                          </span>
                        </>
                      ) : (
                        <strong style={{ color: "var(--tx)" }}>{fmt(s.amount)}</strong>
                      )}
                    </div>
                    <input className="form-in"
                      style={{ width: 160, padding: "3px 8px", fontSize: 12 }}
                      placeholder="Cheque number"
                      value={chequeNos[i] || ""}
                      onChange={(e) => {
                        const arr = [...chequeNos];
                        arr[i] = e.target.value;
                        setChequeNos(arr);
                      }}
                    />
                  </div>
                ))}
              </div>

              {/* Separate VAT cheque number */}
              {vatEnabled && vatMode === "separate" && vatAmt > 0 && (
                <Row label={`VAT Cheque No. (AED ${fmt(vatAmt)})`}>
                  <input className="form-in" placeholder="Physical cheque number"
                    value={vatChequeNo} onChange={(e) => setVatChequeNo(e.target.value)} />
                </Row>
              )}

              {/* Grand total confirmation */}
              <div style={{ fontSize: 11, color: "var(--tx3)", textAlign: "right", marginBottom: 10, lineHeight: 1.8 }}>
                {vatEnabled && vatMode === "included"
                  ? <>Rent+VAT: <strong style={{ color: "var(--tx)" }}>{fmt(scheduleTotal + vatAmt)}</strong></>
                  : <>Rent: <strong style={{ color: "var(--tx)" }}>{fmt(scheduleTotal)}</strong></>
                }
                {vatEnabled && vatMode === "separate" && vatAmt > 0 && (
                  <> · VAT: <strong style={{ color: "#D97706" }}>{fmt(vatAmt)}</strong></>
                )}
                {parseInt(securityDeposit) > 0 && (
                  <> · Deposit: <strong style={{ color: "#059669" }}>{fmt(parseInt(securityDeposit))}</strong></>
                )}
                {" · "}
                <strong style={{ color: "var(--ac)" }}>
                  Grand Total: AED {fmt(scheduleTotal + vatAmt + (parseInt(securityDeposit) || 0))}
                </strong>
              </div>

              {/* Attestation expense */}
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", margin: "12px 0 6px" }}>
                Attestation Expense
              </div>
              <Row label="Amount (AED)">
                <input className="form-in" type="number" placeholder="0"
                  value={attestFee} onChange={(e) => setAttestFee(e.target.value)} />
              </Row>
              <Row label="Description">
                <input className="form-in" value={attestDesc}
                  onChange={(e) => setAttestDesc(e.target.value)} />
              </Row>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="drw-ft">
          {step === 1 && (
            <>
              <button className="btn btn-p"
                onClick={() => { setError(""); if (validateStep1()) setStep(2); }}>
                Next: Contract Terms →
              </button>
              <button className="btn" onClick={onClose}>Cancel</button>
            </>
          )}
          {step === 2 && (
            <>
              <button className="btn btn-p" onClick={handleCreate}
                disabled={!unitId || !leaseStart || !leaseEnd || !rent || !scheduleValid}>
                Create Lease →
              </button>
              <button className="btn" onClick={() => { setError(""); setStep(1); }}>← Back</button>
            </>
          )}
          {step === 3 && (
            <>
              <button className="btn btn-p" onClick={handleAttest}>
                ✓ Complete Lease (Attest)
              </button>
              <button className="btn" style={{ fontSize: 11 }} onClick={onClose}>
                Skip — Attest Later
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
