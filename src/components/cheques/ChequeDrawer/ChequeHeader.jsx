import { fmt } from "../../../utils/format";
import { Badge } from "../../ui/Badge";

function ordinal(n) {
  const s = ["th","st","nd","rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/**
 * Displays the cheque information header section.
 * Shows cheque details, payment position, tenant contact info, and financial details.
 */
export function ChequeHeader({ 
  cheque, 
  paymentInfo, 
  tenantContact, 
  property, 
  bankRep,
  conflict,
  lastReturnReason
}) {
  return (
    <div className="drw-bd">
      <Badge s={cheque.status} />

      {conflict && (
        <div className="al al-b" style={{ marginTop: 10 }}>
          ⚠ Conflict of interest: {bankRep?.accountHolder?.name || "Manager"} is the account holder for {cheque.bank}. Action will be audit-flagged.
        </div>
      )}

      {/* Cheque info */}
      <div style={{ marginTop: 12 }}>
        <div className="info-row">
          <span className="info-lb">Cheque No.</span>  
          <span className="info-vl">{cheque.no}</span>
        </div>
        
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
        
        <div className="info-row">
          <span className="info-lb">Amount</span>
          <span className="info-vl" style={{ fontSize: 15, fontWeight: 800 }}>
            {fmt(cheque.amount)}
            {cheque.vatAmount > 0 && (
              <span style={{ fontSize: 11, fontWeight: 400, color: "var(--tx3)", marginLeft: 6 }}>
                + {fmt(cheque.vatAmount)} VAT = {fmt(cheque.totalWithVat)}
              </span>
            )}
          </span>
        </div>
        
        <div className="info-row">
          <span className="info-lb">Due Date</span>     
          <span className="info-vl">{cheque.due}</span>
        </div>
        
        {cheque.clearedAt && (
          <div className="info-row">
            <span className="info-lb">Cleared Date</span>
            <span className="info-vl" style={{ color: "#15803D", fontWeight: 600 }}>{cheque.clearedAt}</span>
          </div>
        )}
        
        <div className="info-row">
          <span className="info-lb">Bank Account</span> 
          <span className="info-vl">{cheque.bank}</span>
        </div>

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
          <div className="info-row">
            <span className="info-lb">Bounces</span>
            <span className="info-vl" style={{ color: "#DC2626" }}>{cheque.bounceCount}×</span>
          </div>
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
        <BounceNotification 
          cheque={cheque}
          bankRep={bankRep}
          lastReturnReason={lastReturnReason}
        />
      )}
    </div>
  );
}

import { useState } from "react";
import { ROLES } from "../../../constants/roles";

function BounceNotification({ cheque, bankRep, lastReturnReason }) {
  const [copied, setCopied] = useState("");
  const currentUser = ROLES.find((r) => r.id === "admin")?.user || "Admin";
  
  const copyMsg = (type) => {
    const text = type === "whatsapp"
      ? buildWhatsApp(cheque, lastReturnReason, cheque.tenant)
      : buildEmail(cheque, lastReturnReason, cheque.tenant);
    navigator.clipboard.writeText(text).then(() => {
      setCopied(type === "whatsapp" ? "WhatsApp" : "Email");
      setTimeout(() => setCopied(""), 3000);
    });
  };

  const canMarkNotified = bankRep?.representative?.roleId !== "owner";

  return (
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
          // This needs to be passed from parent via context or callback
          onClick={() => {}}
        >
          ✓ Mark Tenant Notified
        </button>
      ) : (
        <div style={{ fontSize: 10, color: "#DC2626", marginTop: 8 }}>
          Contact {bankRep?.representative?.name || "the Leasing Manager"} to follow up on this bounce.
        </div>
      )}
    </div>
  );
}

// ── Message templates (UAE property management style) ──────────────
function buildWhatsApp(cheque, returnReason, tenantName) {
  const BOUNCE_FEE = 500;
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
  const BOUNCE_FEE = 500;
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
