import { useState, useEffect } from "react";
import { useApp }   from "../../context/AppContext";
import { fmtDate }  from "../../utils/format";
import { TODAY, addDays, addYears, daysUntil } from "../../utils/dates";
import { useEscapeKey } from "../../utils/hooks";

function buildTemplate(tenant, contract, newRent, dues, extraNotes, type, originalNoticeDate) {
  const curr     = contract.rent;
  const proposed = parseInt(newRent) || curr;
  const newStart = addDays(contract.leaseEnd, 1);
  const newEnd   = addYears(contract.leaseEnd, 1);
  const duesNum  = parseFloat(dues) || 0;
  const daysLeft = daysUntil(contract.leaseEnd);
  const isReminder = type === "reminder";

  const lines = [];
  lines.push(`Date: ${fmtDate(TODAY)}`);
  lines.push(``);
  lines.push(`To:`);
  lines.push(`${tenant.name}`);
  lines.push(`${contract.unit}, ${contract.prop}`);
  lines.push(``);

  if (isReminder) {
    lines.push(`Subject: Lease Renewal Reminder — ${contract.unit}, ${contract.prop}`);
    lines.push(``);
    lines.push(`Dear ${tenant.name},`);
    lines.push(``);
    lines.push(`This is a follow-up to our renewal notice${originalNoticeDate ? ` dated ${fmtDate(originalNoticeDate)}` : ""}. We kindly remind you that your lease for Unit ${contract.unit} at ${contract.prop} is scheduled to expire on ${fmtDate(contract.leaseEnd)}, ${daysLeft} day(s) from today.`);
    lines.push(``);
    lines.push(`We have yet to receive your confirmation of renewal. The proposed terms remain as follows:`);
  } else {
    lines.push(`Subject: Lease Renewal Notice — ${contract.unit}, ${contract.prop}`);
    lines.push(``);
    lines.push(`Dear ${tenant.name},`);
    lines.push(``);
    lines.push(`We hope this message finds you well. This notice is to inform you that your current lease agreement for Unit ${contract.unit} at ${contract.prop} is scheduled to expire on ${fmtDate(contract.leaseEnd)}, ${daysLeft} day(s) from today.`);
    lines.push(``);
    lines.push(`We would like to invite you to renew your tenancy under the following terms:`);
  }

  lines.push(``);
  lines.push(`  Current Annual Rent:   AED ${curr.toLocaleString("en-AE")}`);
  lines.push(`  Proposed Annual Rent:  AED ${proposed.toLocaleString("en-AE")}`);
  lines.push(`  New Lease Period:      ${fmtDate(newStart)} to ${fmtDate(newEnd)}`);
  lines.push(``);

  if (duesNum > 0) {
    lines.push(`Outstanding Balance:`);
    lines.push(`  A balance of AED ${duesNum.toLocaleString("en-AE")} remains outstanding on your account.`);
    lines.push(`  Kindly ensure this is settled in full prior to or upon signing the renewal agreement.`);
    lines.push(``);
  }

  if (extraNotes.trim()) {
    lines.push(`Additional Notes:`);
    lines.push(`  ${extraNotes.trim()}`);
    lines.push(``);
  }

  if (isReminder) {
    lines.push(`Please contact our leasing office at your earliest convenience to confirm your intention to renew.`);
  } else {
    lines.push(`Please contact our leasing office within 7 days of receiving this notice to confirm your intention to renew and arrange for signing of the new lease agreement.`);
  }

  lines.push(``);
  lines.push(`We value your continued tenancy and look forward to hearing from you.`);
  lines.push(``);
  lines.push(`Warm regards,`);
  lines.push(`Property Management Office`);
  lines.push(`${contract.prop}`);

  return lines.join("\n");
}

