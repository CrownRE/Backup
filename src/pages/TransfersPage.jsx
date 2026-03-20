import { useState, useMemo }  from "react";
import { useApp }              from "../context/AppContext";
import { Badge }               from "../components/ui/Badge";
import { TransferModal }       from "../components/transfers/TransferModal";
import { fmt }                 from "../utils/format";
import { ROLES }               from "../constants/roles";
import { generateOwnerStatement } from "../utils/statements";

export function TransfersView() {
  const {
    transfers, updateTransfer, role, ownerName,
    cheques, properties, owners, expenses, developmentCharges = [],
  } = useApp();
  const [selected, setSelected] = useState(null);

  // Owners see only transfers involving them (from or to); others see all
  const ownerFullName = role === "owner"
    ? (ownerName || ROLES.find((r) => r.id === role)?.user || "")
    : "";
  // Owners see only their own transfers; empty identity returns nothing (not all transfers)
  const list = role === "owner"
    ? (ownerFullName ? transfers.filter((t) => t.from === ownerFullName || t.to === ownerFullName) : [])
    : transfers;

  // Compute statement net for each transfer that has a relatedPeriod.
  // statementNets[transferId] = { net, variance } — the owner's calculated
  // payout for that month so we can surface over/under-payment.
  const statementNets = useMemo(() => {
    const result = {};
    list.forEach((t) => {
      if (!t.relatedPeriod) return;
      const ownerRec = owners.find((o) => o.name === t.to);
      if (!ownerRec) return;
      const stmt = generateOwnerStatement(ownerRec.id, t.relatedPeriod, {
        properties, cheques, owners, expenses, developmentCharges,
      });
      // Filter to only the property this transfer covers (if propId is set)
      const propStatement = t.propId
        ? stmt.properties.find((p) => p.propertyId === t.propId)
        : null;
      const net = propStatement ? propStatement.ownerShare : stmt.totals.ownerShare;
      result[t.id] = { net, variance: t.amount - net };
    });
    return result;
  }, [list, owners, properties, cheques, expenses, developmentCharges]);

  return (
    <>
      <div className="card">
        <div className="card-h"><span className="card-t">All Transfers</span></div>
        {list.map((t) => {
          const rec = statementNets[t.id];
          const hasVariance = rec && Math.abs(rec.variance) > 1;
          return (
            <div className="tr-it" key={t.id} onClick={() => t.status === "Pending" && setSelected(t)}>
              <div className="tr-ic" style={{ background: t.status === "Transferred" ? "#ECFDF5" : "#FFFBEB" }}>
                {t.status === "Transferred" ? "✅" : "🔄"}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--tx)" }}>{t.from} → {t.to} · {t.prop}</div>
                <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 1 }}>
                  Due {t.due} · {t.method === "bank" ? "Bank Transfer" : "Cheque"}
                  {t.ref && ` · Ref: ${t.ref}`}
                  {t.relatedPeriod && ` · Period: ${t.relatedPeriod}`}
                </div>
                {rec && (
                  <div style={{ fontSize: 10, marginTop: 3, display: "flex", gap: 10 }}>
                    <span style={{ color: "var(--tx3)" }}>Statement net: <strong style={{ color: "var(--tx2)" }}>{fmt(rec.net)}</strong></span>
                    {hasVariance ? (
                      <span style={{ color: "#DC2626", fontWeight: 700 }}>
                        Variance: {rec.variance > 0 ? "+" : ""}{fmt(Math.abs(rec.variance))} {rec.variance > 0 ? "(overpaid)" : "(underpaid)"}
                      </span>
                    ) : (
                      <span style={{ color: "#15803D", fontWeight: 600 }}>✓ Reconciled</span>
                    )}
                  </div>
                )}
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 14, color: hasVariance ? "#DC2626" : "var(--tx)" }}>{fmt(t.amount)}</div>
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
          );
        })}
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
