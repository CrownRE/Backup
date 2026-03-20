import { useState, useMemo } from "react";
import { useApp } from "../../context/AppContext";
import { Drawer } from "../layout/Drawer";
import { fmt } from "../../utils/format";

const TRANSFER_TYPES = [
  { value: "BuyOut", label: "Buy Out", desc: "Purchase equity from another owner" },
  { value: "Gift", label: "Gift Equity", desc: "Transfer equity as a gift" },
];

/**
 * EquityTransferDrawer
 * Transfer equity between property owners (BuyOut or Gift)
 * 
 * Props:
 * - property: property object (required)
 * - onClose: callback when drawer closes
 * - onTransfer: callback(transferData) when transfer is confirmed
 *   transferData: { propertyId, fromOwnerId, toOwnerId, fromOwnerName, toOwnerName, percentage, type, amount, date, notes }
 */
export function EquityTransferDrawer({ property, onClose, onTransfer }) {
  const { owners: registeredOwners } = useApp(); // Get registered owners from system
  const today = new Date().toISOString().slice(0, 10);

  // Form state - now using owner IDs
  const [transferType, setTransferType] = useState("BuyOut");
  const [fromOwnerId, setFromOwnerId] = useState("");
  const [toOwnerId, setToOwnerId] = useState("");
  const [percentage, setPercentage] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [revenueStartDate, setRevenueStartDate] = useState(today);
  const [notes, setNotes] = useState("");
  
  // Validation and UI state
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Map property owners (which have names) to registered owners (which have IDs)
  // This builds a lookup of current stakes by owner ID
  const propertyOwnerStakes = useMemo(() => {
    const stakes = {};
    if (!property?.owners) return stakes;
    
    property.owners.forEach(po => {
      // Find registered owner by name
      const registeredOwner = registeredOwners.find(ro => ro.name === po.name);
      if (registeredOwner) {
        stakes[registeredOwner.id] = {
          ...registeredOwner,
          pct: po.pct
        };
      }
    });
    return stakes;
  }, [property?.owners, registeredOwners]);

  // Get owner's current stake by ID
  const getOwnerStake = (ownerId) => {
    return propertyOwnerStakes[ownerId]?.pct || 0;
  };

  // Get owner name by ID
  const getOwnerName = (ownerId) => {
    return propertyOwnerStakes[ownerId]?.name || 
           registeredOwners.find(o => o.id === ownerId)?.name || 
           "";
  };

  // Available owners for "from" dropdown (must have stake > 0 in this property)
  const availableFromOwners = useMemo(() => {
    return Object.values(propertyOwnerStakes)
      .filter(o => o.pct > 0)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [propertyOwnerStakes]);

  // Available owners for "to" dropdown (all registered owners)
  const availableToOwners = useMemo(() => {
    return registeredOwners
      .filter(o => o.id !== fromOwnerId)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [registeredOwners, fromOwnerId]);

  const validate = () => {
    const newErrors = {};
    
    if (!fromOwnerId) newErrors.fromOwner = "Select a seller/donor";
    if (!toOwnerId) newErrors.toOwner = "Select a buyer/recipient";
    if (fromOwnerId && toOwnerId && fromOwnerId === toOwnerId) {
      newErrors.toOwner = "Buyer/recipient must be different from seller/donor";
    }
    
    const pct = parseFloat(percentage);
    if (!percentage || isNaN(pct) || pct <= 0) {
      newErrors.percentage = "Percentage must be greater than 0";
    } else if (pct > 100) {
      newErrors.percentage = "Percentage cannot exceed 100%";
    }
    
    // Check if fromOwner has enough stake
    const fromStake = getOwnerStake(fromOwnerId);
    if (pct > fromStake) {
      const fromName = getOwnerName(fromOwnerId);
      newErrors.percentage = `${fromName} only owns ${fromStake}%`;
    }
    
    if (!date) newErrors.date = "Transfer date is required";
    if (!revenueStartDate) newErrors.revenueStartDate = "Revenue start date is required";
    
    // For BuyOut, amount is required
    if (transferType === "BuyOut") {
      const amt = parseFloat(amount);
      if (!amount || isNaN(amt) || amt <= 0) {
        newErrors.amount = "Buyout amount must be greater than 0";
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleTransfer = () => {
    if (!validate()) return;
    setIsSubmitting(true);

    const fromName = getOwnerName(fromOwnerId);
    const toName = getOwnerName(toOwnerId);

    const transferData = {
      id: `et_${crypto.randomUUID()}`,
      propertyId: property.id,
      type: transferType,
      fromOwnerId,
      toOwnerId,
      fromOwnerName: fromName,
      toOwnerName: toName,
      // Keep backward compatibility
      fromOwner: fromName,
      toOwner: toName,
      percentage: parseFloat(percentage),
      amount: transferType === "BuyOut" ? parseFloat(amount) : null,
      date,
      revenueStartDate, // When the recipient starts earning revenue
      notes: notes.trim(),
    };

    onTransfer(transferData);
    setIsSubmitting(false);
  };

  // Calculate post-transfer ownership preview
  const previewOwnership = useMemo(() => {
    if (!fromOwnerId || !toOwnerId || !percentage) return null;
    
    const pct = parseFloat(percentage);
    if (isNaN(pct) || pct <= 0) return null;
    
    // Build list of all involved owners (current property owners + toOwner if not already an owner)
    const allOwners = new Map();
    
    // Add current property owners
    Object.values(propertyOwnerStakes).forEach(o => {
      allOwners.set(o.id, { ...o, newPct: o.pct });
    });
    
    // Add toOwner if not already in the list
    if (!allOwners.has(toOwnerId)) {
      const toOwner = registeredOwners.find(o => o.id === toOwnerId);
      if (toOwner) {
        allOwners.set(toOwnerId, { ...toOwner, pct: 0, newPct: 0 });
      }
    }
    
    // Apply transfer
    const result = [];
    allOwners.forEach((o, id) => {
      let newPct = o.newPct;
      if (id === fromOwnerId) newPct = Math.max(0, o.pct - pct);
      if (id === toOwnerId) newPct = o.pct + pct;
      result.push({ ...o, newPct });
    });
    
    // Sort by newPct descending, then by name
    return result.sort((a, b) => {
      if (b.newPct !== a.newPct) return b.newPct - a.newPct;
      return a.name.localeCompare(b.name);
    });
  }, [propertyOwnerStakes, registeredOwners, fromOwnerId, toOwnerId, percentage]);

  const footer = (
    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
      <button className="btn" onClick={onClose} disabled={isSubmitting}>
        Cancel
      </button>
      <button 
        className="btn btn-p" 
        onClick={handleTransfer}
        disabled={isSubmitting}
      >
        Confirm Transfer
      </button>
    </div>
  );

  return (
    <Drawer
      title="Transfer Equity"
      onClose={onClose}
      footer={footer}
    >
      {/* Property info */}
      <div style={{ 
        padding: 12, 
        background: "var(--sf2)", 
        borderRadius: 8, 
        marginBottom: 16,
        border: "1px solid var(--bd)"
      }}>
        <div style={{ fontSize: 11, color: "var(--tx3)", textTransform: "uppercase", fontWeight: 600 }}>
          Property
        </div>
        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--tx)" }}>
          {property?.name}
        </div>
        <div style={{ fontSize: 12, color: "var(--tx2)" }}>
          {property?.area}
        </div>
      </div>

      {/* Current Ownership */}
      <div style={{ 
        padding: 12, 
        background: "var(--sf)", 
        borderRadius: 8, 
        marginBottom: 16,
        border: "1px solid var(--bd)"
      }}>
        <div style={{ fontSize: 11, color: "var(--tx3)", textTransform: "uppercase", fontWeight: 600, marginBottom: 8 }}>
          Current Ownership
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {Object.values(propertyOwnerStakes).length > 0 ? (
            Object.values(propertyOwnerStakes).map(o => (
              <div key={o.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                <span>{o.name}</span>
                <span style={{ fontWeight: 600 }}>{o.pct}%</span>
              </div>
            ))
          ) : (
            <div style={{ fontSize: 12, color: "var(--tx3)", fontStyle: "italic" }}>
              No ownership data available
            </div>
          )}
        </div>
      </div>

      {/* Transfer Type */}
      <div className="form-row">
        <div className="form-lb required">Transfer Type</div>
        <div className="rad-row">
          {TRANSFER_TYPES.map((t) => (
            <button
              key={t.value}
              className={`rad-btn ${transferType === t.value ? "on" : ""}`}
              onClick={() => setTransferType(t.value)}
              style={{ flex: 1, justifyContent: "center" }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="form-hint">
          {TRANSFER_TYPES.find(t => t.value === transferType)?.desc}
        </div>
      </div>

      {/* From Owner */}
      <div className="form-row">
        <div className={`form-lb required ${errors.fromOwner ? "error" : ""}`}>
          {transferType === "BuyOut" ? "From Owner (Seller)" : "From Owner (Donor)"}
        </div>
        <select
          className={`form-in ${errors.fromOwner ? "error" : ""}`}
          value={fromOwnerId}
          onChange={(e) => {
            setFromOwnerId(e.target.value);
            if (errors.fromOwner) setErrors({ ...errors, fromOwner: null });
            if (errors.toOwner) setErrors({ ...errors, toOwner: null });
          }}
        >
          <option value="">
            Select {transferType === "BuyOut" ? "seller" : "donor"}...
          </option>
          {availableFromOwners.map(owner => (
            <option key={owner.id} value={owner.id}>
              {owner.name} ({owner.pct}%)
            </option>
          ))}
        </select>
        {errors.fromOwner && <div className="form-error">{errors.fromOwner}</div>}
      </div>

      {/* To Owner */}
      <div className="form-row">
        <div className={`form-lb required ${errors.toOwner ? "error" : ""}`}>
          {transferType === "BuyOut" ? "To Owner (Buyer)" : "To Owner (Recipient)"}
        </div>
        <select
          className={`form-in ${errors.toOwner ? "error" : ""}`}
          value={toOwnerId}
          onChange={(e) => {
            setToOwnerId(e.target.value);
            if (errors.toOwner) setErrors({ ...errors, toOwner: null });
          }}
        >
          <option value="">
            Select {transferType === "BuyOut" ? "buyer" : "recipient"}...
          </option>
          {availableToOwners.map(owner => {
            const currentStake = getOwnerStake(owner.id);
            const stakeLabel = currentStake > 0 ? ` (${currentStake}%)` : "";
            return (
              <option key={owner.id} value={owner.id}>
                {owner.name}{stakeLabel}
              </option>
            );
          })}
        </select>
        {errors.toOwner && <div className="form-error">{errors.toOwner}</div>}
      </div>

      {/* Percentage */}
      <div className="form-row">
        <div className={`form-lb required ${errors.percentage ? "error" : ""}`}>
          Percentage to {transferType === "BuyOut" ? "Transfer" : "Gift"} (%)
        </div>
        <input
          type="number"
          className={`form-in ${errors.percentage ? "error" : ""}`}
          placeholder="0"
          value={percentage}
          onChange={(e) => {
            setPercentage(e.target.value);
            if (errors.percentage) setErrors({ ...errors, percentage: null });
          }}
          min="0.01"
          max={fromOwnerId ? getOwnerStake(fromOwnerId) : 100}
          step="0.01"
        />
        {errors.percentage && <div className="form-error">{errors.percentage}</div>}
        {fromOwnerId && !errors.percentage && (
          <div className="form-hint">
            {getOwnerName(fromOwnerId)} currently owns {getOwnerStake(fromOwnerId)}%
          </div>
        )}
      </div>

      {/* Buyout Amount (only for BuyOut) */}
      {transferType === "BuyOut" && (
        <div className="form-row">
          <div className={`form-lb required ${errors.amount ? "error" : ""}`}>
            Buyout Amount (AED)
          </div>
          <input
            type="number"
            className={`form-in ${errors.amount ? "error" : ""}`}
            placeholder="0.00"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              if (errors.amount) setErrors({ ...errors, amount: null });
            }}
            min="0.01"
            step="0.01"
          />
          {errors.amount && <div className="form-error">{errors.amount}</div>}
          {amount && !errors.amount && (
            <div className="form-hint">{fmt(parseFloat(amount) || 0)}</div>
          )}
        </div>
      )}

      {/* Transfer Date */}
      <div className="form-row">
        <div className={`form-lb required ${errors.date ? "error" : ""}`}>Transfer Date</div>
        <input
          type="date"
          className={`form-in ${errors.date ? "error" : ""}`}
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            if (errors.date) setErrors({ ...errors, date: null });
          }}
        />
        {errors.date && <div className="form-error">{errors.date}</div>}
      </div>

      {/* Revenue Start Date */}
      <div className="form-row">
        <div className={`form-lb required ${errors.revenueStartDate ? "error" : ""}`}>
          Revenue Start Date
        </div>
        <input
          type="date"
          className={`form-in ${errors.revenueStartDate ? "error" : ""}`}
          value={revenueStartDate}
          onChange={(e) => {
            setRevenueStartDate(e.target.value);
            if (errors.revenueStartDate) setErrors({ ...errors, revenueStartDate: null });
          }}
        />
        {errors.revenueStartDate && <div className="form-error">{errors.revenueStartDate}</div>}
        <div className="form-hint">
          Date when <strong>{getOwnerName(toOwnerId) || "recipient"}</strong> starts earning revenue share
        </div>
      </div>

      {/* Notes */}
      <div className="form-row">
        <div className="form-lb">Notes</div>
        <textarea
          className="form-in"
          rows={3}
          placeholder="Optional notes about this transfer..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          style={{ resize: "vertical" }}
        />
      </div>

      {/* Ownership Preview */}
      {previewOwnership && (
        <div style={{ 
          marginTop: 20, 
          padding: 14, 
          background: "var(--acb)", 
          borderRadius: 8,
          border: "1px solid var(--ac)"
        }}>
          <div style={{ 
            fontSize: 11, 
            color: "var(--ac)", 
            textTransform: "uppercase", 
            fontWeight: 700, 
            marginBottom: 10 
          }}>
            Ownership After Transfer
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {previewOwnership.map((o) => (
              <div 
                key={o.id} 
                style={{ 
                  display: "flex", 
                  justifyContent: "space-between", 
                  alignItems: "center",
                  padding: "6px 10px",
                  background: o.pct !== o.newPct ? "var(--sf)" : "transparent",
                  borderRadius: 6,
                  border: o.pct !== o.newPct ? "1px solid var(--ac)" : "none"
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 500 }}>{o.name}</span>
                <span style={{ fontSize: 12, fontWeight: 700 }}>
                  {o.pct > 0 ? `${o.pct}%` : "New"}
                  {o.pct !== o.newPct && (
                    <span style={{ color: o.newPct > o.pct ? "#065F46" : "#DC2626", marginLeft: 4 }}>
                      → {o.newPct}%
                      {o.newPct > o.pct ? " ▲" : " ▼"}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
          {transferType === "BuyOut" && amount && (
            <div style={{ 
              marginTop: 10, 
              paddingTop: 10, 
              borderTop: "1px solid var(--bd)",
              fontSize: 12,
              color: "var(--tx2)"
            }}>
              Buyout amount: <strong>{fmt(parseFloat(amount) || 0)}</strong>
              {percentage && amount && (
                <span style={{ color: "var(--tx3)", marginLeft: 8 }}>
                  ({fmt((parseFloat(amount) / parseFloat(percentage)) * 100)}/100% property value)
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
}
