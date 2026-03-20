import { useState } from "react";
import { Drawer } from "../layout/Drawer";
import { fmt } from "../../utils/format";

const CHARGE_TYPES = ["Development", "Service Charge"];

/**
 * DevelopmentChargeDrawer
 * Add/Edit/Delete development/service charge entries
 * 
 * Props:
 * - charge: charge object (null for new)
 * - property: property object (required for new entries)
 * - onClose: callback when drawer closes
 * - onSave: callback(charge) when saved
 * - onDelete: callback(id) when deleted
 */
export function DevelopmentChargeDrawer({ charge, property, onClose, onSave, onDelete }) {
  const isEditing = !!charge;
  const today = new Date().toISOString().slice(0, 10);

  // Form state
  const [date, setDate] = useState(charge?.date || today);
  const [description, setDescription] = useState(charge?.description || "");
  const [type, setType] = useState(charge?.type || "Development");
  const [amount, setAmount] = useState(charge?.amount ? String(charge.amount) : "");
  
  // Validation and UI state
  const [errors, setErrors] = useState({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const newErrors = {};
    if (!date) newErrors.date = "Date is required";
    if (!type) newErrors.type = "Type is required";
    const amt = parseFloat(amount);
    if (!amount || isNaN(amt) || amt <= 0) {
      newErrors.amount = "Amount must be greater than 0";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    setIsSubmitting(true);

    const chargeData = {
      id: charge?.id || `dc_${crypto.randomUUID()}`,
      propertyId: charge?.propertyId || property?.id,
      date,
      description: description.trim() || (type === "Development" ? "Development charge" : "Service charge"),
      type,
      amount: parseFloat(amount),
    };

    onSave(chargeData);
    setIsSubmitting(false);
  };

  const handleDelete = () => {
    if (charge?.id) {
      onDelete(charge.id);
    }
  };

  const getTypeColor = (t) => {
    return t === "Development" 
      ? { bg: "#DBEAFE", color: "#1E40AF", darkBg: "#1a2a45" }
      : { bg: "#FEF3C7", color: "#B45309", darkBg: "#3a2808" };
  };

  const typeColors = getTypeColor(type);

  const footer = (
    <div style={{ display: "flex", gap: 8, width: "100%", justifyContent: "space-between" }}>
      <div>
        {isEditing && (
          <button
            className="btn btn-d"
            onClick={() => setShowDeleteConfirm(true)}
            disabled={isSubmitting}
          >
            Delete
          </button>
        )}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </button>
        <button 
          className="btn btn-p" 
          onClick={handleSave}
          disabled={isSubmitting}
        >
          {isEditing ? "Save Changes" : "Add Charge"}
        </button>
      </div>
    </div>
  );

  return (
    <Drawer
      title={isEditing ? "Edit Development/Service Charge" : "Add Development/Service Charge"}
      onClose={onClose}
      footer={footer}
    >
      {/* Property info */}
      {property && (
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
            {property.name}
          </div>
          <div style={{ fontSize: 12, color: "var(--tx2)" }}>
            {property.area}
          </div>
        </div>
      )}

      {/* Type Selection */}
      <div className="form-row">
        <div className={`form-lb required ${errors.type ? "error" : ""}`}>Type</div>
        <div className="rad-row">
          {CHARGE_TYPES.map((t) => {
            const colors = getTypeColor(t);
            return (
              <button
                key={t}
                className={`rad-btn ${type === t ? "on" : ""}`}
                onClick={() => {
                  setType(t);
                  if (errors.type) setErrors({ ...errors, type: null });
                }}
                style={type === t ? { 
                  borderColor: colors.color, 
                  background: colors.bg,
                  color: colors.color 
                } : {}}
              >
                <span style={{ 
                  width: 8, 
                  height: 8, 
                  borderRadius: "50%", 
                  background: t === "Development" ? "#1E40AF" : "#B45309",
                  display: "inline-block",
                  marginRight: 4
                }} />
                {t}
              </button>
            );
          })}
        </div>
        {errors.type && <div className="form-error">{errors.type}</div>}
      </div>

      {/* Date */}
      <div className="form-row">
        <div className={`form-lb required ${errors.date ? "error" : ""}`}>Date</div>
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

      {/* Description */}
      <div className="form-row">
        <div className="form-lb">Description</div>
        <input
          type="text"
          className="form-in"
          placeholder={type === "Development" ? "e.g., Construction Phase 1" : "e.g., Annual service charge"}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {/* Amount */}
      <div className="form-row">
        <div className={`form-lb required ${errors.amount ? "error" : ""}`}>Amount (AED)</div>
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

      {/* Summary preview */}
      {amount && type && (
        <div style={{ 
          marginTop: 20, 
          padding: 12, 
          background: type === "Development" ? "#DBEAFE" : "#FEF3C7", 
          borderRadius: 8,
          border: `1px solid ${typeColors.color}`
        }}>
          <div style={{ 
            fontSize: 11, 
            color: typeColors.color, 
            textTransform: "uppercase", 
            fontWeight: 700, 
            marginBottom: 4 
          }}>
            {type} Charge Preview
          </div>
          <div style={{ fontSize: 13, color: "var(--tx)" }}>
            <span style={{ 
              display: "inline-block",
              padding: "2px 8px",
              borderRadius: 10,
              fontSize: 10,
              fontWeight: 700,
              background: typeColors.color,
              color: "#fff",
              marginRight: 8
            }}>
              {type}
            </span>
            <strong>{fmt(parseFloat(amount) || 0)}</strong>
            {description && <span> — <em>{description}</em></span>}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <>
          <div 
            className="ovl" 
            style={{ zIndex: 70 }}
            onClick={() => setShowDeleteConfirm(false)}
          />
          <div 
            className="modal" 
            style={{ 
              position: "absolute", 
              top: "50%", 
              left: "50%", 
              transform: "translate(-50%, -50%)",
              zIndex: 75,
              maxWidth: 360
            }}
          >
            <div className="modal-h">
              <div className="modal-t">Confirm Delete</div>
            </div>
            <div className="modal-bd">
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6 }}>
                Are you sure you want to delete this {type.toLowerCase()} charge?
              </p>
              <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--tx3)" }}>
                This action cannot be undone.
              </p>
            </div>
            <div className="modal-ft">
              <button 
                className="btn" 
                onClick={() => setShowDeleteConfirm(false)}
              >
                Cancel
              </button>
              <button 
                className="btn btn-d" 
                onClick={handleDelete}
              >
                Delete
              </button>
            </div>
          </div>
        </>
      )}
    </Drawer>
  );
}
