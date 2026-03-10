import { useState } from "react";
import { fmtTS }    from "../../../utils/format";
import { TODAY }    from "../../../utils/dates";
import { useEscapeKey } from "../../../utils/hooks";

export function GiveNoticeForm({ cheque, currentUser, onClose, onBack, onUpdate }) {
  const [noticeDeadline, setNoticeDeadline] = useState("");
  const [error,          setError]          = useState("");

  useEscapeKey(onBack);

  function handleSave() {
    if (!noticeDeadline) { setError("Follow-up deadline date is required."); return; }
    const ts = fmtTS();
    onUpdate({
      ...cheque,
      status: "Given Notice",
      noticeDeadline,
      history: [...cheque.history, `Notice given to tenant — follow-up deadline: ${noticeDeadline} — by ${currentUser} — ${ts}`],
    });
    onClose();
  }

  return (
    <div style={{ marginTop: 14, padding: 12, background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
      <div className="sect-hd">Give Tenant Notice</div>
      <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8 }}>
        Status moves to "Given Notice". The cheque re-surfaces automatically when the deadline is ≤ 2 days away.
      </div>
      {error && <div className="al al-r" style={{ marginBottom: 8 }}>{error}</div>}
      <div className="form-row">
        <div className="form-lb">Follow-up Deadline</div>
        <input type="date" className="form-in" min={TODAY} value={noticeDeadline} onChange={(e) => setNoticeDeadline(e.target.value)} />
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <button className="btn btn-a" onClick={handleSave} disabled={!noticeDeadline}>✓ Confirm Notice Given</button>
        <button className="btn" onClick={onBack}>Cancel</button>
      </div>
    </div>
  );
}
