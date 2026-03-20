import { useState, useMemo } from "react";
import { useApp } from "../../context/AppContext";
import { Drawer } from "../layout/Drawer";
import { fmt } from "../../utils/format";

/**
 * CapitalContributionDrawer
 * Add/Edit/Delete capital contribution entries
 * 
 * Props:
 * - contribution: contribution object (null for new)
 * - property: property object (required for new entries)
 * - onClose: callback when drawer closes
 * - onSave: callback(contribution) when saved
 * - onDelete: callback(id) when deleted
 */
export function CapitalContributionDrawer({ contribution, property, onClose, onSave, onDelete }) {
  const { properties } = useApp();
  const isEditing = !!contribution;

  // Get available owners for the dropdown
  const availableOwners = useMemo(() => {
    if (property?.owners) {
      return property.owners.map(o => o.name);
    }
    // If no specific property, get all owners from all properties
    const allOwners = new Set();
    properties.forEach(p => {
      p.owners?.forEach(o => allOwners.add(o.name));
    });
    return Array.from(allOwners);
  }, [property, properties]);

  const today = new Date().toISOString().slice(0, 10);

  // Form state
  const [date, setDate] = useState(contribution?.date || today);
  const [description, setDescription] = useState(contribution?.description || "");
  const [contributor, setContributor] = useState(contribution?.contributor || "");
  const [sourceAccount, setSourceAccount] = useState(contribution?.sourceAccount || "");
  const [amount, setAmount] = useState(contribution?.amount ? String(contribution.amount) : "");
  
  // Validation and UI state
  const [errors, setErrors] = useState({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const newErrors = {};
    if (!date) newErrors.date = "Date is required";
    if (!contributor) newErrors.contributor = "Contributor is required";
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

    const contributionData = {
      id: contribution?.id || `cc_${crypto.randomUUID()}`,
      propertyId: contribution?.propertyId || property?.id,
      date,
      description: description.trim() || "Capital contribution",
      contributor,
      sourceAccount: sourceAccount.trim() || "N/A",
      amount: parseFloat(amount),
    };

    onSave(contributionData);
    setIsSubmitting(false);
  };

  const handleDelete = () => {
    if (contribution?.id) {
      onDelete(contribution.id);
    }
  };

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
          {isEditing ? "Save Changes" : "Add Contribution"}
        </button>
      </div>
    </div>
  );

  return (
    <Drawer
      title={isEditing ? "Edit Capital Contribution" : "Add Capital Contribution"}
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
          placeholder="e.g., Initial capital contribution"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {/* Contributor */}
      <div className="form-row">
        <div className={`form-lb required ${errors.contributor ? "error" : ""}`}>Contributor</div>
        <select
          className={`form-in ${errors.contributor ? "error" : ""}`}
          value={contributor}
          onChange={(e) => {
            setContributor(e.target.value);
            if (errors.contributor) setErrors({ ...errors, contributor: null });
          }}
        >
          <option value="">Select contributor...</option>
          {availableOwners.map(owner => (
            <option key={owner} value={owner}>{owner}</option>
          ))}
        </select>
        {errors.contributor && <div className="form-error">{errors.contributor}</div>}
      </div>

      {/* Source Account */}
      <div className="form-row">
        <div className="form-lb">Source Account</div>
        <input
          type="text"
          className="form-in"
          placeholder="e.g., CBD ****1234"
          value={sourceAccount}
          onChange={(e) => setSourceAccount(e.target.value)}
        />
        <div className="form-hint">Bank account or source of funds</div>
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
      {amount && contributor && (
        <div style={{ 
          marginTop: 20, 
          padding: 12, 
          background: "var(--acb)", 
          borderRadius: 8,
          border: "1px solid var(--ac)"
        }}>
          <div style={{ fontSize: 11, color: "var(--ac)", textTransform: "uppercase", fontWeight: 700, marginBottom: 4 }}>
            Entry Preview
          </div>
          <div style={{ fontSize: 13, color: "var(--tx)" }}>
            <strong>{contributor}</strong> contributed{" "}
            <strong>{fmt(parseFloat(amount) || 0)}</strong>
            {description && <span> for <em>{description}</em></span>}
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
                Are you sure you want to delete this capital contribution?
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
