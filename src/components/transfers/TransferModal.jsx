import { useState, useRef } from "react";
import { fmt }              from "../../utils/format";
import { Badge }            from "../ui/Badge";
import { validateTransfer } from "../../utils/businessRules";

export function TransferModal({ transfer, onClose, onUpdate }) {
  const [method,        setMethod]        = useState(transfer.method || "bank");
  const [ref,           setRef]           = useState(transfer.ref || "");
  const [note,          setNote]          = useState(transfer.note || "");
  const [relatedPeriod, setRelatedPeriod] = useState(transfer.relatedPeriod || "");
  const [preview,       setPreview]       = useState(null);
  const [error,         setError]         = useState("");
  const fileRef = useRef();

  const handleFile = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = (ev) => setPreview(ev.target.result);
    reader.readAsDataURL(f);
  };

  const confirm = () => {
    const check = validateTransfer({ method, ref, slip: preview });
    if (!check.ok) { setError(check.reason); return; }
    if (relatedPeriod && !/^\d{4}-\d{2}$/.test(relatedPeriod)) {
      setError("Statement period must be in YYYY-MM format (e.g. 2026-01).");
      return;
    }
    onUpdate({ ...transfer, method, ref, note, relatedPeriod: relatedPeriod || undefined, status: "Transferred", slip: preview });
    onClose();
  };

  return (
    <div className="ovl">
      <div className="modal">
        <div className="modal-h">
          <div className="modal-t">Record Transfer</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="modal-bd">
          {error && <div className="al al-r" style={{ marginBottom: 12 }}>{error}</div>}

          <div className="info-row"><span className="info-lb">To</span><span className="info-vl">{transfer.to}</span></div>
          <div className="info-row"><span className="info-lb">Property</span><span className="info-vl">{transfer.prop}</span></div>
          <div className="info-row"><span className="info-lb">Amount</span><span className="info-vl" style={{ fontSize: 16, fontWeight: 800, color: "var(--ac)" }}>{fmt(transfer.amount)}</span></div>
          <div className="info-row" style={{ marginBottom: 14 }}><span className="info-lb">Due Date</span><span className="info-vl">{transfer.due}</span></div>

          {/* Method */}
          <div className="form-row">
            <div className="form-lb">Payment Method</div>
            <div className="rad-row">
              <div className={`rad-btn ${method === "bank" ? "on" : ""}`} onClick={() => setMethod("bank")}>🏦 Bank Transfer</div>
              <div className={`rad-btn ${method === "cheque" ? "on" : ""}`} onClick={() => setMethod("cheque")}>📄 Cheque</div>
            </div>
          </div>

          {/* Reference */}
          <div className="form-row">
            <div className="form-lb">{method === "bank" ? "Transfer Reference" : "Cheque Number"}</div>
            <input
              className="form-in"
              placeholder={method === "bank" ? "Bank ref / IBAN ref" : "Cheque no."}
              value={ref}
              onChange={(e) => setRef(e.target.value)}
            />
          </div>

          {/* Upload */}
          <div className="form-row">
            <div className="form-lb">Upload {method === "bank" ? "Transfer Slip" : "Cheque Photo"}</div>
            <div className="upload-zone" onClick={() => fileRef.current.click()}>
              {preview
                ? <img src={preview} alt="slip" className="upload-preview" />
                : <div style={{ fontSize: 13, color: "var(--tx3)" }}>
                    📎 Click to upload {method === "bank" ? "transfer slip" : "cheque photo"}
                  </div>
              }
            </div>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" style={{ display: "none" }} onChange={handleFile} />
          </div>

          {/* Statement Period */}
          <div className="form-row">
            <div className="form-lb">Statement Period (YYYY-MM)</div>
            <input
              className="form-in"
              placeholder="e.g. 2026-01 — links to owner statement for reconciliation"
              value={relatedPeriod}
              onChange={(e) => setRelatedPeriod(e.target.value)}
            />
          </div>

          {/* Notes */}
          <div className="form-row">
            <div className="form-lb">Notes (optional)</div>
            <input className="form-in" placeholder="Any notes" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>

        <div className="modal-ft">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-p" onClick={confirm}>Confirm Transfer</button>
        </div>
      </div>
    </div>
  );
}
