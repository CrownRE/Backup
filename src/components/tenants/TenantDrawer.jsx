import { useState }         from "react";
import { Badge }             from "../ui/Badge";
import { fmt }               from "../../utils/format";
import { TODAY, daysUntil }  from "../../utils/dates";
import { urgencyColor }      from "../../utils/businessRules";
import { buildChequeHierarchy } from "../../utils/cheques";
import { Drawer }            from "../layout/Drawer";

const COMM_TYPES = ["Call", "WhatsApp", "Email", "Visit", "Notice", "Other"];

export function TenantDrawer({ tenant, contract, allContracts, cheques, commsMap, onAddComm, onClose }) {
  const [tab, setTab] = useState("details");

  const tenantComms     = (commsMap[tenant.id] || []);
  const [commType,  setCommType]  = useState("Call");
  const [commNotes, setCommNotes] = useState("");
  const [commDate,  setCommDate]  = useState(TODAY);

  const tenantCheques   = cheques.filter((c) => c.tenant === tenant.name);
  const tenantContracts = allContracts
    .filter((c) => c.tenantId === tenant.id)
    .sort((a, b) => (b.leaseStart > a.leaseStart ? 1 : -1));
  const daysLeft = daysUntil(contract?.leaseEnd);

  return (
    <Drawer title={tenant.name} onClose={onClose}>
      {contract && <Badge s={contract.status} />}

      {/* Tab bar */}
      <div style={{ display: "flex", gap: 4, marginTop: 12, marginBottom: 12, flexWrap: "wrap" }}>
        {[
          { key: "details",   label: "Details" },
          { key: "cheques",   label: `Cheques (${tenantCheques.length})` },
          { key: "contracts", label: `Contracts (${tenantContracts.length})` },
          { key: "comms",     label: `Comms (${tenantComms.length})` },
        ].map((item) => (
          <button
            key={item.key}
            className={`btn ${tab === item.key ? "btn-p" : ""}`}
            style={{ fontSize: 11, padding: "4px 10px" }}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* ── Details tab ── */}
      {tab === "details" && (
        <div>
          <div className="info-row"><span className="info-lb">Type</span>        <span className="info-vl">{tenant.type}</span></div>
          <div className="info-row"><span className="info-lb">Unit</span>         <span className="info-vl">{contract?.unit ?? "—"} · {contract?.prop ?? "—"}</span></div>
          <div className="info-row"><span className="info-lb">Phone</span>        <span className="info-vl">{tenant.phone}</span></div>
          {tenant.phone2         && <div className="info-row"><span className="info-lb">Phone 2</span>       <span className="info-vl">{tenant.phone2}</span></div>}
          {tenant.companyContact && <div className="info-row"><span className="info-lb">Contact Person</span><span className="info-vl">{tenant.companyContact}</span></div>}
          {tenant.workplace      && <div className="info-row"><span className="info-lb">Place of Work</span> <span className="info-vl">{tenant.workplace}</span></div>}
          <div className="info-row"><span className="info-lb">Email</span>        <span className="info-vl">{tenant.email}</span></div>
          <div className="info-row"><span className="info-lb">Emirates ID</span>  <span className="info-vl">{tenant.emiratesId}</span></div>
          <div className="info-row"><span className="info-lb">Nationality</span>  <span className="info-vl">{tenant.nationality}</span></div>

          {contract && (
            <>
              <div style={{ marginTop: 10, marginBottom: 6, fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                Current Lease
              </div>
              <div className="info-row"><span className="info-lb">Lease Start</span>  <span className="info-vl">{contract.leaseStart}</span></div>
              <div className="info-row"><span className="info-lb">Lease End</span>    <span className="info-vl">{contract.leaseEnd}</span></div>
              <div className="info-row">
                <span className="info-lb">Days Left</span>
                <span className="info-vl" style={{ color: urgencyColor(daysLeft) }}>
                  {daysLeft}d
                </span>
              </div>
              <div className="info-row"><span className="info-lb">Annual Rent</span>  <span className="info-vl" style={{ fontWeight: 800 }}>{fmt(contract.rent)}</span></div>
              <div className="info-row"><span className="info-lb">Payment</span>       <span className="info-vl">{contract.paymentFrequency} · {contract.chequeCount} cheque(s)</span></div>
              {contract.securityDeposit > 0 && (
                <div className="info-row"><span className="info-lb">Security Deposit</span> <span className="info-vl">{fmt(contract.securityDeposit)}</span></div>
              )}
              <div className="info-row"><span className="info-lb">VAT</span>           <span className="info-vl">{contract.vatRate > 0 ? `${contract.vatRate}% applicable` : "Exempt"}</span></div>
              {contract.rentFreezeTo && (
                <div className="info-row"><span className="info-lb">Rent Freeze To</span>  <span className="info-vl">{contract.rentFreezeTo}</span></div>
              )}
            </>
          )}
        </div>
      )}

      {/* ── Cheques tab ── */}
      {tab === "cheques" && (
        <div>
          {tenantCheques.length === 0 ? (
            <div style={{ color: "var(--tx3)", fontSize: 12, textAlign: "center", padding: 20 }}>No cheques found.</div>
          ) : (() => {
            const sorted = [...tenantCheques].sort((a, b) => (a.due < b.due ? -1 : 1));
            const { subsByParent, rootItems } = buildChequeHierarchy(sorted);
            return rootItems.flatMap((c, i) => {
              const subs = subsByParent[c.id] || [];
              return [
                <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: subs.length === 0 ? "1px solid var(--bd)" : "none" }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "var(--tx)" }}>{i + 1}. {c.no}</div>
                    <div style={{ fontSize: 10, color: "var(--tx3)" }}>Due {c.due}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 12, fontWeight: 800 }}>{fmt(c.totalWithVat || c.amount)}</div>
                    {c.vatAmount > 0 && (
                      <div style={{ fontSize: 10, color: "#D97706" }}>incl. {fmt(c.vatAmount)} VAT</div>
                    )}
                    {subs.length > 0
                      ? <span style={{ fontSize: 10, fontWeight: 700, color: "var(--tx2)", background: "var(--sf2)", border: "1px solid var(--bd)", borderRadius: 4, padding: "1px 5px" }}>Substituted</span>
                      : <Badge s={c.status} />
                    }
                  </div>
                </div>,
                ...subs.map((sub, si) => (
                  <div key={sub.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0 5px 16px", borderBottom: "1px solid var(--bd)" }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: "var(--tx2)" }}>{i + 1}{String.fromCharCode(97 + si)}. {sub.no}</div>
                      <div style={{ fontSize: 10, color: "var(--tx3)" }}>Due {sub.due}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 11, fontWeight: 700 }}>{fmt(sub.totalWithVat || sub.amount)}</div>
                      {sub.vatAmount > 0 && (
                        <div style={{ fontSize: 10, color: "#D97706" }}>incl. {fmt(sub.vatAmount)} VAT</div>
                      )}
                      <Badge s={sub.status} />
                    </div>
                  </div>
                )),
              ];
            });
          })()}
        </div>
      )}

      {/* ── Contracts tab ── */}
      {tab === "contracts" && (
        <div>
          {tenantContracts.length === 0 ? (
            <div style={{ color: "var(--tx3)", fontSize: 12, textAlign: "center", padding: 20 }}>No contracts found.</div>
          ) : tenantContracts.map((c) => (
            <div key={c.id} style={{ borderBottom: "1px solid var(--bd)", paddingBottom: 10, marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--tx)" }}>
                    {c.contractNo || "No Contract #"} · {c.unit}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 2 }}>
                    {c.leaseStart} → {c.leaseEnd}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11, fontWeight: 800 }}>{fmt(c.rent)}/yr</div>
                  <Badge s={c.status} />
                </div>
              </div>
              {c.history && c.history.length > 0 && (
                <div style={{ marginTop: 6 }}>
                  {c.history.map((h, i) => (
                    <div key={i} className="hist-item">{h}</div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── Comms tab ── */}
      {tab === "comms" && (
        <div>
          <div style={{ padding: "10px", background: "var(--sf2)", borderRadius: 8, marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", marginBottom: 8, textTransform: "uppercase" }}>Log Communication</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <select className="form-in" style={{ fontSize: 11, flex: "0 0 100px" }} value={commType} onChange={(e) => setCommType(e.target.value)}>
                {COMM_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              <input className="form-in" type="date" style={{ fontSize: 11, flex: "0 0 130px" }} value={commDate} onChange={(e) => setCommDate(e.target.value)} />
              <input
                className="form-in"
                placeholder="Notes…"
                style={{ fontSize: 11, flex: "1 1 160px" }}
                value={commNotes}
                onChange={(e) => setCommNotes(e.target.value)}
              />
              <button
                className="btn btn-p"
                style={{ fontSize: 11 }}
                onClick={() => {
                  if (!commNotes.trim()) return;
                  onAddComm(tenant.id, { id: `comm_${crypto.randomUUID()}`, date: commDate, type: commType, notes: commNotes.trim() });
                  setCommNotes("");
                }}
              >+ Log</button>
            </div>
          </div>
          {tenantComms.length === 0 ? (
            <div style={{ color: "var(--tx3)", fontSize: 12, textAlign: "center", padding: 16 }}>No communications logged yet.</div>
          ) : (
            <div>
              {tenantComms.map((c) => (
                <div key={c.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--bd)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: "var(--ac)" }}>{c.type}</span>
                    <span style={{ fontSize: 10, color: "var(--tx3)" }}>{c.date}</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--tx)", marginTop: 3 }}>{c.notes}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
}
