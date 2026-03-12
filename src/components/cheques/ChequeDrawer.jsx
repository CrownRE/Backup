import { useState } from "react";
import { Badge }      from "../ui/Badge";
import { fmt, fmtTS } from "../../utils/format";
import { TODAY }      from "../../utils/dates";
import { useEscapeKey } from "../../utils/hooks";
import { ROLES }      from "../../constants/roles";
import { useApp }     from "../../context/AppContext";
import { buildChequeHierarchy } from "../../utils/cheques";
import { AmendForm }       from "./actions/AmendForm";
import { CashSwapForm }    from "./actions/CashSwapForm";
import { GiveNoticeForm }  from "./actions/GiveNoticeForm";
import { ReplacementForm } from "./actions/ReplacementForm";
import { PartialForm }     from "./actions/PartialForm";
import {
  can,
  canWaivePenalty,
  canTransition,
  applyBounceReturn,
  hasConflict,
  getBankRep,
  isOverdue,
  BOUNCE_FEE,
} from "../../utils/businessRules";

function ordinal(n) {
  const s = ["th","st","nd","rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// ── Message templates (UAE property management style) ──────────────
function buildWhatsApp(cheque, returnReason, tenantName) {
  const outstanding = cheque.amount + (cheque.penalty || BOUNCE_FEE);
  return (
    `Dear ${tenantName},\n\n` +
    `We wish to notify you that your cheque no. ${cheque.no} for AED ${cheque.amount.toLocaleString()} ` +
    `due ${cheque.due} has been returned by ${cheque.bank} ` +
    `due to: ${returnReason || "bank return"}.\n\n` +
    `Outstanding: AED ${outstanding.toLocaleString()} (includes AED 500 bounce fee)\n\n` +
    `Kindly settle within 5 business days to avoid legal proceedings under UAE Rental Law.\n\n` +
    `Regards,\nCrown Real Estate Sharjah`
  );
}

function buildEmail(cheque, returnReason, tenantName) {
  const outstanding = cheque.amount + (cheque.penalty || BOUNCE_FEE);
  return (
    `Subject: Returned Cheque Notice — ${cheque.no} — ${tenantName}\n\n` +
    `Dear ${tenantName},\n\n` +
    `This is to inform you that cheque no. ${cheque.no} for AED ${cheque.amount.toLocaleString()}, ` +
    `due ${cheque.due}, issued for ${cheque.unit} at ${cheque.prop} has been returned by ${cheque.bank}.\n\n` +
    `Return reason: ${returnReason || "bank return"}\n` +
    `Outstanding: AED ${outstanding.toLocaleString()} (includes AED 500 bounce fee)\n\n` +
    `Please arrange payment within 5 business days. Failure to settle may result in RDSC legal proceedings.\n\n` +
    `Regards,\nCrown Real Estate Sharjah`
  );
}

// Build the 3 auto-tasks created when a cheque bounces
function buildBounceTasks(cheque, note, bounceCount) {
  const base = `${cheque.tenant} (${cheque.unit}) — ${cheque.no}`;
  const rep   = getBankRep(cheque.bank);
  const ts    = crypto.randomUUID().slice(0, 8);

  return [
    // Task 1 — Leasing: notify the tenant within 24h
    {
      // key deduplicates: if same cheque already has a pending task for this role, skip it
      id:         `bounce_leasing_${cheque.id}_${ts}`,
      key:        `bounce_${cheque.id}_leasing`,
      text:       `Notify ${base} bounced: "${note}". Contact tenant within 24h.`,
      pri:        "Urgent",
      nav:        "collections",
      targetRole: "leasing",
      done:       false,
    },
    // Task 2 — Owner: informed of income loss on their property
    {
      id:         `bounce_owner_${cheque.id}_${ts}`,
      key:        `bounce_${cheque.id}_owner`,
      text:       `Cheque returned: ${base} · ${cheque.prop} · AED ${cheque.amount.toLocaleString()} — bounce #${bounceCount}.`,
      pri:        "Urgent",
      nav:        "cheques",
      targetRole: "owner",
      done:       false,
    },
    // Task 3 — Bank representative: handle return with the bank
    {
      id:         `bounce_rep_${cheque.id}_${ts}`,
      key:        `bounce_${cheque.id}_rep`,
      text:       `Handle bank return for ${base} · ${cheque.bank}. Obtain return memo and update records.`,
      pri:        "High",
      nav:        "deposits",
      targetRole: rep?.representative?.roleId || "accountant",
      done:       false,
    },
  ];
}

export function ChequeDrawer({ cheque, role, paymentInfo, onClose, onUpdate }) {
  const { addCheque, tenants, properties, contracts, cheques, revertCheque } = useApp();
  useEscapeKey(onClose);
  const [drawerTab, setDrawerTab] = useState("cheque"); // "cheque" | "contract"
  const [mode,     setMode]    = useState(null); // null|"amend"|"cash"|"substitute"|"return"|"replacement"|"give_notice"|"partial"
  const [showMore, setShowMore] = useState(false);
  const [note,        setNote]        = useState("");
  const [error,       setError]       = useState("");
  const [copied,      setCopied]      = useState(""); // "WhatsApp" | "Email" | ""
  const [applyPenalty, setApplyPenalty] = useState(true);
  const [revertMode,  setRevertMode]  = useState(false);
  const [revertNote,  setRevertNote]  = useState("");

  const conflict = hasConflict(cheque, role);
  const currentUser = ROLES.find((r) => r.id === role)?.user || role;

  // Look up tenant contact and property data
  const tenantContact = tenants.find((t) => t.name === cheque.tenant);
  const property = properties.find((p) => p.name === cheque.prop);
  const bankRep  = getBankRep(cheque.bank);

  // Last return reason from history (for message template)
  const lastReturnEntry = [...(cheque.history || [])].reverse().find((h) => h.includes("Returned"));
  const returnReason    = lastReturnEntry
    ? lastReturnEntry.replace(/Returned.*?: /, "").replace(/ — .*/, "")
    : "";

  // Copy helper
  const copyMsg = (type) => {
    const text = type === "whatsapp"
      ? buildWhatsApp(cheque, returnReason, cheque.tenant)
      : buildEmail(cheque, returnReason, cheque.tenant);
    navigator.clipboard.writeText(text).then(() => {
      setCopied(type === "whatsapp" ? "WhatsApp" : "Email");
      setTimeout(() => setCopied(""), 3000);
    });
  };

  // ── Permission gates ──────────────────────────────────────────
  const canCollect      = can(role, "canCollect")  && ["Upcoming", "Replacement Chq", "Given Notice"].includes(cheque.status);
  const canDeposit      = can(role, "canDeposit")  && cheque.status === "Collected";
  const canAmend        = can(role, "canAmend")    && ["Upcoming", "Collected"].includes(cheque.status);
  const canCashSwap     = can(role, "canAmend")    && ["Upcoming", "Collected"].includes(cheque.status);
  const canCashSub      = can(role, "canAmend")    && ["Returned", "Given Notice"].includes(cheque.status);
  const canGiveNotice   = ["admin", "leasing", "manager"].includes(role) &&
                          cheque.status === "Upcoming" && isOverdue(cheque.due);
  const canVerify       = can(role, "canVerify")   && ["Deposited", "Pending Verification"].includes(cheque.status);
  const canClear        = can(role, "canClear")    && ["Deposited", "Pending Verification", "Verified"].includes(cheque.status);
  const canReturn       = can(role, "canReturn")   && ["Deposited", "Pending Verification", "Verified"].includes(cheque.status);
  const canWaive        = canWaivePenalty(cheque, role).ok;
  const canMarkNotified = role !== "owner" && cheque.status === "Returned";
  const canPartialPay   = can(role, "canAmend") && cheque.status === "Returned";
  const canRevert       = role === "admin" && ["Cleared", "Cash Paid"].includes(cheque.status);
  const revertTarget    = cheque.status === "Cleared" ? "Verified" : "Collected";

  // ── Action handler ────────────────────────────────────────────
  const doAction = (action) => {
    setError("");
    const ts = fmtTS();
    let updates = {};

    if (action === "collect") {
      const check = canTransition(cheque.status, "Collected");
      if (!check.ok) { setError(check.reason); return; }
      updates = { status: "Collected", history: [...cheque.history, `Collected by ${currentUser} — ${ts}`] };
    }

    if (action === "deposit") {
      const check = canTransition(cheque.status, "Deposited");
      if (!check.ok) { setError(check.reason); return; }
      updates = { status: "Deposited", history: [...cheque.history, `Deposited by ${currentUser} — ${ts}`] };
    }

    if (action === "verify") {
      if (conflict) {
        updates = { status: "Verified", history: [...cheque.history, `Verified by ${currentUser} — ${ts} ⚠ Conflict flagged for Admin audit`] };
      } else {
        updates = { status: "Verified", history: [...cheque.history, `Verified by ${currentUser} — ${ts}`] };
      }
    }

    if (action === "clear") {
      if (conflict) {
        updates = { status: "Cleared", history: [...cheque.history, `Cleared by ${currentUser} — ${ts} ⚠ Conflict flagged for Admin audit`] };
      } else {
        updates = { status: "Cleared", history: [...cheque.history, `Cleared by ${currentUser} — ${ts}`] };
      }
    }

    if (action === "return") {
      if (!note.trim()) { setError("Return reason is required."); return; }
      const bounced    = applyBounceReturn({ ...cheque, history: cheque.history });
      const newBounces = bounced.bounceCount;
      updates = {
        ...bounced,
        penalty: applyPenalty ? bounced.penalty : 0,
        history: [...cheque.history, `Returned by ${currentUser}: ${note} — ${ts}.${applyPenalty ? ` Bounce fee ${fmt(BOUNCE_FEE)} applied.` : " No penalty applied."}`],
        _newTasks: buildBounceTasks(cheque, note, newBounces),
      };
    }

    if (action === "waive") {
      const check = canWaivePenalty(cheque, role);
      if (!check.ok) { setError(check.reason); return; }
      updates = { penaltyWaived: true, history: [...cheque.history, `Bounce fee waived by ${currentUser} — ${ts}`] };
    }

    if (action === "notify") {
      updates = { history: [...cheque.history, `Tenant notified by ${currentUser} — ${ts}`] };
    }

    onUpdate({ ...cheque, ...updates });
    setMode(null); setNote(""); setApplyPenalty(true);
  };

  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer">

        {/* Header */}
        <div className="drw-hd">
          <div>
            <div className="drw-t">{cheque.unit} · {cheque.prop}</div>
            <div style={{ fontSize: 12, color: "var(--tx3)", marginTop: 2 }}>{cheque.tenant}</div>
          </div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>

        {/* Tab bar */}
        <div style={{ display: "flex", borderBottom: "1px solid var(--bd)", background: "var(--sf2)" }}>
          {["cheque", "contract"].map((t) => (
            <button
              key={t}
              className="btn"
              style={{
                fontSize: 11, padding: "6px 16px", borderRadius: 0, border: "none",
                borderBottom: drawerTab === t ? "2px solid var(--ac)" : "2px solid transparent",
                fontWeight: drawerTab === t ? 700 : 400,
                color: drawerTab === t ? "var(--ac)" : "var(--tx2)",
                background: "transparent",
              }}
              onClick={() => setDrawerTab(t)}
            >
              {t === "cheque" ? "Cheque" : "Contract"}
            </button>
          ))}
        </div>

        {/* Cheque tab body */}
        {drawerTab === "cheque" && <div className="drw-bd">
          <Badge s={cheque.status} />

          {conflict && (
            <div className="al al-b" style={{ marginTop: 10 }}>
              ⚠ Conflict of interest: {bankRep?.accountHolder?.name || "Manager"} is the account holder for {cheque.bank}. Action will be audit-flagged.
            </div>
          )}

          {error && <div className="al al-r" style={{ marginTop: 10 }}>{error}</div>}

          {/* Cheque info */}
          <div style={{ marginTop: 12 }}>
            <div className="info-row"><span className="info-lb">Cheque No.</span>  <span className="info-vl">{cheque.no}</span></div>
            {paymentInfo && (
              <div className="info-row">
                <span className="info-lb">Payment</span>
                <span className="info-vl" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontWeight: 700 }}>{ordinal(paymentInfo.idx)}</span>
                  <span style={{ color: "var(--tx3)", fontSize: 11 }}>of {paymentInfo.total}</span>
                  <span style={{ display: "flex", gap: 3, alignItems: "center" }}>
                    {Array.from({ length: Math.min(paymentInfo.total, 12) }, (_, i) => (
                      <span key={i} style={{
                        width:        paymentInfo.total > 8 ? 6 : 8,
                        height:       paymentInfo.total > 8 ? 6 : 8,
                        borderRadius: "50%",
                        flexShrink:   0,
                        background:   i < paymentInfo.idx ? "var(--ac)" : "var(--bd)",
                        display:      "inline-block",
                      }} />
                    ))}
                  </span>
                </span>
              </div>
            )}
            {tenantContact && (
              <>
                <div className="info-row">
                  <span className="info-lb">Phone</span>
                  <span className="info-vl">{tenantContact.phone}</span>
                </div>
                <div className="info-row">
                  <span className="info-lb">Email</span>
                  <span className="info-vl" style={{ wordBreak: "break-all" }}>{tenantContact.email}</span>
                </div>
              </>
            )}
            <div className="info-row"><span className="info-lb">Amount</span>
              <span className="info-vl" style={{ fontSize: 15, fontWeight: 800 }}>
                {fmt(cheque.amount)}
                {cheque.vatAmount > 0 && (
                  <span style={{ fontSize: 11, fontWeight: 400, color: "var(--tx3)", marginLeft: 6 }}>
                    + {fmt(cheque.vatAmount)} VAT = {fmt(cheque.totalWithVat)}
                  </span>
                )}
              </span>
            </div>
            <div className="info-row"><span className="info-lb">Due Date</span>     <span className="info-vl">{cheque.due}</span></div>
            {cheque.clearedAt && (
              <div className="info-row"><span className="info-lb">Cleared Date</span><span className="info-vl" style={{ color: "#15803D", fontWeight: 600 }}>{cheque.clearedAt}</span></div>
            )}
            <div className="info-row"><span className="info-lb">Bank Account</span> <span className="info-vl">{cheque.bank}</span></div>

            {/* Bank representative row — always visible */}
            {bankRep && (
              <div className="info-row">
                <span className="info-lb">Bank Rep</span>
                <span className="info-vl" style={{ fontSize: 11 }}>
                  {bankRep.representative.name}
                  <span style={{ color: "var(--tx3)", marginLeft: 4 }}>({bankRep.representative.roleId})</span>
                </span>
              </div>
            )}

            {/* Property owners row — visible to all */}
            {property && (
              <div className="info-row">
                <span className="info-lb">Owners</span>
                <span className="info-vl" style={{ fontSize: 11 }}>
                  {property.owners.map((o) => `${o.name} ${o.pct}%`).join(" · ")}
                </span>
              </div>
            )}

            {cheque.bounceCount > 0 && (
              <div className="info-row"><span className="info-lb">Bounces</span><span className="info-vl" style={{ color: "#DC2626" }}>{cheque.bounceCount}×</span></div>
            )}
            {cheque.penalty > 0 && (
              <div className="info-row">
                <span className="info-lb">Bounce Fee</span>
                <span className="info-vl" style={{ color: cheque.penaltyWaived ? "#15803D" : "#DC2626" }}>
                  {cheque.penaltyWaived ? "WAIVED" : fmt(cheque.penalty)}
                </span>
              </div>
            )}
            {cheque.escalationTriggered && (
              <div className="al al-r" style={{ marginTop: 8 }}>
                ⚖️ RDSC escalation triggered — 2nd bounce. Legal notice auto-created.
              </div>
            )}
          </div>

          {/* ── Bounce Notification Panel ── shown when status = Returned ── */}
          {cheque.status === "Returned" && (
            <div style={{ marginTop: 14, padding: 12, background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#DC2626", marginBottom: 10 }}>
                ⚠ Bounce Notification
              </div>

              {/* Bank representative */}
              {bankRep && (
                <>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".05em", margin: "10px 0 4px" }}>
                    Bank Representative
                  </div>
                  <div className="info-row">
                    <span className="info-lb">Rep</span>
                    <span className="info-vl" style={{ fontWeight: 600 }}>
                      {bankRep.representative.name}
                      <span style={{ color: "#DC2626", marginLeft: 4, fontSize: 10, fontWeight: 700 }}>
                        (Authorized for {cheque.bank})
                      </span>
                    </span>
                  </div>
                  <div className="info-row">
                    <span className="info-lb">Holder</span>
                    <span className="info-vl" style={{ fontSize: 11, color: "var(--tx3)" }}>
                      {bankRep.accountHolder.name} — signatory ⚠
                    </span>
                  </div>
                </>
              )}

              {/* Copy message buttons */}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                <button className="btn" style={{ fontSize: 11 }} onClick={() => copyMsg("whatsapp")}>
                  💬 Copy WhatsApp
                </button>
                <button className="btn" style={{ fontSize: 11 }} onClick={() => copyMsg("email")}>
                  ✉ Copy Email
                </button>
              </div>
              {copied && (
                <div style={{ fontSize: 11, color: "#15803D", marginTop: 6, fontWeight: 600 }}>
                  ✓ {copied} message copied to clipboard
                </div>
              )}

              {/* Mark Notified — operational roles only */}
              {canMarkNotified ? (
                <button
                  className="btn btn-a"
                  style={{ marginTop: 10, fontSize: 11 }}
                  onClick={() => doAction("notify")}
                >
                  ✓ Mark Tenant Notified
                </button>
              ) : (
                <div style={{ fontSize: 10, color: "#DC2626", marginTop: 8 }}>
                  Contact {bankRep?.representative?.name || "the Leasing Manager"} to follow up on this bounce.
                </div>
              )}
            </div>
          )}

          {/* Amend form */}
          {mode === "amend" && (
            <AmendForm cheque={cheque} role={role} currentUser={currentUser}
              onClose={onClose} onBack={() => setMode(null)} onUpdate={onUpdate} />
          )}

          {/* Cash swap / substitute form */}
          {(mode === "cash" || mode === "substitute") && (
            <CashSwapForm cheque={cheque} mode={mode} currentUser={currentUser}
              onClose={onClose} onBack={() => setMode(null)} onUpdate={onUpdate} />
          )}

          {/* Return form */}
          {mode === "return" && (
            <div style={{ marginTop: 14, padding: 12, background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
              <div className="sect-hd">Mark as Returned</div>
              <div className="form-row">
                <div className="form-lb">Bank Return Reason (required)</div>
                <input className="form-in" placeholder="e.g. Insufficient funds / Account closed" value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, marginBottom: 6, cursor: "pointer" }}>
                <input type="checkbox" checked={applyPenalty} onChange={(e) => setApplyPenalty(e.target.checked)} />
                Apply AED {BOUNCE_FEE.toLocaleString()} bounce fee
              </label>
              {applyPenalty && (
                <div style={{ fontSize: 12, color: "#DC2626", marginBottom: 6 }}>
                  ⚠ Bounce fee will be applied.{" "}
                  {(cheque.bounceCount || 0) >= 1 && "2nd bounce — RDSC legal escalation will be triggered."}
                </div>
              )}
              <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 8 }}>
                3 tasks will be auto-created: Leasing (notify tenant) · Owner (informed) · {bankRep?.representative?.name || "Accountant"} (process bank return).
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button className="btn btn-d" onClick={() => doAction("return")} disabled={!note.trim()}>Confirm Returned</button>
                <button className="btn" onClick={() => setMode(null)}>Cancel</button>
              </div>
            </div>
          )}

          {/* Give Notice form — overdue Upcoming only */}
          {mode === "give_notice" && (
            <GiveNoticeForm cheque={cheque} currentUser={currentUser}
              onClose={onClose} onBack={() => setMode(null)} onUpdate={onUpdate} />
          )}

          {/* Replacement cheque form */}
          {mode === "replacement" && (
            <ReplacementForm cheque={cheque} currentUser={currentUser}
              onClose={onClose} onBack={() => setMode(null)} onUpdate={onUpdate} />
          )}

          {/* Partial payment form */}
          {mode === "partial" && (
            <PartialForm cheque={cheque} currentUser={currentUser}
              onClose={onClose} onBack={() => setMode(null)} onUpdate={onUpdate} />
          )}

          {/* Admin revert confirmation panel */}
          {revertMode && (
            <div style={{ marginTop: 14, padding: 12, background: "#FEF2F2", borderRadius: 8, border: "1px solid #FECACA" }}>
              <div className="sect-hd" style={{ color: "#991B1B" }}>Revert: {cheque.status} → {revertTarget}</div>
              <div style={{ fontSize: 11, color: "#DC2626", marginBottom: 10 }}>
                This bypasses the normal status flow. Use only to correct errors.
              </div>
              <div className="form-row">
                <div className="form-lb">Reason (optional)</div>
                <input
                  className="form-in"
                  placeholder="e.g. Cleared in wrong month"
                  value={revertNote}
                  onChange={(e) => setRevertNote(e.target.value)}
                />
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                <button
                  className="btn btn-d"
                  onClick={() => { revertCheque(cheque.id, revertTarget, revertNote); onClose(); }}
                >
                  Confirm Revert
                </button>
                <button className="btn" onClick={() => { setRevertMode(false); setRevertNote(""); }}>Cancel</button>
              </div>
            </div>
          )}

          {/* History */}
          {cheque.history.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div className="sect-hd">History</div>
              {cheque.history.map((h, i) => (
                <div key={i} className="hist-item">{h}</div>
              ))}
            </div>
          )}
        </div>}

        {/* Contract tab body */}
        {drawerTab === "contract" && (() => {
          const contract = contracts.find((c) => c.unit === cheque.unit && c.tenant === cheque.tenant);
          const unitCheques = cheques
            .filter((c) => c.unit === cheque.unit && c.tenant === cheque.tenant && !c.isDeposit)
            .sort((a, b) => (a.due < b.due ? -1 : 1));
          const { subsByParent, rootItems } = buildChequeHierarchy(unitCheques);
          return (
            <div className="drw-bd">
              {contract ? (
                <>
                  <div className="info-row"><span className="info-lb">Contract No.</span>  <span className="info-vl">{contract.contractNo || "—"}</span></div>
                  <div className="info-row"><span className="info-lb">Lease Start</span>   <span className="info-vl">{contract.leaseStart}</span></div>
                  <div className="info-row"><span className="info-lb">Lease End</span>     <span className="info-vl">{contract.leaseEnd}</span></div>
                  <div className="info-row"><span className="info-lb">Annual Rent</span>   <span className="info-vl" style={{ fontWeight: 700 }}>{fmt(contract.rent)}</span></div>
                  <div className="info-row"><span className="info-lb">Status</span>        <span className="info-vl"><Badge s={contract.status} /></span></div>
                  {contract.securityDeposit > 0 && (
                    <div className="info-row"><span className="info-lb">Security Deposit</span><span className="info-vl">{fmt(contract.securityDeposit)}</span></div>
                  )}
                </>
              ) : (
                <div style={{ color: "var(--tx3)", fontSize: 12, padding: "12px 0" }}>No contract found for this unit.</div>
              )}

              <div className="sect-hd" style={{ marginTop: 14 }}>Cheque Schedule ({unitCheques.length})</div>
              {rootItems.flatMap((c, i) => {
                const subs = subsByParent[c.id] || [];
                return [
                  <div key={c.id} style={{
                    display: "flex", alignItems: "center", gap: 8, padding: "5px 0",
                    borderBottom: subs.length === 0 ? "1px solid var(--bd)" : "none", fontSize: 12,
                    background: c.id === cheque.id ? "var(--sf2)" : "transparent",
                  }}>
                    <span style={{ color: "var(--tx3)", width: 18, flexShrink: 0, textAlign: "right" }}>{i + 1}</span>
                    <span style={{ fontFamily: "monospace", flexShrink: 0, minWidth: 80 }}>{c.no}</span>
                    <span style={{ color: "var(--tx3)", flexShrink: 0 }}>{c.due}</span>
                    <span style={{ fontWeight: 700, marginLeft: "auto", flexShrink: 0 }}>{fmt(c.totalWithVat || c.amount)}</span>
                    {subs.length > 0
                      ? <span style={{ fontSize: 10, fontWeight: 700, color: "var(--tx2)", background: "var(--sf2)", border: "1px solid var(--bd)", borderRadius: 4, padding: "1px 5px" }}>Substituted</span>
                      : <Badge s={c.status} />
                    }
                  </div>,
                  ...subs.map((sub, si) => (
                    <div key={sub.id} style={{
                      display: "flex", alignItems: "center", gap: 8, padding: "4px 0 4px 20px",
                      borderBottom: "1px solid var(--bd)", fontSize: 11,
                      background: sub.id === cheque.id ? "var(--sf2)" : "transparent",
                    }}>
                      <span style={{ color: "var(--tx3)", width: 18, flexShrink: 0, textAlign: "right" }}>
                        {i + 1}{String.fromCharCode(97 + si)}
                      </span>
                      <span style={{ fontFamily: "monospace", flexShrink: 0, minWidth: 80, color: "var(--tx2)" }}>{sub.no}</span>
                      <span style={{ color: "var(--tx3)", flexShrink: 0 }}>{sub.due}</span>
                      <span style={{ fontWeight: 700, marginLeft: "auto", flexShrink: 0 }}>{fmt(sub.totalWithVat || sub.amount)}</span>
                      <Badge s={sub.status} />
                    </div>
                  )),
                ];
              })}
              {contract && rootItems.length > 0 && (() => {
                const rentTotal = rootItems.reduce((s, c) => s + (c.totalWithVat || c.amount), 0);
                const deposit   = contract.securityDeposit || 0;
                return (
                  <div style={{ borderTop: "2px solid var(--bd)", marginTop: 6, padding: "8px 0", display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 12 }}>
                    <span style={{ color: "var(--tx3)" }}>
                      Rent total{deposit > 0 ? ` · Deposit: ${fmt(deposit)}` : ""}
                    </span>
                    <div style={{ textAlign: "right" }}>
                      {deposit > 0 && (
                        <div style={{ fontSize: 10, color: "var(--tx3)" }}>{fmt(rentTotal)} + {fmt(deposit)}</div>
                      )}
                      <strong style={{ color: "var(--ac)" }}>{fmt(rentTotal + deposit)}</strong>
                    </div>
                  </div>
                );
              })()}
            </div>
          );
        })()}

        {/* Footer actions */}
        {drawerTab === "cheque" && <div className="drw-ft">
          {/* Primary actions — always visible */}
          {canCollect && <button className="btn btn-p" onClick={() => doAction("collect")}>Mark Collected</button>}
          {canDeposit && <button className="btn btn-p" onClick={() => doAction("deposit")}>Mark Deposited</button>}
          {canVerify  && <button className="btn btn-p" onClick={() => doAction("verify")}>✓ Verify</button>}
          {canClear   && mode !== "return" && <button className="btn btn-g" onClick={() => doAction("clear")}>✓ Mark Cleared</button>}
          {canReturn  && mode !== "return" && <button className="btn btn-d" onClick={() => setMode("return")}>✕ Mark Returned</button>}

          {/* Secondary actions — behind "More Actions" toggle */}
          {(canAmend || canCashSwap || canGiveNotice || canCashSub || canPartialPay || canWaive) && (
            <button className="btn" style={{ fontSize: 12 }} onClick={() => setShowMore((v) => !v)}>
              {showMore ? "Hide" : "More Actions ▾"}
            </button>
          )}
          {showMore && (
            <>
              {canAmend    && mode !== "amend"      && <button className="btn btn-a" onClick={() => setMode("amend")}>Amend Date</button>}
              {canCashSwap && mode !== "cash"       && cheque.status !== "Returned" && <button className="btn btn-a" onClick={() => setMode("cash")}>Switch to Cash</button>}
              {canGiveNotice && mode !== "give_notice" && <button className="btn btn-a" onClick={() => setMode("give_notice")}>Give Notice</button>}
              {canCashSub  && mode !== "substitute" && <button className="btn btn-g" onClick={() => setMode("substitute")}>Cash Substitute</button>}
              {canCashSub  && mode !== "replacement" && <button className="btn btn-p" onClick={() => setMode("replacement")}>Replacement Cheque</button>}
              {canPartialPay && mode !== "partial"  && <button className="btn btn-a" onClick={() => setMode("partial")}>Partial Payment</button>}
              {canWaive    && <button className="btn btn-a" onClick={() => doAction("waive")}>Waive Penalty</button>}
            </>
          )}
          {canRevert && !revertMode && (
            <button
              className="btn"
              style={{ fontSize: 11, color: "#DC2626", borderColor: "#FECACA" }}
              onClick={() => { setRevertMode(true); setRevertNote(""); }}
            >
              ↩ Revert to {revertTarget}
            </button>
          )}
        </div>}
      </div>
    </>
  );
}
