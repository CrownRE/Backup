import { useState } from "react";
import { BOUNCE_FEE } from "../../../utils/businessRules";
import { ConfirmModal } from "../../ui/Badge";

/**
 * Renders the action buttons footer based on current permissions.
 * Handles primary actions and toggle for secondary actions.
 */
const WAIVE_REASONS = ["Tenant Dispute", "Goodwill Gesture", "Processing Error", "Other"];

export function ChequeActions({
  permissions,
  revertTarget,
  showMore,
  setShowMore,
  setMode,
  mode,
  setRevertMode,
  revertMode,
  onAction,
  error,
  chequeLabel,
  waiveReason,
  setWaiveReason,
}) {
  const [pendingConfirm, setPendingConfirm] = useState(null); // { action, label }
  const [waiveMode, setWaiveMode] = useState(false);

  const confirmThen = (action, label) => setPendingConfirm({ action, label });
  const executeConfirm = () => { onAction(pendingConfirm.action); setPendingConfirm(null); };
  const {
    canCollect,
    canDeposit,
    canVerify,
    canClear,
    canReturn,
    canAmend,
    canCashSwap,
    canGiveNotice,
    canCashSub,
    canPartialPay,
    canWaive,
    canRevert,
    canVoid,
  } = permissions;

  const hasSecondaryActions = canAmend || canCashSwap || canGiveNotice || canCashSub || canPartialPay || canWaive || canVoid;

  return (
    <>
    {pendingConfirm && (
      <ConfirmModal
        title={pendingConfirm.label}
        message={chequeLabel ? `${pendingConfirm.label}: ${chequeLabel}` : `Confirm: ${pendingConfirm.label}?`}
        confirmLabel="Confirm"
        onConfirm={executeConfirm}
        onCancel={() => setPendingConfirm(null)}
      />
    )}
    <div className="drw-ft">
      {/* Error display */}
      {error && (
        <div style={{ width: "100%", marginBottom: 8 }}>
          <div className="al al-r">{error}</div>
        </div>
      )}

      {/* Primary actions — always visible */}
      {canCollect && (
        <button className="btn btn-p" onClick={() => onAction("collect")}>
          Mark Collected
        </button>
      )}
      
      {canDeposit && (
        <button className="btn btn-p" onClick={() => onAction("deposit")}>
          Mark Deposited
        </button>
      )}
      
      {canVerify && (
        <button className="btn btn-p" onClick={() => confirmThen("verify", "Mark as Verified")}>
          ✓ Verify
        </button>
      )}

      {canClear && mode !== "return" && (
        <button className="btn btn-g" onClick={() => confirmThen("clear", "Mark as Cleared")}>
          ✓ Mark Cleared
        </button>
      )}
      
      {canReturn && mode !== "return" && (
        <button className="btn btn-d" onClick={() => setMode("return")}>
          ✕ Mark Returned
        </button>
      )}

      {/* Secondary actions — behind "More Actions" toggle */}
      {hasSecondaryActions && (
        <button 
          className="btn" 
          style={{ fontSize: 12 }} 
          onClick={() => setShowMore((v) => !v)}
        >
          {showMore ? "Hide" : "More Actions ▾"}
        </button>
      )}
      
      {showMore && (
        <>
          {canAmend && mode !== "amend" && (
            <button className="btn btn-a" onClick={() => setMode("amend")}>
              Amend Date
            </button>
          )}
          
          {canCashSwap && mode !== "cash" && (
            <button className="btn btn-a" onClick={() => setMode("cash")}>
              Switch to Cash
            </button>
          )}
          
          {canGiveNotice && mode !== "give_notice" && (
            <button className="btn btn-a" onClick={() => setMode("give_notice")}>
              Give Notice
            </button>
          )}
          
          {canCashSub && mode !== "substitute" && (
            <button className="btn btn-g" onClick={() => setMode("substitute")}>
              Cash Substitute
            </button>
          )}
          
          {canCashSub && mode !== "replacement" && (
            <button className="btn btn-p" onClick={() => setMode("replacement")}>
              Replacement Cheque
            </button>
          )}
          
          {canPartialPay && mode !== "partial" && (
            <button className="btn btn-a" onClick={() => setMode("partial")}>
              Partial Payment
            </button>
          )}
          
          {canVoid && mode !== "void" && (
            <button className="btn"
              style={{ color: "#6B7280", borderColor: "#D1D5DB" }}
              onClick={() => setMode("void")}>
              Return to Tenant
            </button>
          )}

          {canWaive && !waiveMode && (
            <button className="btn btn-a" onClick={() => { setWaiveMode(true); setWaiveReason(""); }}>
              Waive Penalty
            </button>
          )}

          {canWaive && waiveMode && (
            <div style={{ width: "100%", padding: "10px 12px", background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
              <div className="sect-hd" style={{ marginBottom: 8 }}>Waive Bounce Fee</div>
              <div className="form-row">
                <div className="form-lb">Reason (required)</div>
                <select
                  className="form-in"
                  value={waiveReason}
                  onChange={(e) => setWaiveReason(e.target.value)}
                >
                  <option value="">— Select reason —</option>
                  {WAIVE_REASONS.map((r) => <option key={r}>{r}</option>)}
                </select>
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                <button
                  className="btn btn-a"
                  disabled={!waiveReason}
                  onClick={() => { onAction("waive"); setWaiveMode(false); }}
                >
                  Confirm Waiver
                </button>
                <button className="btn" onClick={() => { setWaiveMode(false); setWaiveReason(""); }}>Cancel</button>
              </div>
            </div>
          )}
        </>
      )}
      
      {canRevert && !revertMode && (
        <button
          className="btn"
          style={{ fontSize: 11, color: "#DC2626", borderColor: "#FECACA" }}
          onClick={() => { setRevertMode(true); }}
        >
          ↩ Revert to {revertTarget}
        </button>
      )}
    </div>
    </>
  );
}

/**
 * Return form for marking a cheque as returned.
 */
export function ReturnForm({ 
  note, 
  setNote, 
  applyPenalty, 
  setApplyPenalty, 
  bounceCount, 
  bankRep,
  onConfirm, 
  onCancel 
}) {
  return (
    <div style={{ 
      marginTop: 14, 
      padding: 12, 
      background: "var(--sf2)", 
      borderRadius: 8, 
      border: "1px solid var(--bd)" 
    }}>
      <div className="sect-hd">Mark as Returned</div>
      
      <div className="form-row">
        <div className="form-lb">Bank Return Reason (required)</div>
        <input 
          className="form-in" 
          placeholder="e.g. Insufficient funds / Account closed" 
          value={note} 
          onChange={(e) => setNote(e.target.value)} 
        />
      </div>
      
      <label style={{ 
        display: "flex", 
        alignItems: "center", 
        gap: 6, 
        fontSize: 12, 
        marginBottom: 6, 
        cursor: "pointer" 
      }}>
        <input 
          type="checkbox" 
          checked={applyPenalty} 
          onChange={(e) => setApplyPenalty(e.target.checked)} 
        />
        Apply AED {BOUNCE_FEE.toLocaleString()} bounce fee
      </label>
      
      {applyPenalty && (
        <div style={{ fontSize: 12, color: "#DC2626", marginBottom: 6 }}>
          ⚠ Bounce fee will be applied.{" "}
          {(bounceCount || 0) >= 1 && "2nd bounce — RDSC legal escalation will be triggered."}
        </div>
      )}
      
      <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8 }}>
        3 tasks will be auto-created: Leasing (notify tenant) · Owner (informed) · {bankRep?.representative?.name || "Accountant"} (process bank return).
      </div>
      
      <div style={{ display: "flex", gap: 6 }}>
        <button 
          className="btn btn-d" 
          onClick={onConfirm} 
          disabled={!note.trim()}
        >
          Confirm Returned
        </button>
        <button className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

/**
 * Admin revert confirmation panel.
 */
export function RevertForm({ revertTarget, revertNote, setRevertNote, onConfirm, onCancel }) {
  return (
    <div style={{ 
      marginTop: 14, 
      padding: 12, 
      background: "#FEF2F2", 
      borderRadius: 8, 
      border: "1px solid #FECACA" 
    }}>
      <div className="sect-hd" style={{ color: "#991B1B" }}>
        Revert: Current Status → {revertTarget}
      </div>
      
      <div style={{ fontSize: 11, color: "#DC2626", marginBottom: 10 }}>
        This bypasses the normal status flow. Use only to correct errors.
      </div>
      
      <div className="form-row">
        <div className="form-lb">Reason (optional)</div>
        <input
          className="form-in"
          placeholder="e.g. Cleared in wrong month"
          value={revertNote}
          onChange={(e) => setRevertNote(e.target.value)}
        />
      </div>
      
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <button className="btn btn-d" onClick={onConfirm}>
          Confirm Revert
        </button>
        <button className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

const VOID_REASONS = [
  "Tenant changing bank account",
  "Lease cancelled before start",
  "Tenant request — new cheques to be issued",
  "Deal did not proceed",
  "Other",
];

/**
 * Form for returning a cheque to the tenant (void before bank deposit).
 * Uses `note` / `setNote` from parent so buildUpdates reads the correct value.
 */
export function VoidForm({ note, setNote, onConfirm, onCancel }) {
  const [selected, setSelected] = useState("");
  const [customNote, setCustomNote] = useState("");

  const handleSelect = (val) => {
    setSelected(val);
    if (val !== "Other") setNote(val);
    else setNote(""); // will be filled by customNote input
  };

  const handleCustom = (val) => {
    setCustomNote(val);
    setNote(val);
  };

  return (
    <div style={{
      marginTop: 14,
      padding: 12,
      background: "var(--sf2)",
      borderRadius: 8,
      border: "1px solid var(--bd)",
    }}>
      <div className="sect-hd">Return Cheque to Tenant</div>
      <div className="form-row">
        <div className="form-lb">Reason (required)</div>
        <select
          className="form-in"
          value={selected}
          onChange={(e) => handleSelect(e.target.value)}
        >
          <option value="">— Select reason —</option>
          {VOID_REASONS.map((r) => <option key={r}>{r}</option>)}
        </select>
      </div>
      {selected === "Other" && (
        <div className="form-row">
          <div className="form-lb">Specify reason</div>
          <input
            className="form-in"
            placeholder="Describe the reason…"
            value={customNote}
            onChange={(e) => handleCustom(e.target.value)}
          />
        </div>
      )}
      <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8 }}>
        The cheque will be marked as Voided. This action cannot be undone.
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <button
          className="btn"
          style={{ background: "#6B7280", color: "#fff", border: "none" }}
          disabled={!note.trim()}
          onClick={onConfirm}
        >
          Confirm Return
        </button>
        <button className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

/**
 * Displays cheque history.
 */
export function HistorySection({ history }) {
  if (!history || history.length === 0) return null;
  
  return (
    <div style={{ marginTop: 16 }}>
      <div className="sect-hd">History</div>
      {history.map((h, i) => (
        <div key={i} className="hist-item">{h}</div>
      ))}
    </div>
  );
}
