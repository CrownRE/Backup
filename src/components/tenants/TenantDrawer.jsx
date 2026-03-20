import { useState, useMemo }     from "react";
import { Badge }                from "../ui/Badge";
import { fmt }                  from "../../utils/format";
import { TODAY, daysUntil }     from "../../utils/dates";
import { urgencyColor }         from "../../utils/businessRules";
import { buildChequeHierarchy } from "../../utils/cheques";
import { Drawer }               from "../layout/Drawer";
import { useApp }               from "../../context/AppContext";
import { AttestContractDrawer } from "../leases/AttestContractDrawer";
import { ContractDetailDrawer } from "../leases/ContractDetailDrawer";

const COMM_TYPES = ["Call", "WhatsApp", "Email", "Visit", "Notice", "Other"];

function contractUnitLabel(c) {
  return [c.unit, ...(c.additionalUnitNames || []), ...(c.subUnits?.map(s => s.unit) || [])].filter(Boolean).join(", ");
}

function LeaseBlock({ c }) {
  const daysLeft = daysUntil(c.leaseEnd);
  return (
    <>
      <div style={{ marginTop: 10, marginBottom: 6, fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: 0.5 }}>
        Current Lease
      </div>
      <div className="info-row"><span className="info-lb">Lease Start</span>  <span className="info-vl">{c.leaseStart}</span></div>
      <div className="info-row"><span className="info-lb">Lease End</span>    <span className="info-vl">{c.leaseEnd}</span></div>
      <div className="info-row">
        <span className="info-lb">Days Left</span>
        <span className="info-vl" style={{ color: urgencyColor(daysLeft) }}>{daysLeft}d</span>
      </div>
      <div className="info-row"><span className="info-lb">Annual Rent</span>  <span className="info-vl" style={{ fontWeight: 800 }}>{fmt(c.totalRent ?? c.rent)}</span></div>
      {c.vatRate > 0 ? (
        <div className="info-row"><span className="info-lb">VAT ({c.vatRate}%)</span> <span className="info-vl">{fmt(Math.round((c.totalRent ?? c.rent) * c.vatRate / 100))}</span></div>
      ) : (
        <div className="info-row"><span className="info-lb">VAT</span> <span className="info-vl" style={{ color: "var(--tx3)" }}>Exempt</span></div>
      )}
      {c.securityDeposit > 0 && (
        <div className="info-row"><span className="info-lb">Security Deposit</span> <span className="info-vl">{fmt(c.securityDeposit)}</span></div>
      )}
      <div className="info-row"><span className="info-lb">Payment</span>       <span className="info-vl">{c.paymentFrequency} · {c.chequeCount} cheque(s)</span></div>
      {c.rentFreezeTo && (
        <div className="info-row"><span className="info-lb">Rent Freeze To</span>  <span className="info-vl">{c.rentFreezeTo}</span></div>
      )}
    </>
  );
}

const CHEQUE_GROUPS = [
  { key: "installment", label: "Owner Installments" },
  { key: "vat",         label: "VAT" },
  { key: "deposit",     label: "Security Deposit" },
  { key: "company",     label: "Company" },
];

function getChequeGroup(c) {
  if (c.isDepositCheque || c.isDeposit) return "deposit";
  if (c.isVatCheque || c.type === "vat") return "vat";
  if (c.isCompanyCharge || ["commission", "renewal", "other"].includes(c.type)) return "company";
  return "installment";
}

function getChequeLabel(c) {
  if (c.label) return c.label;
  if (c.isDepositCheque || c.isDeposit) return "Security Deposit";
  if (c.isVatCheque || c.type === "vat") return "VAT 5%";
  if (c.type === "commission") return "Commission";
  if (c.type === "renewal") return "Renewal Fee";
  if (c.type === "parking") return "Parking";
  if (c.type === "other") return "Other";
  return null;
}

