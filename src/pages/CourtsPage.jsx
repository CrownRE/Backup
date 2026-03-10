import { useState }  from "react";
import { Badge }     from "../components/ui/Badge";
import { fmt }       from "../utils/format";
import { TODAY }     from "../utils/dates";
import { fmtTS }     from "../utils/format";
import { useApp }    from "../context/AppContext";

export function CourtsPage() {
  const { role, courts, updateCourt, addTask } = useApp();
  const [extending, setExtending] = useState({}); // { [id]: days string }

  if (!["admin", "manager"].includes(role)) {
    return (
      <div className="card" style={{ padding: 32, textAlign: "center", color: "var(--tx3)" }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>⚖️</div>
        <div style={{ fontSize: 15, fontWeight: 700, color: "var(--tx)", marginBottom: 6 }}>Access Restricted</div>
        <div style={{ fontSize: 13 }}>Court case details are only visible to Admin and Manager roles.</div>
      </div>
    );
  }

  const handleFile = (c) => {
    updateCourt({
      ...c,
      status: "Filed",
      filedDate: TODAY,
      notes: `Filed with RDSC on ${TODAY}.`,
    });
    addTask({
      id:         `court_filed_${c.id}_${crypto.randomUUID().slice(0, 8)}`,
      key:        `court_filed_${c.id}`,
      text:       `Court case filed: ${c.tenant} (${c.unit}) — ${fmt(c.claimAED)} claim submitted to RDSC on ${TODAY}.`,
      pri:        "High",
      nav:        "courts",
      targetRole: "admin",
      done:       false,
    });
  };

  const handleExtend = (c) => {
    const days = parseInt(extending[c.id]) || 7;
    const newDate = new Date(c.canFile);
    newDate.setDate(newDate.getDate() + days);
    const newCanFile = newDate.toISOString().split("T")[0];
    updateCourt({
      ...c,
      canFile: newCanFile,
      notes: `Extension granted ${TODAY} — new filing date: ${newCanFile}.`,
    });
    setExtending((e) => ({ ...e, [c.id]: "" }));
  };

  const canAct = ["admin", "manager"].includes(role);

  return (
    <>
      <div className="ph">
        <div className="ph-t">Court Cases — RDSC</div>
        <div className="ph-s">Rental Disputes Settlement Centre · Sharjah</div>
      </div>

      {courts.map((c) => {
        const isFileable = c.status === "Notice Sent" && c.canFile <= TODAY;
        const isFiled    = c.status === "Filed";
        return (
          <div className="card" key={c.id} style={{ marginBottom: 12, border: isFiled ? "1px solid #A7F3D0" : isFileable ? "1px solid #FCA5A5" : undefined }}>
            <div className="card-h" style={{ background: isFiled ? "#ECFDF5" : isFileable ? "#FEF2F2" : undefined }}>
              <div>
                <span className="card-t" style={{ color: isFiled ? "#065F46" : isFileable ? "#991B1B" : undefined }}>
                  {c.tenant} — {c.type}
                </span>
                <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>{c.unit} · {c.property}</div>
              </div>
              <Badge s={c.status} />
            </div>

            <div style={{ padding: "10px 14px" }}>
              <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 10, color: "var(--tx3)", fontWeight: 600, textTransform: "uppercase" }}>Claim Amount</div>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{fmt(c.claimAED)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: "var(--tx3)", fontWeight: 600, textTransform: "uppercase" }}>Notice Sent</div>
                  <div style={{ fontSize: 13 }}>{c.noticeSent}</div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: "var(--tx3)", fontWeight: 600, textTransform: "uppercase" }}>
                    {isFiled ? "Filed On" : "Eligible to File"}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: isFileable ? "#DC2626" : undefined }}>
                    {isFiled ? c.filedDate : c.canFile}
                    {isFileable && !isFiled && " ← Today"}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 12, color: "var(--tx3)", marginBottom: 10 }}>{c.notes}</div>

              {canAct && !isFiled && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {isFileable && (
                    <button
                      className="btn btn-g"
                      style={{ fontSize: 11 }}
                      onClick={() => handleFile(c)}
                    >
                      ✓ File with RDSC
                    </button>
                  )}
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <input
                      className="form-in"
                      type="number"
                      min="1"
                      max="30"
                      placeholder="Days"
                      value={extending[c.id] || ""}
                      onChange={(e) => setExtending((ex) => ({ ...ex, [c.id]: e.target.value }))}
                      style={{ width: 70, fontSize: 11 }}
                    />
                    <button
                      className="btn btn-a"
                      style={{ fontSize: 11 }}
                      onClick={() => handleExtend(c)}
                    >
                      Grant Extension
                    </button>
                  </div>
                </div>
              )}

              {isFiled && (
                <div style={{ fontSize: 11, color: "#065F46", fontWeight: 600 }}>
                  Filed with RDSC on {c.filedDate} — awaiting hearing date.
                </div>
              )}
            </div>
          </div>
        );
      })}

      {courts.length === 0 && (
        <div className="al al-b">No active court cases.</div>
      )}
    </>
  );
}
