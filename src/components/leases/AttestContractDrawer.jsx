import { useState, useMemo } from "react";
import { useApp }           from "../../context/AppContext";
import { Drawer }           from "../layout/Drawer";
import { fmt, fmtDate }     from "../../utils/format";
import { TODAY }            from "../../utils/dates";

/**
 * AttestContractDrawer — completes attestation for an existing Pending contract.
 *
 * Used when the user previously clicked "Skip — Complete Later" on Step 3 of
 * NewLeaseDrawer (or RenewalLeaseDrawer), leaving the contract in Pending status.
 *
 * Only collects what is new at attestation time:
 *   - Ejari contract number (required)
 *   - Deposit cheque number (required if deposit exists and no deposit cheque yet)
 *   - Attestation fee (optional)
 *
 * Rent cheques are shown read-only and all marked Collected on confirm.
 * Their system-assigned numbers (CH-XXXX) are preserved.
 */
export function AttestContractDrawer({ contract, tenant, onClose }) {
  const { cheques, contracts, updateContract, setCheques, setUnits, addExpense } = useApp();

  // ── Derive existing cheques for this contract ──────────────────────────
  const rentCheques = useMemo(
    () => cheques.filter((c) => c.contractId === contract.id && !c.isDeposit && !c.isVatCheque),
    [cheques, contract.id]
  );
  const depositExists = useMemo(
    () => cheques.some((c) => c.contractId === contract.id && c.isDeposit),
    [cheques, contract.id]
  );
  const needsDepositRecord = (contract.securityDeposit || 0) > 0 && !depositExists;

  // ── State ──────────────────────────────────────────────────────────────
  const [contractNo, setContractNo] = useState(contract.contractNo || "");
  const [attestFee,  setAttestFee]  = useState("");
  const [attestDesc,      setAttestDesc]      = useState("Attestation fee");
  const [error,           setError]           = useState("");

  const sanitize = (v) => v.replace(/[^a-zA-Z0-9\-_./# ]/g, "").slice(0, 60);

  // ── Submit ─────────────────────────────────────────────────────────────
  const handleAttest = () => {
    setError("");

    if (!contractNo.trim()) {
      setError("Tenancy contract number (Municipality) is required.");
      return;
    }

    const dup = contracts.find(
      (c) => c.contractNo?.trim() === contractNo.trim() && c.id !== contract.id
    );
    if (dup) {
      setError(`Contract number "${contractNo.trim()}" is already used by ${dup.tenant || dup.unit}. Municipality contract numbers must be unique.`);
      return;
    }

    const today     = new Date();
    const dateLabel = today.toLocaleDateString("en-AE", { day: "numeric", month: "short", year: "numeric" });

    // Mark all rent cheques → Collected (keep existing system numbers)
    const rentIds = new Set(rentCheques.map((c) => c.id));
    setCheques((cs) => cs.map((c) =>
      rentIds.has(c.id)
        ? { ...c, status: "Collected", history: [...(c.history || []), `Collected at attestation — ${dateLabel}`] }
        : c
    ));

    // Auto-create deposit record if missing (no physical cheque number required at attestation)
    if (needsDepositRecord) {
      setCheques((cs) => [...cs, {
        id:           `c_dep_${crypto.randomUUID()}`,
        contractId:   contract.id,
        tenant:       contract.tenant,
        unit:         contract.unit,
        prop:         contract.prop,
        amount:       contract.securityDeposit,
        vatAmount:    0,
        totalWithVat: contract.securityDeposit,
        due:          contract.leaseStart,
        bank:         "",
        no:           "",
        status:       "Collected",
        bounceCount:  0,
        penalty:      0,
        penaltyWaived: false,
        isDeposit:    true,
        history:      [`Security deposit recorded at attestation — ${dateLabel}`],
      }]);
    }

    // Activate contract
    updateContract({
      ...contract,
      status:     "Active",
      contractNo: contractNo.trim(),
      attestedAt: today.toISOString().split("T")[0],
      history:    [...(contract.history || []), `Attested (Municipality #${contractNo.trim()}) — ${dateLabel}`],
    });

    // Mark units Occupied (primary + sub-units)
    const occupiedIds = new Set([contract.unitId]);
    if (contract.subUnits && Array.isArray(contract.subUnits)) {
      contract.subUnits.forEach((su) => { if (su.unitId) occupiedIds.add(su.unitId); });
    }
    setUnits((us) => us.map((u) =>
      occupiedIds.has(u.id) ? { ...u, status: "Occupied", tenant: contract.tenant, tenantId: contract.tenantId } : u
    ));

    // Attestation expense
    const fee = parseInt(attestFee) || 0;
    if (fee > 0) {
      addExpense({
        id:          `exp_${crypto.randomUUID()}`,
        type:        "Attestation",
        description: attestDesc.trim() || "Attestation fee",
        amount:      fee,
        propId:      contract.propId,
        prop:        contract.prop,
        tenantId:    contract.tenantId,
        tenant:      contract.tenant,
        date:        today.toISOString().split("T")[0],
      });
    }

    onClose();
  };

  // ── Footer ─────────────────────────────────────────────────────────────
  const footer = (
    <>
      <button className="btn btn-p" onClick={handleAttest}>
        ✓ Complete Attestation
      </button>
      <button className="btn" onClick={onClose}>Cancel</button>
    </>
  );

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <Drawer
      title="Complete Attestation"
      onClose={onClose}
      footer={footer}
      style={{ width: 460, maxWidth: "95vw" }}
    >
      <div className="al al-i" style={{ marginBottom: 14, fontSize: 12 }}>
        Completing attestation for <strong>{contract.tenant}</strong> ·{" "}
        <strong>{contract.unit}</strong> · {contract.prop}. This will activate the
        contract, mark the unit Occupied, and collect all rent cheques.
      </div>

      {/* Contract summary */}
      <div className="sect-hd">Contract Summary</div>
      <div className="info-row"><span className="info-lb">Tenant</span><span className="info-vl">{contract.tenant}</span></div>
      <div className="info-row"><span className="info-lb">Unit</span><span className="info-vl">{contract.unit} · {contract.prop}</span></div>
      <div className="info-row"><span className="info-lb">Lease Period</span><span className="info-vl">{fmtDate(contract.leaseStart)} → {fmtDate(contract.leaseEnd)}</span></div>
      <div className="info-row"><span className="info-lb">Rent</span><span className="info-vl">{fmt(contract.rent)}/yr · {contract.chequeCount} cheque{contract.chequeCount !== 1 ? "s" : ""}</span></div>
      {(contract.securityDeposit || 0) > 0 && (
        <div className="info-row"><span className="info-lb">Deposit</span><span className="info-vl">{fmt(contract.securityDeposit)}</span></div>
      )}

      {/* Attestation inputs */}
      <div className="sect-hd" style={{ marginTop: 16 }}>Attestation Details</div>
      <div className="form-row">
        <div className="form-lb">Tenancy Contract No. *</div>
        <input
          className="form-in"
          placeholder="e.g. MUN-2025-XXXXXX"
          value={contractNo}
          onChange={(e) => setContractNo(sanitize(e.target.value))}
        />
      </div>

      {/* Payment schedule — read-only */}
      {rentCheques.length > 0 && (
        <>
          <div className="sect-hd" style={{ marginTop: 16 }}>Payment Schedule</div>
          <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8 }}>
            {rentCheques.length} cheque{rentCheques.length !== 1 ? "s" : ""} — all will be marked Collected on confirm.
          </div>
          {rentCheques.map((rc, idx) => (
            <div key={rc.id} style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "5px 0", borderBottom: "1px solid var(--bd)", fontSize: 12,
            }}>
              <span style={{ color: "var(--tx2)" }}>
                #{idx + 1} · {rc.no} · Due {fmtDate(rc.due)}
              </span>
              <span style={{ fontWeight: 700, color: "var(--tx)" }}>
                {fmt(rc.totalWithVat || rc.amount)}
              </span>
            </div>
          ))}
        </>
      )}

      {/* Attestation fee */}
      <div className="sect-hd" style={{ marginTop: 16 }}>Attestation Fee (optional)</div>
      <div className="form-row">
        <div className="form-lb">Amount (AED)</div>
        <input
          className="form-in"
          type="number"
          min="0"
          placeholder="0"
          value={attestFee}
          onChange={(e) => setAttestFee(e.target.value)}
        />
      </div>
      {parseInt(attestFee) > 0 && (
        <div className="form-row">
          <div className="form-lb">Description</div>
          <input
            className="form-in"
            value={attestDesc}
            onChange={(e) => setAttestDesc(e.target.value)}
          />
        </div>
      )}

      {error && <div className="al al-r" style={{ marginTop: 12 }}>{error}</div>}
    </Drawer>
  );
}
