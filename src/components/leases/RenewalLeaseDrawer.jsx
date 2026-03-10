import { useState, useMemo, useEffect, useRef } from "react";
import { useApp }                               from "../../context/AppContext";
import { fmt, fmtDate }                         from "../../utils/format";
import { TODAY, addDays, addYears, addMonths, nextChequeNo } from "../../utils/dates";
import { useEscapeKey } from "../../utils/hooks";

const CHEQUE_COUNTS = [1, 2, 4, 6, 12];

function Row({ label, children, hint }) {
  return (
    <div className="form-row">
      <div className="form-lb">{label}</div>
      {children}
      {hint && <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 3 }}>{hint}</div>}
    </div>
  );
}

export function RenewalLeaseDrawer({ tenant, contract, onClose }) {
  const { cheques, units, properties, addContract, updateContract, updateTenant, setCheques, addExpense } = useApp();
  useEscapeKey(onClose);

  const [step,  setStep]  = useState(1);
  const [error, setError] = useState("");

  // ── Step 2: New contract terms (pre-filled from old contract) ─────────────────
  const newStart0          = addDays(contract.leaseEnd, 1);
  const [leaseStart,      setLeaseStart]      = useState(newStart0);
  const [leaseEnd,        setLeaseEnd]        = useState(addYears(newStart0, 1));
  const [leaseEndEdited,  setLeaseEndEdited]  = useState(false);
  const [rent,            setRent]            = useState(String(contract.rent));
  const [chequeCount,     setChequeCount]     = useState(contract.chequeCount || 4);
  const [graceDays,       setGraceDays]       = useState(contract.gracePeriodDays ?? 5);
  const [securityDeposit, setSecurityDeposit] = useState(String(contract.securityDeposit ?? 5000));
  const [vatEnabled,      setVatEnabled]      = useState((contract.vatRate ?? 0) > 0);
  const [vatMode,         setVatMode]         = useState(contract.vatMode || "included");
  const [rentFreezeTo,    setRentFreezeTo]    = useState(contract.rentFreezeTo || "");
  const [customAmounts,   setCustomAmounts]   = useState([]);
  const [amountsEdited,   setAmountsEdited]   = useState(false);

  // Sub-units inherited from old contract
  const [subUnits, setSubUnits] = useState(contract.subUnits || []);

  // ── Step 3: Attestation ──────────────────────────────────────────────────────
  const [contractNo,      setContractNo]      = useState("");
  const [chequeNos,       setChequeNos]       = useState([]);
  const [vatChequeNo,     setVatChequeNo]     = useState("");
  const [depositChequeNo, setDepositChequeNo] = useState("");
  const [attestFee,       setAttestFee]       = useState("");
  const [attestDesc,      setAttestDesc]      = useState("Ejari attestation fee");

  const createdContractRef    = useRef(null);
  const createdChequeIdsRef   = useRef([]);
  const createdVatChequeIdRef = useRef(null);

  // ── Derived ──────────────────────────────────────────────────────────────────
  const selectedUnit = units.find((u) => u.id === contract.unitId);
  const selectedProp = properties.find((p) => p.id === contract.propId);

  const totalRent       = (parseInt(rent) || 0) + subUnits.reduce((s, u) => s + (parseInt(u.fee) || 0), 0);
  const vatAmt          = vatEnabled ? Math.round(totalRent * 0.05) : 0;
  const monthsPerCheque = 12 / chequeCount;

  useEffect(() => {
    if (!leaseEndEdited && leaseStart) setLeaseEnd(addYears(leaseStart, 1));
  }, [leaseStart, leaseEndEdited]);

  useEffect(() => {
    if (totalRent > 0 && chequeCount > 0 && !amountsEdited) {
      const base  = Math.floor(totalRent / chequeCount);
      const extra = totalRent - base * chequeCount;
      setCustomAmounts(Array.from({ length: chequeCount }, (_, i) => (i === 0 ? base + extra : base)));
    }
  }, [chequeCount, totalRent, amountsEdited]);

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

  const validateStep2 = () => {
    if (!leaseStart)                  { setError("Lease start is required."); return false; }
    if (!leaseEnd)                    { setError("Lease end is required."); return false; }
    if (leaseEnd <= leaseStart)       { setError("Lease end must be after start."); return false; }
    if (!rent || parseInt(rent) <= 0) { setError("Annual rent is required."); return false; }
    if (!scheduleValid)               { setError(`Cheque total (AED ${fmt(scheduleTotal)}) must equal total rent (AED ${fmt(totalRent)}).`); return false; }
    return true;
  };

  // ── Create renewal → end of step 2 ───────────────────────────────────────────
  const handleCreate = () => {
    setError("");
    if (!validateStep2()) return;

    const dateLabel  = new Date(TODAY + "T00:00:00").toLocaleDateString("en-AE", {
      day: "numeric", month: "short", year: "numeric",
    });
    const contractId = `ct_${crypto.randomUUID()}`;

    const freqLabel = chequeCount === 12 ? "monthly" : chequeCount === 4 ? "quarterly"
                    : chequeCount === 2  ? "biannual" : "annual";

    const newContract = {
      id:               contractId,
      tenantId:         tenant.id,
      tenant:           tenant.name,
      unit:             contract.unit,
      unitId:           contract.unitId,
      prop:             contract.prop,
      propId:           contract.propId,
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
      history:          [`Renewal created — ${dateLabel}`],
    };

    addContract(newContract);
    createdContractRef.current = newContract;

    // Archive old contract
    updateContract({ ...contract, status: "Expired",
      history: [...(contract.history || []), `Contract expired — renewed ${dateLabel}`] });

    // Update tenant's activeContractId
    updateTenant({ ...tenant, activeContractId: contractId });

    // Build rent cheques
    let chNo = nextChequeNo(cheques);
    const rentCheques = schedule.map((s) => {
      const vatPerCheque = vatEnabled && vatMode === "included" ? Math.round(s.amount * 0.05) : 0;
      return {
        id:           `c_${crypto.randomUUID()}`,
        contractId,
        tenant:       tenant.name,
        unit:         contract.unit,
        prop:         contract.prop,
        amount:       s.amount,
        vatAmount:    vatPerCheque,
        totalWithVat: s.amount + vatPerCheque,
        due:          s.due,
        bank:         selectedProp?.bank || "",
        no:           `CH-${chNo++}`,
        status:       "Upcoming",
        bounceCount:  0,
        penalty:      0,
        penaltyWaived: false,
        history:      [`Renewal created — due ${s.due}`],
      };
    });
    createdChequeIdsRef.current = rentCheques.map((c) => c.id);
    setChequeNos(rentCheques.map(() => ""));

    const allNewCheques = [...rentCheques];
    createdVatChequeIdRef.current = null;
    if (vatEnabled && vatMode === "separate" && vatAmt > 0) {
      const vatId = `c_vat_${crypto.randomUUID()}`;
      createdVatChequeIdRef.current = vatId;
      allNewCheques.push({
        id:           vatId,
        contractId,
        tenant:       tenant.name,
        unit:         contract.unit,
        prop:         contract.prop,
        amount:       vatAmt,
        vatAmount:    vatAmt,
        totalWithVat: vatAmt,
        due:          leaseStart,
        bank:         selectedProp?.bank || "",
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
    setStep(3);
  };

  // ── Attest renewal → end of step 3 ───────────────────────────────────────────
  const handleAttest = () => {
    setError("");
    if (!contractNo.trim())               { setError("Contract number is required."); return; }
    if (parseInt(securityDeposit) > 0 && !depositChequeNo.trim()) {
      setError("Security deposit cheque number is required."); return;
    }
    if (chequeNos.some((n) => !n.trim())) { setError("All rent cheque numbers must be filled."); return; }
    if (vatEnabled && vatMode === "separate" && vatAmt > 0 && !vatChequeNo.trim()) {
      setError("VAT cheque number is required."); return;
    }

    const today     = new Date();
    const dateLabel = today.toLocaleDateString("en-AE", { day: "numeric", month: "short", year: "numeric" });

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
        tenant:       tenant.name,
        unit:         contract.unit,
        prop:         contract.prop,
        amount:       parseInt(securityDeposit),
        vatAmount:    0,
        totalWithVat: parseInt(securityDeposit),
        due:          leaseStart,
        bank:         selectedProp?.bank || "",
        no:           depositChequeNo.trim(),
        status:       "Collected",
        bounceCount:  0,
        penalty:      0,
        penaltyWaived: false,
        isDeposit:    true,
        history:      [`Security deposit collected — ${dateLabel}`],
      }]);
    }

    // Activate new contract
    updateContract({
      ...createdContractRef.current,
      status:     "Active",
      contractNo: contractNo.trim(),
      attestedAt: today.toISOString().split("T")[0],
      history:    [...(createdContractRef.current?.history || []), `Attested (Ejari #${contractNo.trim()}) — ${dateLabel}`],
    });

    // Attestation expense
    const fee = parseInt(attestFee) || 0;
    if (fee > 0) {
      addExpense({
        id:          `exp_${crypto.randomUUID()}`,
        type:        "Attestation",
        description: attestDesc.trim() || "Ejari attestation fee",
        amount:      fee,
        propId:      contract.propId,
        prop:        contract.prop,
        tenantId:    tenant.id,
        tenant:      tenant.name,
        date:        today.toISOString().split("T")[0],
      });
    }

    onClose();
  };

  // ── Sub-unit helpers ──────────────────────────────────────────────────────────
  const allVacantInProp = units.filter((u) => u.propId === contract.propId &&
    (u.status === "Vacant" || u.id === contract.unitId || subUnits.some((s) => s.unitId === u.id)));
  const selectedSubUnitIds = new Set([contract.unitId, ...subUnits.map((s) => s.unitId)]);
  const addSubUnit    = () => setSubUnits((s) => [...s, { unitId: "", unit: "", fee: "" }]);
  const removeSubUnit = (i) => setSubUnits((s) => s.filter((_, idx) => idx !== i));
  const updateSubUnit = (i, field, val) =>
    setSubUnits((s) => s.map((u, idx) => idx !== i ? u : { ...u, [field]: val }));
  const availableForSub = (curId) =>
    allVacantInProp.filter((u) => u.id === curId || !selectedSubUnitIds.has(u.id));
  const canAddMoreSubUnits = allVacantInProp.some((u) => !selectedSubUnitIds.has(u.id));

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer">
        <div className="drw-hd">
          <div className="drw-t">Renew Lease — {tenant.name}</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>

        {/* Step tabs */}
        <div style={{ display: "flex", borderBottom: "1px solid var(--bd)" }}>
          {["Review", "New Terms", "Attestation"].map((label, idx) => (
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

          {/* ── STEP 1: Review ─────────────────────────────────────────────── */}
          {step === 1 && (
            <>
              <div className="sect-hd">Tenant</div>
              <div className="info-row"><span className="info-lb">Name</span>    <span className="info-vl">{tenant.name}</span></div>
              <div className="info-row"><span className="info-lb">Type</span>    <span className="info-vl">{tenant.type}</span></div>
              <div className="info-row"><span className="info-lb">Phone</span>   <span className="info-vl">{tenant.phone}</span></div>
              <div className="info-row"><span className="info-lb">Email</span>   <span className="info-vl">{tenant.email}</span></div>

              <div className="sect-hd" style={{ marginTop: 16 }}>Current Contract</div>
              <div className="info-row"><span className="info-lb">Unit</span>       <span className="info-vl">{contract.unit} · {contract.prop}</span></div>
              <div className="info-row"><span className="info-lb">Period</span>     <span className="info-vl">{contract.leaseStart} → {contract.leaseEnd}</span></div>
              <div className="info-row"><span className="info-lb">Annual Rent</span><span className="info-vl" style={{ fontWeight: 800 }}>{fmt(contract.rent)}</span></div>
              <div className="info-row"><span className="info-lb">Contract #</span> <span className="info-vl">{contract.contractNo || "—"}</span></div>
              <div className="info-row"><span className="info-lb">Status</span>     <span className="info-vl">{contract.status}</span></div>

              <div className="al al-i" style={{ marginTop: 16, fontSize: 12 }}>
                Proceeding will archive the current contract as <strong>Expired</strong> and create a new
                one starting <strong>{newStart0}</strong>.
              </div>
            </>
          )}

          {/* ── STEP 2: New Terms ──────────────────────────────────────────── */}
          {step === 2 && (
            <>
              <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 10 }}>
                Pre-filled from current contract — adjust as needed.
              </div>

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

              <Row label="Annual Rent (AED) *">
                <input className="form-in" type="number" value={rent}
                  onChange={(e) => { setRent(e.target.value); setAmountsEdited(false); }} />
              </Row>

              {/* RERA Rent Advisory */}
              {(() => {
                const proposedRent = parseInt(rent) || contract.rent;
                const increase     = proposedRent - contract.rent;
                const freezeActive = contract.rentFreezeTo && contract.rentFreezeTo >= leaseStart;
                if (freezeActive) return (
                  <div style={{ background: "#FFF7ED", border: "1px solid #FED7AA", borderRadius: 8, padding: "10px 14px", marginBottom: 10, fontSize: 11 }}>
                    <div style={{ fontWeight: 700, color: "#C2410C", marginBottom: 4 }}>⚠ RERA Rent Freeze Active</div>
                    <div style={{ color: "#92400E" }}>
                      The rent freeze for this unit is active until <strong>{contract.rentFreezeTo}</strong>.
                      Under RERA guidelines, rent increases may not be permitted before this date.
                      Confirm with the tenant and verify against the RERA Rent Index before proceeding.
                    </div>
                  </div>
                );
                if (increase > 0) return (
                  <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8, padding: "10px 14px", marginBottom: 10, fontSize: 11 }}>
                    <div style={{ fontWeight: 700, color: "#DC2626", marginBottom: 4 }}>
                      ▲ Rent Increase — {((increase / contract.rent) * 100).toFixed(1)}%
                    </div>
                    <div style={{ color: "#7F1D1D" }}>
                      AED {increase.toLocaleString("en-AE")} increase from current rent of AED {contract.rent.toLocaleString("en-AE")}.
                      Ensure this increase complies with the RERA Rent Index for {contract.prop}.
                      Increases above the permitted RERA cap may be subject to dispute.
                    </div>
                  </div>
                );
                return null;
              })()}

              {/* Sub-units */}
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>
                  Sub-units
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

              <Row label="Grace Period (days)">
                <input className="form-in" type="number" value={graceDays}
                  onChange={(e) => setGraceDays(parseInt(e.target.value) || 0)} style={{ maxWidth: 80 }} />
              </Row>

              <Row label="Security Deposit (AED)">
                <input className="form-in" type="number" value={securityDeposit}
                  onChange={(e) => setSecurityDeposit(e.target.value)} />
              </Row>

              <Row label="VAT (5%)">
                <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 12.5, padding: "4px 0" }}>
                  <input type="checkbox" checked={vatEnabled} onChange={(e) => setVatEnabled(e.target.checked)}
                    style={{ width: 14, height: 14, cursor: "pointer" }} />
                  Apply 5% VAT
                </label>
                {vatEnabled && totalRent > 0 && (
                  <>
                    <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 4 }}>
                      Rent: <strong>{fmt(totalRent)}</strong>
                      {" · "}VAT: <strong style={{ color: "#D97706" }}>{fmt(vatAmt)}</strong>
                    </div>
                    <div style={{ display: "flex", gap: 4, marginTop: 6 }}>
                      {[["included","Included in cheques"],["separate","Separate VAT cheque"]].map(([v, l]) => (
                        <button key={v} className={`btn ${vatMode === v ? "btn-p" : ""}`}
                          style={{ fontSize: 11 }} onClick={() => setVatMode(v)}>{l}</button>
                      ))}
                    </div>
                  </>
                )}
              </Row>

              <Row label="Rent Freeze Until">
                <input className="form-in" type="date" value={rentFreezeTo}
                  onChange={(e) => setRentFreezeTo(e.target.value)} />
              </Row>

              {/* Cheque schedule */}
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
                    {schedule.map((s, i) => (
                      <div key={s.index} style={{
                        display: "flex", justifyContent: "space-between", alignItems: "center",
                        padding: "5px 10px", borderBottom: "1px solid var(--bd)", fontSize: 12,
                      }}>
                        <span style={{ color: "var(--tx3)" }}>#{s.index} · Due {s.due}</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          {vatEnabled && vatMode === "included" && (
                            <span style={{ fontSize: 10, color: "#D97706" }}>+5% VAT incl.</span>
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

                  <div style={{
                    fontSize: 11, marginTop: 6, textAlign: "right",
                    color: scheduleValid ? "var(--tx3)" : "#DC2626",
                    fontWeight: scheduleValid ? 400 : 700,
                  }}>
                    {scheduleValid
                      ? <>Total: <strong style={{ color: "var(--tx)" }}>AED {fmt(scheduleTotal)}</strong></>
                      : <>⚠ Total AED {fmt(scheduleTotal)} ≠ Rent AED {fmt(totalRent)}</>
                    }
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── STEP 3: Attestation ─────────────────────────────────────────── */}
          {step === 3 && (
            <>
              <div className="al al-i" style={{ marginBottom: 12, fontSize: 12 }}>
                Renewal created — enter the new contract number and cheques to activate.
              </div>

              <Row label="New Contract No. *" hint="New Ejari / government contract number">
                <input className="form-in" placeholder="e.g. EJARI-2026-XXXXXX"
                  value={contractNo} onChange={(e) => setContractNo(e.target.value)} />
              </Row>

              {parseInt(securityDeposit) > 0 && (
                <Row label={`Deposit Cheque No. (AED ${fmt(parseInt(securityDeposit))})`}>
                  <input className="form-in" placeholder="Physical cheque number"
                    value={depositChequeNo} onChange={(e) => setDepositChequeNo(e.target.value)} />
                </Row>
              )}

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
                      #{s.index} · {s.due} · <strong style={{ color: "var(--tx)" }}>AED {fmt(s.amount)}</strong>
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

              {vatEnabled && vatMode === "separate" && vatAmt > 0 && (
                <Row label={`VAT Cheque No. (AED ${fmt(vatAmt)})`}>
                  <input className="form-in" placeholder="Physical cheque number"
                    value={vatChequeNo} onChange={(e) => setVatChequeNo(e.target.value)} />
                </Row>
              )}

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
              <button className="btn btn-p" onClick={() => { setError(""); setStep(2); }}>
                Next: New Terms →
              </button>
              <button className="btn" onClick={onClose}>Cancel</button>
            </>
          )}
          {step === 2 && (
            <>
              <button className="btn btn-p" onClick={handleCreate}
                disabled={!leaseStart || !leaseEnd || !rent || !scheduleValid}>
                Create Renewal →
              </button>
              <button className="btn" onClick={() => { setError(""); setStep(1); }}>← Back</button>
            </>
          )}
          {step === 3 && (
            <>
              <button className="btn btn-p" onClick={handleAttest}>
                ✓ Complete Renewal (Attest)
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