function ChequeList({ chequesToShow }) {
  if (chequesToShow.length === 0) {
    return <div style={{ color: "var(--tx3)", fontSize: 12, textAlign: "center", padding: 20 }}>No cheques found.</div>;
  }
  const sorted = [...chequesToShow].sort((a, b) => (a.due < b.due ? -1 : 1));
  const { subsByParent, rootItems } = buildChequeHierarchy(sorted);

  const buckets = {};
  CHEQUE_GROUPS.forEach(g => { buckets[g.key] = []; });
  rootItems.forEach(c => buckets[getChequeGroup(c)].push(c));
  const activeGroups = CHEQUE_GROUPS.filter(g => buckets[g.key].length > 0);

  const elements = [];
  activeGroups.forEach((group, gi) => {
    elements.push(
      <div key={`hd_${group.key}`} style={{
        fontSize: 9, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase",
        letterSpacing: 1, padding: gi === 0 ? "4px 0 2px" : "10px 0 2px",
        borderTop: gi === 0 ? "none" : "1px solid var(--bd)",
      }}>
        {group.label}
      </div>
    );
    buckets[group.key].forEach((c, i) => {
      const subs = subsByParent[c.id] || [];
      const lbl = getChequeLabel(c);
      elements.push(
        <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: subs.length === 0 ? "1px solid var(--bd)" : "none" }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--tx)" }}>{i + 1}. {c.no}</div>
            {lbl && <div style={{ fontSize: 10, color: "var(--tx2)" }}>{lbl}</div>}
            <div style={{ fontSize: 10, color: "var(--tx3)" }}>Due {c.due}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 12, fontWeight: 800 }}>{fmt(c.totalWithVat || c.amount)}</div>
            {c.vatAmount > 0 && c.amount > 0 && (
              <div style={{ fontSize: 10, color: "#D97706" }}>incl. {fmt(c.vatAmount)} VAT</div>
            )}
            {subs.length > 0
              ? <span style={{ fontSize: 10, fontWeight: 700, color: "var(--tx2)", background: "var(--sf2)", border: "1px solid var(--bd)", borderRadius: 4, padding: "1px 5px" }}>Substituted</span>
              : <Badge s={c.status} />
            }
          </div>
        </div>
      );
      subs.forEach((sub, si) => {
        elements.push(
          <div key={sub.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0 5px 16px", borderBottom: "1px solid var(--bd)" }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: "var(--tx2)" }}>{i + 1}{String.fromCharCode(97 + si)}. {sub.no}</div>
              <div style={{ fontSize: 10, color: "var(--tx3)" }}>Due {sub.due}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 11, fontWeight: 700 }}>{fmt(sub.totalWithVat || sub.amount)}</div>
              {sub.vatAmount > 0 && sub.amount > 0 && (
                <div style={{ fontSize: 10, color: "#D97706" }}>incl. {fmt(sub.vatAmount)} VAT</div>
              )}
              <Badge s={sub.status} />
            </div>
          </div>
        );
      });
    });
  });

  return elements;
}

