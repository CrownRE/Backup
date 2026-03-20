import { useState, useMemo }  from "react";
import { useApp }             from "../context/AppContext";
import { useNav }             from "../context/AppContext";
import { TasksWidget }        from "../components/tasks/TasksWidget";
import { StatCard, Badge }    from "../components/ui/Badge";
import { fmt, pct, fmtTS, fmtDate } from "../utils/format";
import { filterPropertiesForOwner, getOwnerStake } from "../utils/businessRules";
import { ROLES }              from "../constants/roles";

export function OwnerDashboard() {
  const { transfers, cheques, role, properties, updateCheque, addTask, ownerName } = useApp();
  const { setNav } = useNav();

  // ── Owner identity — uses the Topbar-selected owner name (ownerName),
  //    falls back to the role's default user for single-owner setups.
  const currentRoleData = ROLES.find((r) => r.id === role);
  const OWNER_NAME      = ownerName || currentRoleData?.user || "";

  const { myProps, myT, pending, myVal, clearedIncome, pendingClearance, awaitingConfirmation, awaitingAmount } = useMemo(() => {
    const myProps    = filterPropertiesForOwner(properties, OWNER_NAME);
    const propNames  = new Set(myProps.map((p) => p.name));
    const myT        = transfers.filter((t) => t.from === OWNER_NAME);
    const pending    = myT.filter((t) => t.status === "Pending");
    const myVal      = myProps.reduce((s, p) => s + p.value * (getOwnerStake(p, OWNER_NAME) / 100), 0);
    const myCheques  = cheques.filter((c) => propNames.has(c.prop));

    const clearedIncome = myCheques
      .filter((c) => c.status === "Cleared")
      .reduce((s, c) => {
        const prop  = myProps.find((p) => p.name === c.prop);
        const stake = prop ? getOwnerStake(prop, OWNER_NAME) / 100 : 0;
        return s + c.amount * stake;
      }, 0);

    const pendingClearance = myCheques
      .filter((c) => ["Deposited", "Pending Verification"].includes(c.status))
      .reduce((s, c) => {
        const prop  = myProps.find((p) => p.name === c.prop);
        const stake = prop ? getOwnerStake(prop, OWNER_NAME) / 100 : 0;
        return s + c.amount * stake;
      }, 0);

    const awaitingConfirmation = cheques.filter(
      (c) => c.status === "Verified" && propNames.has(c.prop)
    );

    // M1: sum Verified cheques (awaiting confirmation) weighted by ownership stake
    const awaitingAmount = awaitingConfirmation.reduce((s, c) => {
      const prop  = myProps.find((p) => p.name === c.prop);
      const stake = prop ? getOwnerStake(prop, OWNER_NAME) / 100 : 0;
      return s + c.amount * stake;
    }, 0);

    return { myProps, myT, pending, myVal, clearedIncome, pendingClearance, awaitingConfirmation, awaitingAmount };
  }, [properties, transfers, cheques, OWNER_NAME]);

  // ── Dispute state (per cheque id) ─────────────────────────────────────
  const [disputeNotes, setDisputeNotes] = useState({});
  const [disputeOpen,  setDisputeOpen]  = useState({});

  const handleConfirm = (cheque) => {
    updateCheque({
      ...cheque,
      status:  "Cleared",
      history: [...cheque.history, `Confirmed by ${OWNER_NAME} — ${fmtTS()}`],
    });
  };

  const handleDispute = (cheque) => {
    const note = (disputeNotes[cheque.id] || "").trim();
    if (!note) return;
    updateCheque({
      ...cheque,
      history: [...cheque.history, `Disputed by ${OWNER_NAME} — "${note}" — ${fmtTS()}`],
    });
    addTask({
      id:         `dispute_${cheque.id}_${crypto.randomUUID().slice(0, 8)}`,
      key:        `dispute_${cheque.id}`,
      text:       `Owner ${OWNER_NAME} disputed ${cheque.no} (${cheque.tenant}, ${fmt(cheque.amount)}): "${note}"`,
      pri:        "High",
      nav:        "collections",
      targetRole: "admin",
      done:       false,
    });
    setDisputeOpen((d)  => ({ ...d, [cheque.id]: false }));
    setDisputeNotes((n) => ({ ...n, [cheque.id]: "" }));
  };

  return (
    <>
      <div className="ph">
        <div className="ph-t">My Portfolio</div>
        <div className="ph-s">{OWNER_NAME || "Select an owner above"} · View-only access · {myProps.length} properties</div>
      </div>

      <TasksWidget role={role} />

      {!OWNER_NAME && (
        <div className="al al-b" style={{ marginBottom: 14 }}>
          Select your owner identity from the dropdown in the top bar to view your portfolio.
        </div>
      )}

      <div className="sg">
        <StatCard icon="💰" iconBg="#EEF2FF" label="My Asset Value"     value={fmt(myVal)}            sub="Ownership-weighted" />
        <StatCard icon="🔄" iconBg="#FEF2F2" label="Transfers to Send"  value={pending.length}        sub={fmt(pending.reduce((s, t) => s + t.amount, 0))} />
        <StatCard icon="✅" iconBg="#ECFDF5" label="Income (Cleared)"   value={fmt(clearedIncome)}    sub="Your ownership share" />
        <StatCard icon="⏳" iconBg="#FFFBEB" label="Pending Clearance"  value={fmt(pendingClearance)} sub="Awaiting manager verify" />
        {awaitingAmount > 0 && <StatCard icon="⏱" iconBg="#FEF3C7" label="Awaiting Confirmation" value={fmt(awaitingAmount)} sub="Verify in section below" />}
      </div>

      {/* ── Payments Awaiting Confirmation ────────────────────────────── */}
      {awaitingConfirmation.length > 0 ? (
        <div className="card card-success" style={{ marginBottom: 14 }}>
          <div className="card-h card-success-hd">
            <span className="card-t card-success-t">
              Payments Awaiting Your Confirmation ({awaitingConfirmation.length})
            </span>
          </div>
          <div style={{ padding: "8px 14px 14px" }}>
            <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 10 }}>
              These payments have been verified by the manager and are awaiting your final confirmation that funds were received.
            </div>
            {awaitingConfirmation.map((cheque) => {
              const isDisputed = cheque.history.some((h) => h.includes("Disputed by"));
              return (
                <div key={cheque.id} style={{
                  border: "1px solid var(--bd)", borderRadius: 8,
                  padding: "10px 12px", marginBottom: 8, background: "var(--sf2)",
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13, color: "var(--tx)" }}>
                        {cheque.tenant} · {cheque.unit}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 2 }}>
                        {cheque.prop} · {cheque.no} · Due {fmtDate(cheque.due)}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontWeight: 800, fontSize: 14, color: "var(--tx)" }}>{fmt(cheque.amount)}</div>
                      {isDisputed && <span className="chip chip-amber" style={{ marginLeft: 0, marginTop: 3 }}>Disputed</span>}
                    </div>
                  </div>

                  {!isDisputed ? (
                    <>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button className="btn btn-g" style={{ fontSize: 11 }} onClick={() => handleConfirm(cheque)}>
                          ✓ Confirm Receipt
                        </button>
                        <button
                          className="btn btn-a"
                          style={{ fontSize: 11 }}
                          onClick={() => setDisputeOpen((d) => ({ ...d, [cheque.id]: !d[cheque.id] }))}
                        >
                          {disputeOpen[cheque.id] ? "Cancel" : "Dispute"}
                        </button>
                      </div>
                      {disputeOpen[cheque.id] && (
                        <div style={{ marginTop: 8 }}>
                          <input
                            className="form-in"
                            placeholder="Describe the issue (e.g. amount mismatch, not received)…"
                            value={disputeNotes[cheque.id] || ""}
                            onChange={(e) => setDisputeNotes((n) => ({ ...n, [cheque.id]: e.target.value }))}
                            style={{ marginBottom: 6 }}
                          />
                          <button
                            className="btn btn-d"
                            style={{ fontSize: 11 }}
                            onClick={() => handleDispute(cheque)}
                            disabled={!(disputeNotes[cheque.id] || "").trim()}
                          >
                            Submit Dispute
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div style={{ fontSize: 11, color: "var(--tx3)" }}>
                      Your dispute has been recorded and flagged for admin review.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="al al-b" style={{ marginBottom: 14 }}>
          No payments awaiting confirmation — all verified payments have been confirmed.
        </div>
      )}

      {/* Properties */}
      <div className="card">
        <div className="card-h"><span className="card-t">My Properties</span></div>
        <div className="pg" style={{ margin: 0, padding: 14 }}>
          {myProps.map((p) => {
            const stakePct = getOwnerStake(p, OWNER_NAME);
            return (
              <div className="pc" key={p.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: "var(--ac)", background: "var(--acb)", padding: "2px 8px", borderRadius: 20 }}>{stakePct}% stake</span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: "#15803D" }}>+{fmt(p.value * stakePct / 100)}</span>
                </div>
                <div className="p-nm">{p.name}</div>
                <div className="p-ar">📍 {p.area}</div>
                <div className="o-row"><span>Occupancy</span><span style={{ fontWeight: 800, color: "var(--tx)" }}>{pct(p.occupied, p.units)}%</span></div>
                <div className="o-bar"><div className="o-fill" style={{ width: pct(p.occupied, p.units) + "%" }} /></div>
                <div style={{ fontSize: 10, color: "var(--tx3)" }}>{p.bank}</div>
                {(() => {
                  const ownerEntry = p.owners?.find((o) => o.name === OWNER_NAME);
                  return ownerEntry?.revenueStartDate ? (
                    <div style={{ fontSize: 9, color: "var(--tx3)", marginTop: 3 }}>
                      Revenue eligible from {fmtDate(ownerEntry.revenueStartDate)}
                    </div>
                  ) : null;
                })()}
              </div>
            );
          })}
        </div>
      </div>

      {/* Transfers preview */}
      <div className="card">
        <div className="card-h">
          <span className="card-t">Transfers</span>
          <span className="card-a" onClick={() => setNav("transfers")}>Record transfer →</span>
        </div>
        {myT.map((t) => (
          <div className="tr-it" key={t.id} onClick={() => setNav("transfers")}>
            <div className="tr-ic" style={{ background: t.status === "Transferred" ? "#ECFDF5" : "#FFFBEB" }}>
              {t.status === "Transferred" ? "✅" : "🔄"}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--tx)" }}>To {t.to} · {t.prop}</div>
              <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 1 }}>Due {t.due} · {t.method === "bank" ? "Bank Transfer" : "Cheque"}</div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 13, color: "var(--tx)" }}>{fmt(t.amount)}</div>
              <Badge s={t.status === "Transferred" ? "Transferred" : "Pending"} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
