import { useState, useMemo, useCallback } from "react";
import { Badge } from "../../ui/Badge";
import { fmtTS } from "../../../utils/format";
import { TODAY } from "../../../utils/dates";
import { useEscapeKey } from "../../../utils/hooks";
import { useApp } from "../../../context/AppContext";
import { getBankRep, isOverdue, BOUNCE_FEE } from "../../../utils/businessRules";
import { AmendForm } from "../actions/AmendForm";
import { CashSwapForm } from "../actions/CashSwapForm";
import { GiveNoticeForm } from "../actions/GiveNoticeForm";
import { ReplacementForm } from "../actions/ReplacementForm";
import { PartialForm } from "../actions/PartialForm";
import { Drawer } from "../../layout/Drawer";

import { useChequeActions } from "./useChequeActions";
import { ChequeHeader } from "./ChequeHeader";
import { ContractTab } from "./ContractTab";
import { ChequeActions, ReturnForm, RevertForm, VoidForm, HistorySection } from "./ChequeActions";

/**
 * ChequeDrawer - Main container component for cheque detail view.
 * 
 * Architecture:
 * - Uses Drawer component for positioning and overlay
 * - State management and action routing live here
 * - UI components are split into sub-components for maintainability
 * - Custom hook (useChequeActions) handles permission logic and action building
 * 
 * Optimizations:
 * - Memoized lookups using useMemo
 * - Callback memoization using useCallback
 * - Split components reduce re-render scope
 */
