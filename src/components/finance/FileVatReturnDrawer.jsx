import { useState } from "react";
import { useApp }   from "../../context/AppContext";
import { fmt }      from "../../utils/format";

export function FileVatReturnDrawer({ owner, propNames, period, vatCollected, cheques = [], onExport, onClose }) {
  const { addVatReturn } = useApp();

  const today = new Date().toISOString().slice(0, 10);

  const [vatFiled, setVatFiled] = useState(String(vatCollected));
  const [ref,      setRef]      = useState("");
  const [filedAt,  setFiledAt]  = useState(today);
  const [error,    setError]    = useState("");

  const handleSubmit = () => {
    if (!ref.trim()) { setError("Reference number is required."); return; }
    if (!filedAt)    { setError("Filing date is required."); return; }

    const filed = {
      id:           `vr_${crypto.randomUUID()}`,
      ownerId:      owner.id,
      ownerName:    owner.name,
      trn:          owner.trn,
      propNames,
      period,
      vatCollected,
      vatFiled:     parseFloat(vatFiled) || 0,
      ref:          ref.trim(),
      filedAt,
      status:       "Filed",
    };
    addVatReturn(filed);
    if (onExport) onExport(owner, period, cheques, filed);
    onClose();
  };

  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer">
        <div className="drw-hd">
          <div className="drw-t">File VAT Return — {period}</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="drw-bd">
          {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}

          <div style={{ fontSize: 12, color: "var(--tx2)", marginBottom: 14, lineHeight: 1.5 }}>
            <strong>{owner.name}</strong>{owner.trn && ` · TRN ${owner.trn}`}<br />
            Properties: {propNames.join(", ")}<br />
            VAT period: <strong>{period}</strong>
            {cheques.length > 0 && (
              <><br />Cheques included: <strong>{cheques.length}</strong> cleared cheque{cheques.length !== 1 ? "s" : ""}</>
            )}
          </div>

          <div className="form-row">
            <div className="form-lb">VAT Collected (AED)</div>
            <div className="form-in" style={{ background: "var(--sf2)", color: "var(--tx2)", cursor: "default" }}>
              {fmt(vatCollected)}
            </div>
          </div>
          <div className="form-row">
            <div className="form-lb">VAT Filed Amount (AED)</div>
            <input
              className="form-in"
              type="number"
              value={vatFiled}
              onChange={(e) => setVatFiled(e.target.value)}
            />
          </div>
          <div className="form-row">
            <div className="form-lb">Tax Authority Ref. No. *</div>
            <input
              className="form-in"
              placeholder="e.g. FTA-2025-Q1-001234"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
            />
          </div>
          <div className="form-row">
            <div className="form-lb">Filing Date *</div>
            <input
              className="form-in"
              type="date"
              value={filedAt}
              onChange={(e) => setFiledAt(e.target.value)}
            />
          </div>
        </div>

        <div className="drw-ft">
          <button className="btn btn-p" onClick={handleSubmit}>Submit VAT Return</button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </>
  );
}