export function TenantDrawer({ tenant, contract, allContracts, cheques, commsMap, onAddComm, onClose }) {
  const { role } = useApp();
  const canAct = ["admin", "leasing", "manager"].includes(role);

  const tenantCheques   = cheques.filter((c) => c.tenant === tenant.name);
  const tenantContracts = allContracts
    .filter((c) => c.tenantId === tenant.id)
    .sort((a, b) => (b.leaseStart > a.leaseStart ? 1 : -1));

  const isMulti = tenantContracts.length > 1;

  const defaultId = (
    tenantContracts.find(c => c.status === "Active") ||
    tenantContracts.find(c => c.status === "Pending") ||
    tenantContracts[0]
  )?.id ?? null;

  const [selectedContractId, setSelectedContractId] = useState(defaultId);
  const [tab,           setTab]           = useState("details");
  const [attestFor,     setAttestFor]     = useState(null);
  const [openDetailFor, setOpenDetailFor] = useState(null);

  const tenantComms = (commsMap[tenant.id] || []);
  const [commType,  setCommType]  = useState("Call");
  const [commNotes, setCommNotes] = useState("");
  const [commDate,  setCommDate]  = useState(TODAY);

  const selectedContract = tenantContracts.find(c => c.id === selectedContractId) ?? tenantContracts[0];

  // Exclusive assignment: each cheque belongs to exactly one contract (no duplicates across tabs)
  const chequeContractMap = useMemo(() => {
    const map = new Map();
    // Pass 1: hard contractId links
    tenantCheques.forEach(ch => {
      if (ch.contractId && tenantContracts.find(c => c.id === ch.contractId)) {
        map.set(ch.id, ch.contractId);
      }
    });
    // Pass 2: date-range fallback — assign to earliest contract whose period contains the due date
    const byAge = [...tenantContracts].sort((a, b) => a.leaseStart < b.leaseStart ? -1 : 1);
    tenantCheques.forEach(ch => {
      if (map.has(ch.id)) return;
      const match = byAge.find(c => ch.due >= c.leaseStart && ch.due <= c.leaseEnd);
      if (match) map.set(ch.id, match.id);
    });
    return map;
  }, [tenantCheques, tenantContracts]);

  const contractCheques = isMulti && selectedContract
    ? tenantCheques.filter(ch => chequeContractMap.get(ch.id) === selectedContract.id)
    : tenantCheques;

  const contentTabs = isMulti
    ? [
        { key: "details", label: "Details" },
        { key: "cheques", label: `Cheques (${contractCheques.length})` },
        { key: "comms",   label: `Comms (${tenantComms.length})` },
      ]
    : [
        { key: "details",   label: "Details" },
        { key: "cheques",   label: `Cheques (${tenantCheques.length})` },
        { key: "contracts", label: `Contracts (${tenantContracts.length})` },
        { key: "comms",     label: `Comms (${tenantComms.length})` },
      ];

  return (
    <>
    <Drawer title={tenant.name} onClose={onClose}>

      {/* Status badge — single contract only */}
      {!isMulti && contract && <Badge s={contract.status} />}

      {/* Contract selector tabs — multi-contract only */}
      {isMulti && (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 8, marginBottom: 4 }}>
          {tenantContracts.map(c => (
            <button
              key={c.id}
              className={`btn ${c.id === selectedContractId ? "btn-p" : ""}`}
              style={{ fontSize: 11, padding: "4px 10px", display: "flex", alignItems: "center", gap: 5 }}
              onClick={() => { setSelectedContractId(c.id); setTab("details"); }}
            >
              {c.unit || "Contract"}
              <Badge s={c.status} />
            </button>
          ))}
        </div>
      )}

      {/* Content tab bar */}
      <div style={{ display: "flex", gap: 4, marginTop: 8, marginBottom: 12, flexWrap: "wrap" }}>
        {contentTabs.map((item) => (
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
          <div className="info-row">
            <span className="info-lb">Unit</span>
            <span className="info-vl">
              {isMulti
                ? contractUnitLabel(selectedContract || {}) || "—"
                : (contractUnitLabel(contract || {}) || "—")}
              {(isMulti ? selectedContract?.prop : contract?.prop) ? ` · ${isMulti ? selectedContract.prop : contract.prop}` : ""}
            </span>
          </div>
          <div className="info-row"><span className="info-lb">Phone</span>        <span className="info-vl">{tenant.phone}</span></div>
          {tenant.phone2         && <div className="info-row"><span className="info-lb">Phone 2</span>       <span className="info-vl">{tenant.phone2}</span></div>}
          {tenant.companyContact && <div className="info-row"><span className="info-lb">Contact Person</span><span className="info-vl">{tenant.companyContact}</span></div>}
          {tenant.workplace      && <div className="info-row"><span className="info-lb">Place of Work</span> <span className="info-vl">{tenant.workplace}</span></div>}
          <div className="info-row"><span className="info-lb">Email</span>        <span className="info-vl">{tenant.email}</span></div>
          <div className="info-row"><span className="info-lb">Nationality</span>  <span className="info-vl">{tenant.nationality}</span></div>

          {/* Lease block */}
          {isMulti ? (
            selectedContract && (
              <>
                <LeaseBlock c={selectedContract} />
                <button
                  className="btn"
                  style={{ fontSize: 10, padding: "3px 8px", marginTop: 8 }}
                  onClick={() => setOpenDetailFor({ contract: selectedContract, tenant })}
                >
                  View Schedule ↗
                </button>
              </>
            )
          ) : (
            contract && <LeaseBlock c={contract} />
          )}
        </div>
      )}

      {/* ── Cheques tab ── */}
      {tab === "cheques" && (
        <div>
          <ChequeList chequesToShow={contractCheques} />
        </div>
      )}

      {/* ── Contracts tab (single-contract mode only) ── */}
      {tab === "contracts" && !isMulti && (
        <div>
          {tenantContracts.length === 0 ? (
            <div style={{ color: "var(--tx3)", fontSize: 12, textAlign: "center", padding: 20 }}>No contracts found.</div>
          ) : tenantContracts.map((c) => {
            const cUnitLabel = contractUnitLabel(c);
            return (
            <div
              key={c.id}
              style={{ borderBottom: "1px solid var(--bd)", paddingBottom: 10, marginBottom: 10, cursor: "pointer" }}
              onClick={() => setOpenDetailFor({ contract: c, tenant })}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--tx)" }}>
                    {c.contractNo || "No Contract #"} · {cUnitLabel}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 2 }}>
                    {c.leaseStart} → {c.leaseEnd}
                  </div>
                </div>
                <div style={{ textAlign: "right", display: "flex", alignItems: "center", gap: 6 }}>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 800 }}>{fmt(c.totalRent ?? c.rent)}/yr</div>
                    {c.vatRate > 0 && (
                      <div style={{ fontSize: 10, color: "var(--tx3)", fontWeight: 400 }}>
                        +{fmt(Math.round((c.totalRent ?? c.rent) * c.vatRate / 100))} VAT
                      </div>
                    )}
                    <Badge s={c.status} />
                  </div>
                  <span style={{ fontSize: 14, color: "var(--tx3)" }}>↗</span>
                </div>
              </div>
              {c.status === "Pending" && canAct && (
                <button
                  className="btn btn-p"
                  style={{ fontSize: 10, padding: "3px 8px", marginTop: 6 }}
                  onClick={(e) => { e.stopPropagation(); setAttestFor({ contract: c, tenant }); }}
                >
                  Complete Attestation
                </button>
              )}
              {c.history && c.history.length > 0 && (
                <div style={{ marginTop: 6 }}>
                  {c.history.map((h, i) => (
                    <div key={i} className="hist-item">{h}</div>
                  ))}
                </div>
              )}
            </div>
          );})}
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

    {attestFor && (
      <AttestContractDrawer
        contract={attestFor.contract}
        tenant={attestFor.tenant}
        onClose={() => setAttestFor(null)}
      />
    )}
    {openDetailFor && (
      <ContractDetailDrawer
        contract={openDetailFor.contract}
        tenant={openDetailFor.tenant}
        onClose={() => setOpenDetailFor(null)}
      />
    )}
    </>
  );
}
