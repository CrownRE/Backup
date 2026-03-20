import { useState, useMemo } from "react";
import { useApp }           from "../../context/AppContext";
import { Drawer }           from "../layout/Drawer";
import { VatBlock }         from "./VatBlock";
import { Badge }            from "../ui/Badge";
import { fmt, fmtDate }     from "../../utils/format";
import { buildChequeHierarchy } from "../../utils/cheques";

const CHEQUE_COUNT_OPTS = [1, 2, 4, 6, 12];

/**
 * EditContractDrawer — admin-only 3-step wizard to edit an existing contract.
 *
 * Step 1 — Tenant Info  (phone, email, type, nationality, contact)
 * Step 2 — Contract Terms (dates, rent, cheque count, deposit, VAT, rent freeze)
 * Step 3 — Attestation  (Municipality contract #, date, read-only cheque schedule)
 *
 * NOT editable: tenant name, unit, property — changing those requires
 *               termination + new lease.
 */
export function EditContractDrawer({ contract, tenant, onClose }) {
  const { cheques, updateContract, updateTenant, setUnits } = useApp();

  const [step, setStep] = useState(1);
  const [error, setError] = useState("");

  // ── Step 1 — Tenant fields ────────────────────────────────────────────────
  const [tenantType,     setTenantType]     = useState(tenant.type          || "Residential");
  const [phone,          setPhone]          = useState(tenant.phone          || "");
  const [phone2,         setPhone2]         = useState(tenant.phone2         || "");
  const [email,          setEmail]          = useState(tenant.email          || "");
  const [nationality,    setNationality]    = useState(tenant.nationality    || "");
  const [companyContact, setCompanyContact] = useState(tenant.companyContact || "");

  // ── Step 2 — Contract fields ──────────────────────────────────────────────
  const [leaseStart,      setLeaseStart]      = useState(contract.leaseStart      || "");
  const [leaseEnd,        setLeaseEnd]        = useState(contract.leaseEnd        || "");
  const [rent,            setRent]            = useState(String(contract.rent     || ""));
  const [chequeCount,     setChequeCount]     = useState(String(contract.chequeCount || 1));
  const [securityDeposit, setSecurityDeposit] = useState(String(contract.securityDeposit || ""));
  const [gracePeriodDays, setGracePeriodDays] = useState(String(contract.gracePeriodDays || ""));
  const [rentFreezeTo,    setRentFreezeTo]    = useState(contract.rentFreezeTo    || "");
  const [vatEnabled,      setVatEnabled]      = useState(!!contract.vatEnabled);
  const [vatRate,         setVatRate]         = useState(String(contract.vatRate  || 5));
  const [vatMode,         setVatMode]         = useState(contract.vatMode         || "included");

  // ── Step 3 — Attestation fields ───────────────────────────────────────────
  const [contractNo, setContractNo] = useState(contract.contractNo || "");
  const [attestedAt, setAttestedAt] = useState(contract.attestedAt || "");

  // ── Derived ────────────────────────────────────────────────────────────────
  const rentNum = parseInt(rent) || 0;
  const rateNum = parseFloat(vatRate) || 5;
  const vatAmt  = vatEnabled ? Math.round(rentNum * rateNum / 100) : 0;

  const hasExistingCheques = useMemo(
    () => cheques.some((c) => c.contractId === contract.id && !c.isDepositCheque && !c.isVatCheque),
    [cheques, contract.id]
  );

  const scheduleChanged = hasExistingCheques && (
    leaseStart    !== contract.leaseStart ||
    leaseEnd      !== contract.leaseEnd   ||
    chequeCount   !== String(contract.chequeCount || 1) ||
    vatEnabled    !== !!contract.vatEnabled ||
    vatMode       !== (contract.vatMode || "included")
  );

  // Cheques for Step 3 schedule view
  const contractCheques = useMemo(
    () => cheques
      .filter((c) => c.contractId === contract.id)
      .sort((a, b) => (a.due > b.due ? 1 : -1)),
    [cheques, contract.id]
  );
  const { rootItems, subsByParent } = buildChequeHierarchy(contractCheques);

  // ── Validation ─────────────────────────────────────────────────────────────
  const validateStep2 = () => {
    if (!leaseStart)                                         return "Lease start date is required.";
    if (!leaseEnd)                                           return "Lease end date is required.";
    if (leaseEnd <= leaseStart)                              return "Lease end must be after lease start.";
    if (rentNum <= 0)                                        return "Annual rent must be greater than 0.";
    if (!CHEQUE_COUNT_OPTS.includes(parseInt(chequeCount)))  return "Cheque count must be 1, 2, 4, 6, or 12.";
    if (vatEnabled && rateNum <= 0)                          return "VAT rate must be greater than 0.";
    return null;
  };

  // ── Save ───────────────────────────────────────────────────────────────────
  const handleSave = () => {
    setError("");
    const step2Err = validateStep2();
    if (step2Err) { setStep(2); setError(step2Err); return; }

    // Build change log
    const changes = [];
    if (leaseStart     !== contract.leaseStart)                       changes.push(`start ${fmtDate(contract.leaseStart)} → ${fmtDate(leaseStart)}`);
    if (leaseEnd       !== contract.leaseEnd)                         changes.push(`end ${fmtDate(contract.leaseEnd)} → ${fmtDate(leaseEnd)}`);
    if (rentNum        !== contract.rent)                             changes.push(`rent ${fmt(contract.rent)} → ${fmt(rentNum)}/yr`);
    if (parseInt(chequeCount) !== (contract.chequeCount || 1))        changes.push(`cheques ${contract.chequeCount || 1} → ${chequeCount}`);
    if ((parseInt(securityDeposit)||0) !== (contract.securityDeposit||0)) changes.push(`deposit ${fmt(contract.securityDeposit||0)} → ${fmt(parseInt(securityDeposit)||0)}`);
    if (vatEnabled     !== !!contract.vatEnabled)                     changes.push(vatEnabled ? "VAT enabled" : "VAT removed");
    if (rentFreezeTo   !== (contract.rentFreezeTo || ""))             changes.push(`rent freeze → ${rentFreezeTo || "none"}`);
    if (contractNo     !== (contract.contractNo || ""))               changes.push(`contract # → ${contractNo}`);
    if (attestedAt     !== (contract.attestedAt || ""))               changes.push(`registration date → ${attestedAt}`);
    if (tenantType     !== tenant.type)                               changes.push(`intent → ${tenantType}`);

    const today     = new Date();
    const dateLabel = today.toLocaleDateString("en-AE", { day: "numeric", month: "short", year: "numeric" });
    const histEntry = `Contract edited by Admin — ${dateLabel}${changes.length ? ": " + changes.join(", ") : ""}`;

    updateTenant({ ...tenant, type: tenantType, phone, phone2, email, nationality, companyContact });

    updateContract({
      ...contract,
      leaseStart,
      leaseEnd,
      rent:            rentNum,
      chequeCount:     parseInt(chequeCount),
      securityDeposit: parseInt(securityDeposit) || 0,
      gracePeriodDays: parseInt(gracePeriodDays) || 0,
      rentFreezeTo,
      vatEnabled,
      vatRate:         vatEnabled ? rateNum : 0,
      vatMode:         vatEnabled ? vatMode : "included",
      intent:          tenantType,
      contractNo,
      attestedAt,
      history:         [...(contract.history || []), histEntry],
    });

    if (rentNum !== contract.rent) {
      setUnits((us) => us.map((u) =>
        u.id === contract.unitId ? { ...u, actualRent: rentNum } : u
      ));
    }

    onClose();
  };

  // ── Step navigation ────────────────────────────────────────────────────────
  const goTo = (n) => { setError(""); setStep(n); };

  const goNext = () => {
    setError("");
    if (step === 2) {
      const err = validateStep2();
      if (err) { setError(err); return; }
    }
    setStep(s => s + 1);
  };

  // ── Header step tabs ───────────────────────────────────────────────────────
  const headerExtra = (
    <div style={{ display: "flex", gap: 4, padding: "6px 16px", borderBottom: "1px solid var(--bd)" }}>
      {["Tenant", "Contract", "Attestation"].map((label, i) => (
        <button
          key={i}
          className={`btn ${step === i + 1 ? "btn-p" : ""}`}
          style={{ fontSize: 11, padding: "3px 10px" }}
          onClick={() => goTo(i + 1)}
        >
          {label}
        </button>
      ))}
    </div>
  );

  // ── Footer ─────────────────────────────────────────────────────────────────
  const footer = (
    <>
      {step > 1 && <button className="btn" onClick={() => goTo(step - 1)}>← Back</button>}
      {step < 3
        ? <button className="btn btn-p" onClick={goNext}>Next →</button>
        : <button className="btn btn-p" onClick={handleSave}>Save All Changes</button>
      }
      <button className="btn" onClick={onClose}>Cancel</button>
    </>
  );

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Drawer
      title={`Edit Contract — ${tenant.name}`}
      onClose={onClose}
      footer={footer}
      headerExtra={headerExtra}
      style={{ width: 480, maxWidth: "95vw" }}
    >
      {/* ─── Step 1: Tenant Info ─────────────────────────────────────────── */}
      {step === 1 && (
        <>
          {/* Read-only identity */}
          <div className="sect-hd">Contract Identity</div>
          <div className="info-row"><span className="info-lb">Tenant</span><span className="info-vl">{contract.tenant}</span></div>
          <div className="info-row"><span className="info-lb">Unit</span><span className="info-vl">{contract.unit} · {contract.prop}</span></div>
          <div className="info-row"><span className="info-lb">Status</span><span className="info-vl"><Badge s={contract.status} /></span></div>

          {/* Editable tenant fields */}
          <div className="sect-hd" style={{ marginTop: 16 }}>Tenant Info</div>

          <div className="form-row">
            <div className="form-lb">Intent</div>
            <select className="form-in" value={tenantType} onChange={(e) => setTenantType(e.target.value)}>
              {["Residential", "Commercial", "Industrial"].map((v) => <option key={v}>{v}</option>)}
            </select>
          </div>

          <div className="form-row">
            <div className="form-lb">Phone</div>
            <input className="form-in" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+9715XXXXXXXX" />
          </div>

          <div className="form-row">
            <div className="form-lb">Phone 2</div>
            <input className="form-in" type="tel" value={phone2} onChange={(e) => setPhone2(e.target.value)} placeholder="Optional" />
          </div>

          <div className="form-row">
            <div className="form-lb">Email</div>
            <input className="form-in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Optional" />
          </div>

          <div className="form-row">
            <div className="form-lb">Nationality</div>
            <input className="form-in" type="text" value={nationality} onChange={(e) => setNationality(e.target.value)} placeholder="Optional" />
          </div>

          {tenantType === "Commercial" && (
            <div className="form-row">
              <div className="form-lb">Second Contact Person</div>
              <input className="form-in" type="text" value={companyContact} onChange={(e) => setCompanyContact(e.target.value)} placeholder="Optional" />
            </div>
          )}
        </>
      )}

      {/* ─── Step 2: Contract Terms ──────────────────────────────────────── */}
      {step === 2 && (
        <>
          <div className="sect-hd">Lease Terms</div>

          <div className="form-row">
            <div className="form-lb">Lease Start</div>
            <input className="form-in" type="date" value={leaseStart} onChange={(e) => setLeaseStart(e.target.value)} />
          </div>

          <div className="form-row">
            <div className="form-lb">Lease End</div>
            <input className="form-in" type="date" value={leaseEnd} onChange={(e) => setLeaseEnd(e.target.value)} />
          </div>

          <div className="form-row">
            <div className="form-lb">Rent Freeze To</div>
            <input className="form-in" type="date" value={rentFreezeTo} onChange={(e) => setRentFreezeTo(e.target.value)} />
          </div>

          <div className="sect-hd" style={{ marginTop: 16 }}>Financials</div>

          <div className="form-row">
            <div className="form-lb">Annual Rent (AED)</div>
            <input className="form-in" type="number" min="0" value={rent} onChange={(e) => setRent(e.target.value)} />
          </div>

          <div className="form-row">
            <div className="form-lb">Cheque Count</div>
            <select className="form-in" value={chequeCount} onChange={(e) => setChequeCount(e.target.value)}>
              {CHEQUE_COUNT_OPTS.map((n) => <option key={n} value={n}>{n} cheque{n !== 1 ? "s" : ""}</option>)}
            </select>
          </div>

          <div className="form-row">
            <div className="form-lb">Security Deposit (AED)</div>
            <input className="form-in" type="number" min="0" placeholder="0" value={securityDeposit} onChange={(e) => setSecurityDeposit(e.target.value)} />
          </div>

          <div className="form-row">
            <div className="form-lb">Grace Period (days)</div>
            <input className="form-in" type="number" min="0" placeholder="0" value={gracePeriodDays} onChange={(e) => setGracePeriodDays(e.target.value)} />
          </div>

          <div className="sect-hd" style={{ marginTop: 16 }}>VAT</div>
          {vatEnabled && (
            <div className="form-row" style={{ marginBottom: 6 }}>
              <div className="form-lb">VAT Rate (%)</div>
              <input className="form-in" type="number" min="0" step="0.5" value={vatRate} onChange={(e) => setVatRate(e.target.value)} />
            </div>
          )}
          <VatBlock
            vatEnabled={vatEnabled}
            setVatEnabled={setVatEnabled}
            totalRent={rentNum}
            vatAmt={vatAmt}
            vatMode={vatMode}
            setVatMode={setVatMode}
          />

          {scheduleChanged && (
            <div className="al" style={{ marginTop: 14, fontSize: 12, background: "rgba(217,119,6,0.08)", borderColor: "#D97706", color: "#92400E" }}>
              <strong>Note:</strong> Existing cheque records are not automatically updated. Review the cheque schedule manually after saving.
            </div>
          )}
        </>
      )}

      {/* ─── Step 3: Attestation ─────────────────────────────────────────── */}
      {step === 3 && (
        <>
          <div className="sect-hd">Municipality Registration</div>

          <div className="form-row">
            <div className="form-lb">Contract No.</div>
            <input
              className="form-in"
              type="text"
              value={contractNo}
              onChange={(e) => setContractNo(e.target.value)}
              placeholder="e.g. MUN-2025-XXXXXX"
            />
          </div>

          <div className="form-row">
            <div className="form-lb">Registration Date</div>
            <input className="form-in" type="date" value={attestedAt} onChange={(e) => setAttestedAt(e.target.value)} />
          </div>

          {/* Read-only cheque schedule */}
          <div className="sect-hd" style={{ marginTop: 16 }}>
            Payment Schedule ({contractCheques.length} cheque{contractCheques.length !== 1 ? "s" : ""})
          </div>
          {contractCheques.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--tx3)", padding: "8px 0" }}>No cheques on record for this contract.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 4 }}>
              {rootItems.map((ch) => {
                const subs = subsByParent[ch.id] || [];
                const typeLabel = ch.isVatCheque ? "VAT" : ch.isDepositCheque ? "Deposit" : ch.label || "Installment";
                return (
                  <div key={ch.id}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, padding: "3px 0", borderBottom: "1px solid var(--bd)" }}>
                      <span style={{ flex: 1, color: "var(--tx2)" }}>{typeLabel}</span>
                      <span style={{ color: "var(--tx3)" }}>{ch.due}</span>
                      <span style={{ minWidth: 90, textAlign: "right" }}>{fmt(ch.totalWithVat || ch.amount)}</span>
                      <span><Badge s={ch.status} /></span>
                    </div>
                    {subs.map((sub) => (
                      <div key={sub.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 11, padding: "2px 0 2px 16px", color: "var(--tx3)" }}>
                        <span style={{ flex: 1 }}>↳ {sub.label || "Sub-payment"}</span>
                        <span>{sub.due}</span>
                        <span style={{ minWidth: 90, textAlign: "right" }}>{fmt(sub.totalWithVat || sub.amount)}</span>
                        <span><Badge s={sub.status} /></span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {error && <div className="al al-r" style={{ marginTop: 12 }}>{error}</div>}
    </Drawer>
  );
}
