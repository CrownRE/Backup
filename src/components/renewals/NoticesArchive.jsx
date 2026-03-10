import { useState } from "react";
import { useApp }   from "../../context/AppContext";

function NoticeModal({ notice, onClose }) {
  return (
    <>
      <div className="ovl" style={{ zIndex: 65 }} onClick={onClose} />
      <div className="drawer" style={{ width: 580, maxWidth: "95vw", zIndex: 70 }}>
        <div className="drw-hd">
          <div className="drw-t">
            {notice.type === "reminder" ? "Renewal Reminder" : "Renewal Notice"} — {notice.tenantName}
          </div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="drw-bd">
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 12 }}>
            <span style={{ fontSize: 11, color: "var(--tx3)" }}>
              {notice.unit} · {notice.prop}
            </span>
            <span style={{ fontSize: 11, color: "var(--tx3)" }}>·</span>
            <span style={{ fontSize: 11, color: "var(--tx3)" }}>Sent {notice.sentAt}</span>
            <span style={{
              fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 4,
              background: notice.type === "reminder" ? "#FFF7ED" : "#F0FDF4",
              color:      notice.type === "reminder" ? "#C2410C"  : "#15803D",
            }}>
              {notice.type === "reminder" ? "Reminder" : "Notice"}
            </span>
          </div>
          <textarea
            readOnly
            value={notice.body}
            style={{
              width: "100%", minHeight: 420, fontFamily: "monospace", fontSize: 12,
              lineHeight: 1.65, padding: 12, borderRadius: 8,
              border: "1px solid var(--bd)", background: "var(--sf2)",
              color: "var(--tx)", resize: "vertical", boxSizing: "border-box",
            }}
          />
        </div>
        <div className="drw-ft">
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </>
  );
}

export function NoticesArchive() {
  const { notices } = useApp();
  const [viewNotice, setViewNotice] = useState(null);

  if (notices.length === 0) return null;

  return (
    <div className="card" style={{ marginTop: 12 }}>
      <div className="card-h">
        <span className="card-t">Sent Notices ({notices.length})</span>
        <span style={{ fontSize: 11, color: "var(--tx3)" }}>click View to read the full letter</span>
      </div>
      <div style={{ padding: "0 14px 14px", display: "grid", gap: 4 }}>
        {notices.map((n) => (
          <div key={n.id} style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "8px 10px", borderRadius: 8,
            background: "var(--sf2)", border: "1px solid var(--bd)",
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 12, color: "var(--tx)" }}>{n.tenantName}</div>
              <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 1 }}>{n.unit} · {n.prop}</div>
            </div>
            <span style={{ fontSize: 11, color: "var(--tx3)", flexShrink: 0 }}>{n.sentAt}</span>
            <span style={{
              fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 4, flexShrink: 0,
              background: n.type === "reminder" ? "#FFF7ED" : "#F0FDF4",
              color:      n.type === "reminder" ? "#C2410C"  : "#15803D",
            }}>
              {n.type === "reminder" ? "Reminder" : "Notice"}
            </span>
            <button
              className="btn"
              style={{ fontSize: 10, padding: "3px 10px", flexShrink: 0 }}
              onClick={() => setViewNotice(n)}
            >
              View
            </button>
          </div>
        ))}
      </div>

      {viewNotice && <NoticeModal notice={viewNotice} onClose={() => setViewNotice(null)} />}
    </div>
  );
}