export function ChequeDrawer({ cheque, role, paymentInfo, onClose, onUpdate }) {
  const { addCheque, tenants, properties, contracts, cheques, revertCheque } = useApp();
  
  // ── State ──────────────────────────────────────────────────────
  const [drawerTab, setDrawerTab] = useState("cheque"); // "cheque" | "contract"
  const [mode, setMode] = useState(null); // null | action modes
  const [showMore, setShowMore] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [applyPenalty, setApplyPenalty] = useState(true);
  const [revertMode, setRevertMode] = useState(false);
  const [revertNote, setRevertNote] = useState("");
  const [waiveReason, setWaiveReason] = useState("");

  // ── Memoized lookups ───────────────────────────────────────────
  const tenantContact = useMemo(
    () => tenants.find((t) => t.name === cheque.tenant),
    [tenants, cheque.tenant]
  );
  
  const property = useMemo(
    () => properties.find((p) => p.name === cheque.prop),
    [properties, cheque.prop]
  );
  
  const bankRep = useMemo(
    () => getBankRep(cheque.bank),
    [cheque.bank]
  );
  
  const lastReturnReason = useMemo(() => {
    const entry = [...(cheque.history || [])].reverse().find((h) => h.includes("Returned"));
    return entry ? entry.replace(/Returned.*?: /, "").replace(/ — .*/, "") : "";
  }, [cheque.history]);

  // ── Action handlers ────────────────────────────────────────────
  const actionHandlers = useChequeActions(cheque, role, {
    note,
    applyPenalty,
    revertNote,
    waiveReason,
    onUpdate,
    revertCheque
  });

  const { permissions, conflict, revertTarget, buildUpdates } = actionHandlers;

  const handleAction = useCallback((action) => {
    setError("");
    const result = buildUpdates(action);
    
    if (result.error) {
      setError(result.error);
      return;
    }
    
    if (result.updates) {
      onUpdate({ ...cheque, ...result.updates });
      setMode(null);
      setNote("");
      setApplyPenalty(true);
    }
  }, [buildUpdates, cheque, onUpdate]);

  const handleRevert = useCallback(() => {
    actionHandlers.doRevert();
    onClose();
  }, [actionHandlers, onClose]);

  // Custom header content
  const headerContent = (
    <div style={{ borderBottom: "1px solid var(--bd)" }}>
      <div style={{ padding: "12px 18px" }}>
        <div style={{ fontSize: 16, fontWeight: 800, color: "var(--tx)" }}>
          {cheque.unit} · {cheque.prop}
        </div>
        <div style={{ fontSize: 12, color: "var(--tx3)", marginTop: 2 }}>{cheque.tenant}</div>
      </div>
      <TabBar activeTab={drawerTab} onTabChange={setDrawerTab} />
    </div>
  );

  // ── Render ─────────────────────────────────────────────────────
  return (
    <Drawer 
      onClose={onClose}
      width={420}
      style={{ borderLeft: "1px solid var(--bd)", boxShadow: "-4px 0 20px rgba(0,0,0,0.1)" }}
      headerExtra={headerContent}
    >
      {/* Cheque tab body */}
      {drawerTab === "cheque" && (
        <>
          <ChequeHeader
            cheque={cheque}
            paymentInfo={paymentInfo}
            tenantContact={tenantContact}
            property={property}
            bankRep={bankRep}
            conflict={conflict}
            lastReturnReason={lastReturnReason}
          />
          
          {/* Action forms */}
          {mode === "amend" && (
            <AmendForm 
              cheque={cheque} 
              role={role} 
              currentUser={actionHandlers.currentUser}
              onClose={onClose} 
              onBack={() => setMode(null)} 
              onUpdate={onUpdate} 
            />
          )}
          
          {(mode === "cash" || mode === "substitute") && (
            <CashSwapForm 
              cheque={cheque} 
              mode={mode} 
              currentUser={actionHandlers.currentUser}
              onClose={onClose} 
              onBack={() => setMode(null)} 
              onUpdate={onUpdate} 
            />
          )}
          
          {mode === "return" && (
            <ReturnForm
              note={note}
              setNote={setNote}
              applyPenalty={applyPenalty}
              setApplyPenalty={setApplyPenalty}
              bounceCount={cheque.bounceCount}
              bankRep={bankRep}
              onConfirm={() => handleAction("return")}
              onCancel={() => setMode(null)}
            />
          )}

          {mode === "void" && (
            <VoidForm
              note={note}
              setNote={setNote}
              onConfirm={() => handleAction("void")}
              onCancel={() => { setMode(null); setNote(""); }}
            />
          )}
          
          {mode === "give_notice" && (
            <GiveNoticeForm 
              cheque={cheque} 
              currentUser={actionHandlers.currentUser}
              onClose={onClose} 
              onBack={() => setMode(null)} 
              onUpdate={onUpdate} 
            />
          )}
          
          {mode === "replacement" && (
            <ReplacementForm 
              cheque={cheque} 
              currentUser={actionHandlers.currentUser}
              onClose={onClose} 
              onBack={() => setMode(null)} 
              onUpdate={onUpdate} 
            />
          )}
          
          {mode === "partial" && (
            <PartialForm 
              cheque={cheque} 
              currentUser={actionHandlers.currentUser}
              onClose={onClose} 
              onBack={() => setMode(null)} 
              onUpdate={onUpdate} 
            />
          )}
          
          {/* Admin revert confirmation panel */}
          {revertMode && (
            <RevertForm
              revertTarget={revertTarget}
              revertNote={revertNote}
              setRevertNote={setRevertNote}
              onConfirm={handleRevert}
              onCancel={() => { setRevertMode(false); setRevertNote(""); }}
            />
          )}
          
          <HistorySection history={cheque.history} />
        </>
      )}

      {/* Contract tab body */}
      {drawerTab === "contract" && (
        <ContractTab 
          cheque={cheque} 
          contracts={contracts} 
          cheques={cheques} 
        />
      )}

      {/* Footer actions */}
      {drawerTab === "cheque" && (
        <ChequeActions
          permissions={permissions}
          revertTarget={revertTarget}
          showMore={showMore}
          setShowMore={setShowMore}
          setMode={setMode}
          mode={mode}
          setRevertMode={setRevertMode}
          revertMode={revertMode}
          onAction={handleAction}
          error={error}
          chequeLabel={`${cheque.no} · ${cheque.tenant} · AED ${cheque.amount?.toLocaleString()}`}
          waiveReason={waiveReason}
          setWaiveReason={setWaiveReason}
        />
      )}
    </Drawer>
  );
}

/**
 * Tab bar component for switching between cheque and contract views.
 */
function TabBar({ activeTab, onTabChange }) {
  return (
    <div style={{ 
      display: "flex", 
      background: "var(--sf2)" 
    }}>
      {["cheque", "contract"].map((t) => (
        <button
          key={t}
          className="btn"
          style={{
            fontSize: 11, 
            padding: "6px 16px", 
            borderRadius: 0, 
            border: "none",
            borderBottom: activeTab === t ? "2px solid var(--ac)" : "2px solid transparent",
            fontWeight: activeTab === t ? 700 : 400,
            color: activeTab === t ? "var(--ac)" : "var(--tx2)",
            background: "transparent",
          }}
          onClick={() => onTabChange(t)}
        >
          {t === "cheque" ? "Cheque" : "Contract"}
        </button>
      ))}
    </div>
  );
}

// Re-export action components for backward compatibility
export { useChequeActions, ChequeHeader, ContractTab, ChequeActions };
