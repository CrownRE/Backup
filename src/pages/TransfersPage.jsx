import { useState }        from "react";
import { useApp }          from "../context/AppContext";
import { Badge }           from "../components/ui/Badge";
import { TransferModal }   from "../components/transfers/TransferModal";
import { fmt }             from "../utils/format";
import { ROLES }           from "../constants/roles";

export function TransfersView() {
  const { transfers, updateTransfer, role, ownerName } = useApp();
  const [selected, setSelected] = useState(null);

  // Owners see only transfers involving them (from or to); others see all
  const ownerFullName = role === "owner"
    ? (ownerName || ROLES.find((r) => r.id === role)?.user || "")
    : "";
  const list = role === "owner" && ownerFullName
    ? transfers.filter((t) => t.from === ownerFullName || t.to === ownerFullName)
    : transfers;

  return (
    <>
      <div className="card">
        <div className="card-h"><span className="card-t">All Transfers</span></div>
        {list.map((t) => (
          <div className="tr-it" key={t.id} onClick={() => t.status === "Pending" && setSelected(t)}>
            <div className="tr-ic" style={{ background: t.status === "Transferred" ? "#ECFDF5" : "#FFFBEB" }}>
              {t.status === "Transferred" ? "✅" : "🔄"}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--tx)" }}>{t.from} → {t.to} · {t.prop}</div>
              <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 1 }}>
                Due {t.due} · {t.method === "bank" ? "Bank Transfer" : "Cheque"}
                {t.ref && ` · Ref: ${t.ref}`}
              </div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 14, color: "var(--tx)" }}>{fmt(t.amount)}</div>
              <Badge s={t.status === "Transferred" ? "Transferred" : "Pending"} />
            </div>
            {t.status === "Pending" && (
              <button
                className="btn btn-p"
                style={{ marginLeft: 8 }}
                onClick={(e) => { e.stopPropagation(); setSelected(t); }}
              >
                Record
              </button>
            )}
          </div>
        ))}
      </div>

      {selected && (
        <TransferModal
          transfer={selected}
          onClose={() => setSelected(null)}
          onUpdate={(updated) => { updateTransfer(updated); setSelected(null); }}
        />
      )}
    </>
  );
}

export function TransfersPage() {
  return (
    <>
      <div className="ph">
        <div className="ph-t">Transfers</div>
        <div className="ph-s">Owner income distributions · Click Pending to record</div>
      </div>
      <TransfersView />
    </>
  );
}
