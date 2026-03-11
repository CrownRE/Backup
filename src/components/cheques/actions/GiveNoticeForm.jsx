import { useState } from "react";
import { fmtTS }    from "../../../utils/format";
import { TODAY }    from "../../../utils/dates";
import { ActionFormShell } from "../ActionFormShell";

export function GiveNoticeForm({ cheque, currentUser, onClose, onBack, onUpdate }) {
  const [noticeDeadline, setNoticeDeadline] = useState("");
  const [error,          setError]          = useState("");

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
    <ActionFormShell
      title="Give Tenant Notice"
      error={error}
      onBack={onBack}
      saveButton={<button className="btn btn-a" onClick={handleSave} disabled={!noticeDeadline}>✓ Confirm Notice Given</button>}
    >
      <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8 }}>
        Status moves to "Given Notice". The cheque re-surfaces automatically when the deadline is ≤ 2 days away.
      </div>
      <div className="form-row">
        <div className="form-lb">Follow-up Deadline</div>
        <input type="date" className="form-in" min={TODAY} value={noticeDeadline} onChange={(e) => setNoticeDeadline(e.target.value)} />
      </div>
    </ActionFormShell>
  );
}