export function RenewalNoticeDrawer({ tenant, contract, type = "renewal", onClose }) {
  const { updateContract, addNotice } = useApp();
  useEscapeKey(onClose);
  const isReminder = type === "reminder";

  const originalNoticeDate = (() => {
    const entry = [...(contract.history || [])].reverse().find((h) => h.startsWith("Renewal notice sent"));
    return entry ? entry.replace("Renewal notice sent — ", "") : null;
  })();

  const [newRent,    setNewRent]    = useState(String(contract.rent));
  const [dues,       setDues]       = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [noticeBody, setNoticeBody] = useState(
    () => buildTemplate(tenant, contract, String(contract.rent), "", "", type, originalNoticeDate)
  );
  const [manualEdit, setManualEdit] = useState(false);

  useEffect(() => {
    if (!manualEdit) {
      setNoticeBody(buildTemplate(tenant, contract, newRent, dues, extraNotes, type, originalNoticeDate));
    }
  }, [newRent, dues, extraNotes, manualEdit, tenant, contract, type, originalNoticeDate]);

  const proposed = parseInt(newRent) || contract.rent;
  const diff     = proposed - contract.rent;
  const diffPct  = contract.rent > 0 ? ((diff / contract.rent) * 100).toFixed(1) : "0.0";

  const handleSend = () => {
    const historyEntry = isReminder
      ? `Renewal reminder sent — ${TODAY}`
      : `Renewal notice sent — ${TODAY}`;

    updateContract({ ...contract, history: [...(contract.history || []), historyEntry] });
    addNotice({
      id:         `notice_${crypto.randomUUID()}`,
      tenantId:   tenant.id,
      contractId: contract.id,
      tenantName: tenant.name,
      unit:       contract.unit,
      prop:       contract.prop,
      sentAt:     TODAY,
      type,
      body:       noticeBody,
    });
    onClose();
  };

  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer" style={{ width: 580, maxWidth: "95vw" }}>
        <div className="drw-hd">
          <div className="drw-t">
            {isReminder ? "Renewal Reminder" : "Renewal Notice"} — {tenant.name}
          </div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="drw-bd">
          <div className="sect-hd">Notice Details</div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
            <div>
              <div className="form-lb">Current Rent (AED/yr)</div>
              <div className="form-in" style={{ background: "var(--sf2)", color: "var(--tx3)", cursor: "default" }}>
                {contract.rent.toLocaleString("en-AE")}
              </div>
            </div>
            <div>
              <div className="form-lb">Proposed New Rent (AED/yr)</div>
              <input
                className="form-in"
                type="number"
                value={newRent}
                onChange={(e) => { setManualEdit(false); setNewRent(e.target.value); }}
              />
            </div>
          </div>

          {diff !== 0 && (
            <div style={{
              fontSize: 11, marginBottom: 10, padding: "5px 10px", borderRadius: 6, fontWeight: 700,
              background: diff > 0 ? "#FFF7ED" : "#F0FDF4",
              color:      diff > 0 ? "#C2410C" : "#15803D",
            }}>
              {diff > 0 ? `▲ +${diffPct}%` : `▼ ${diffPct}%`} — AED {Math.abs(diff).toLocaleString("en-AE")} / yr
              <span style={{ fontWeight: 400, fontSize: 10, marginLeft: 6, opacity: 0.8 }}>
                for your reference only — not included in the letter
              </span>
            </div>
          )}

          <div className="form-row">
            <div className="form-lb">Outstanding Dues (AED) — optional</div>
            <input
              className="form-in"
              type="number"
              placeholder="e.g. 5000"
              value={dues}
              onChange={(e) => { setManualEdit(false); setDues(e.target.value); }}
            />
          </div>

          <div className="form-row">
            <div className="form-lb">Additional Notes — optional</div>
            <textarea
              className="form-in"
              rows={2}
              placeholder="e.g. Please contact us to arrange the signing appointment…"
              value={extraNotes}
              onChange={(e) => { setManualEdit(false); setExtraNotes(e.target.value); }}
              style={{ resize: "vertical" }}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 16, marginBottom: 4 }}>
            <div className="sect-hd" style={{ margin: 0 }}>Notice Letter</div>
            {manualEdit && (
              <button
                className="btn"
                style={{ fontSize: 10 }}
                onClick={() => {
                  setManualEdit(false);
                  setNoticeBody(buildTemplate(tenant, contract, newRent, dues, extraNotes, type, originalNoticeDate));
                }}
              >
                ↺ Reset from fields
              </button>
            )}
          </div>
          <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 6 }}>
            Review and edit the letter below before approving.
          </div>
          <textarea
            value={noticeBody}
            onChange={(e) => { setManualEdit(true); setNoticeBody(e.target.value); }}
            style={{
              width: "100%", minHeight: 360, fontFamily: "monospace", fontSize: 12,
              lineHeight: 1.65, padding: 12, borderRadius: 8,
              border: "1px solid var(--bd)", background: "var(--sf)",
              color: "var(--tx)", resize: "vertical", boxSizing: "border-box",
            }}
          />
        </div>

        <div className="drw-ft">
          <button className="btn btn-p" onClick={handleSend}>
            {isReminder ? "Approve & Send Reminder" : "Approve & Send Notice"}
          </button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </>
  );
}
