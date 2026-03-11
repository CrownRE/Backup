import { fmt } from "../../utils/format";

/**
 * Shared VAT toggle + mode selector used in NewLeaseDrawer and RenewalLeaseDrawer.
 *
 * isLocked   = true  → both mode buttons disabled (renewal: VAT mode locked to original contract)
 * showAutoHint = true → shows "(auto for Commercial / Industrial)" hint (new lease only)
 */
export function VatBlock({ vatEnabled, setVatEnabled, totalRent, vatAmt, vatMode, setVatMode, isLocked = false, showAutoHint = false }) {
  const modes = isLocked
    ? [["included", "Included in cheques"], ["separate", "Separate VAT cheque"]]
    : [["included", "Included in cheques"], ["separate", "Separate combined cheque"]];

  return (
    <>
      <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 12.5, padding: "4px 0" }}>
        <input type="checkbox" checked={vatEnabled} onChange={(e) => setVatEnabled(e.target.checked)}
          style={{ width: 14, height: 14, cursor: "pointer" }} />
        Apply 5% VAT
        {showAutoHint && <span style={{ fontSize: 10, color: "var(--tx3)", marginLeft: 4 }}>(auto for Commercial / Industrial)</span>}
      </label>
      {vatEnabled && totalRent > 0 && (
        <>
          <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 4 }}>
            Rent: <strong>{fmt(totalRent)}</strong>
            {" · "}VAT: <strong style={{ color: "#D97706" }}>{fmt(vatAmt)}</strong>
            {!isLocked && <>{" · "}Total: <strong style={{ color: "var(--tx)" }}>{fmt(totalRent + vatAmt)}</strong></>}
          </div>
          <div style={{ display: "flex", gap: 4, marginTop: 6 }}>
            {modes.map(([v, l]) => (
              <button key={v}
                className={`btn ${vatMode === v ? "btn-p" : ""}`}
                style={{ fontSize: 11, ...(isLocked ? { opacity: v !== vatMode ? 0.45 : 1, cursor: "default" } : {}) }}
                onClick={isLocked ? undefined : () => setVatMode(v)}
                disabled={isLocked}>{l}</button>
            ))}
          </div>
          {isLocked && (
            <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 4 }}>
              VAT treatment locked to match original contract.
            </div>
          )}
        </>
      )}
    </>
  );
}
