import { useState } from "react";
import { useApp }   from "../../context/AppContext";
import { Drawer }   from "../layout/Drawer";

export function NewOwnerDrawer({ owner, onClose }) {
  const { setOwners, updateOwner } = useApp();
  const isEdit = !!owner;

  const [name,           setName]           = useState(owner?.name              || "");
  const [phone,          setPhone]          = useState(owner?.phone             || "");
  const [email,          setEmail]          = useState(owner?.email             || "");
  const [trn,            setTrn]            = useState(owner?.trn              || "");
  const [vatPeriodStart, setVatPeriodStart] = useState(owner?.vatPeriodStart   || 1);
  const [vatSubDays,     setVatSubDays]     = useState(owner?.vatSubmissionDays || 28);
  const [bankName,       setBankName]       = useState(owner?.bankName         || "");
  const [iban,           setIban]           = useState(owner?.iban             || "");
  const [accountNo,      setAccountNo]      = useState(owner?.accountNo        || "");
  const [swift,          setSwift]          = useState(owner?.swift            || "");
  const [error,          setError]          = useState("");

  const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  // Preview: current quarter label + deadline
  const quarterPreview = (() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const m1 = new Date().getMonth() + 1;
    const off = (m1 - vatPeriodStart + 12) % 12;
    const qOff = Math.floor(off / 3) * 3;
    const qStartM1 = ((vatPeriodStart - 1 + qOff) % 12) + 1;
    let qStartY = new Date().getFullYear();
    if (qStartM1 > m1) qStartY -= 1;
    const qKey = `${qStartY}-${String(qStartM1).padStart(2, "0")}`;
    const endM = ((qStartM1 - 1 + 2) % 12) + 1;
    const endY = endM < qStartM1 ? qStartY + 1 : qStartY;
    const due  = new Date(endY, endM, vatSubDays);
    return `${MONTHS[qStartM1-1]} – ${MONTHS[endM-1]} ${endY} · Due ${due.toLocaleDateString("en-GB", { day:"numeric", month:"short", year:"numeric" })}`;
  })();

  const handleSave = () => {
    setError("");
    if (!name.trim()) { setError("Owner name is required."); return; }

    // TRN validation: must be exactly 15 digits if provided (spaces allowed for UX, normalized before save)
    const normalizedTrn = trn.trim().replace(/\s/g, '');
    if (normalizedTrn && !/^\d{15}$/.test(normalizedTrn)) {
      setError("TRN must be exactly 15 digits.");
      return;
    }

    const data = {
      name:              name.trim(),
      phone:             phone.trim(),
      email:             email.trim(),
      trn:               normalizedTrn,
      vatPeriodStart:    parseInt(vatPeriodStart),
      vatSubmissionDays: parseInt(vatSubDays),
      bankName:          bankName.trim(),
      iban:              iban.trim(),
      accountNo:         accountNo.trim(),
      swift:             swift.trim(),
    };

    if (isEdit) {
      updateOwner({ ...owner, ...data });
    } else {
      setOwners((os) => [...os, { id: `own_${crypto.randomUUID()}`, ...data }]);
    }
    onClose();
  };

  return (
    <Drawer
      title={isEdit ? `Edit — ${owner.name}` : "New Owner"}
      onClose={onClose}
      footer={<>
        <button className="btn btn-p" onClick={handleSave}>
          {isEdit ? "Save Changes" : "Add Owner"}
        </button>
        <button className="btn" onClick={onClose}>Cancel</button>
      </>}
    >
          {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}

          <div className="form-row">
            <div className="form-lb">Full Name *</div>
            <input
              className="form-in"
              placeholder="e.g. Khalid Al-Mansoori"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="form-row">
            <div className="form-lb">Phone</div>
            <input
              className="form-in"
              placeholder="+971 50 000 0000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="form-row">
            <div className="form-lb">Email</div>
            <input
              className="form-in"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="form-row">
            <div className="form-lb">TRN (optional)</div>
            <input
              className="form-in"
              placeholder="15-digit Tax Registration Number"
              value={trn}
              onChange={(e) => setTrn(e.target.value)}
            />
          </div>

          {/* ── VAT Period Settings (only shown when TRN is filled) ──────── */}
          {trn.trim() && (
            <div style={{ marginTop: 18, padding: "14px 14px 10px", background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 12 }}>
                VAT Period Settings
              </div>
              <div className="form-row">
                <div className="form-lb">Quarter Starts</div>
                <select
                  className="form-in"
                  value={vatPeriodStart}
                  onChange={(e) => setVatPeriodStart(Number(e.target.value))}
                >
                  {MONTHS.map((m, i) => (
                    <option key={i + 1} value={i + 1}>{m} (month {i + 1})</option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <div className="form-lb">Submission Deadline</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    className="form-in"
                    type="number"
                    min={1}
                    max={60}
                    value={vatSubDays}
                    onChange={(e) => setVatSubDays(Number(e.target.value))}
                    style={{ width: 70 }}
                  />
                  <span style={{ fontSize: 11, color: "var(--tx3)" }}>days after quarter end</span>
                </div>
              </div>
              <div style={{ fontSize: 11, color: "#D97706", marginTop: 6, fontWeight: 600 }}>
                Current quarter: {quarterPreview}
              </div>
            </div>
          )}

      {/* ── Bank Account ──────────────────────────────────────────────────── */}
      <div style={{ marginTop: 18, padding: "14px 14px 10px", background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 12 }}>
          Bank Account
        </div>
        <div className="form-row">
          <div className="form-lb">Bank Name</div>
          <input className="form-in" placeholder="e.g. Commercial Bank of Dubai"
            value={bankName} onChange={(e) => setBankName(e.target.value)} />
        </div>
        <div className="form-row">
          <div className="form-lb">IBAN</div>
          <input className="form-in" placeholder="AE00 0000 0000 0000 0000 000"
            value={iban} onChange={(e) => setIban(e.target.value)} />
        </div>
        <div className="form-row">
          <div className="form-lb">Account No. (optional)</div>
          <input className="form-in" placeholder="Account number"
            value={accountNo} onChange={(e) => setAccountNo(e.target.value)} />
        </div>
        <div className="form-row">
          <div className="form-lb">SWIFT / BIC (optional)</div>
          <input className="form-in" placeholder="e.g. CBDUAEADXXX"
            value={swift} onChange={(e) => setSwift(e.target.value)} />
        </div>
      </div>

      {!owner?.isCompany && (
        <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 10 }}>
          {isEdit
            ? "Property ownership stakes are managed per-property in the Properties page."
            : "Once added, assign this owner to properties via the Properties page."}
        </div>
      )}
    </Drawer>
  );
}
