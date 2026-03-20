import React, { useState, useMemo, useCallback }   from "react";
import { Badge, SortTh, EmptyState } from "../ui/Badge";
import { fmt }                 from "../../utils/format";
import { daysUntil }           from "../../utils/dates";
import { useApp }              from "../../context/AppContext";
import { RenewalNoticeDrawer } from "./RenewalNoticeDrawer";
import { RenewalLeaseDrawer }  from "../leases/RenewalLeaseDrawer";

const INTENT_OPTS = ["Undecided", "Renewing", "Vacating"];

const INTENT_STYLE = {
  Renewing:  { color: "#15803D", background: "#F0FDF4" },
  Vacating:  { color: "#DC2626", background: "#FEF2F2" },
  Undecided: { color: "#6B7280", background: "var(--sf2)" },
};

/**
 * Memoized row component for renewal display.
 * Prevents unnecessary re-renders when other rows change.
 */
const RenewalRow = React.memo(function RenewalRow({ 
  row, 
  canAct, 
  lastNotice, 
  onSendNotice, 
  onSendReminder, 
  onRenewClick, 
  onIntentChange 
}) {
  const { contract: c, tenant: t, daysLeft } = row;
  const intent = c.intent || "Undecided";

  return (
    <tr>
      <td>
        <div className="td-m">{t.name}</div>
      </td>
      <td style={{ fontFamily: "monospace", fontSize: 12 }}>{c.unit}</td>
      <td style={{ fontSize: 12 }}>{c.prop}</td>
      <td>{c.leaseEnd}</td>
      <td>
        <span style={{
          fontWeight: 800,
          color: daysLeft < 30 ? "#DC2626" : daysLeft < 60 ? "#D97706" : "var(--tx2)"
        }}>
          {daysLeft}d
        </span>
      </td>
      <td className="td-a">{fmt(c.rent)}</td>
      <td>
        {canAct ? (
          <select
            className="form-in"
            style={{
              fontSize: 11, padding: "2px 6px", height: 26,
              fontWeight: 700, minWidth: 96,
              ...INTENT_STYLE[intent],
            }}
            value={intent}
            onChange={(e) => onIntentChange(c, e.target.value)}
          >
            {INTENT_OPTS.map((o) => <option key={o}>{o}</option>)}
          </select>
        ) : (
          <span style={{ fontSize: 11, fontWeight: 700, ...INTENT_STYLE[intent], padding: "2px 8px", borderRadius: 4 }}>
            {intent}
          </span>
        )}
      </td>
      <td><Badge s={c.status} /></td>
      {canAct && (
        <td>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
            {!lastNotice ? (
              <button
                className="btn btn-p"
                style={{ fontSize: 10, padding: "3px 8px" }}
                onClick={() => onSendNotice(t, c)}
              >
                Send Notice
              </button>
            ) : (
              <>
                <span style={{ fontSize: 10, color: "#15803D", fontWeight: 700 }}>
                  ✓ Notice Sent {lastNotice}
                </span>
                <button
                  className="btn"
                  style={{ fontSize: 10, padding: "2px 8px" }}
                  onClick={() => onSendReminder(t, c)}
                >
                  Send Reminder
                </button>
              </>
            )}
            <button
              className="btn btn-p"
              style={{ fontSize: 10, padding: "3px 8px", background: "#16A34A", borderColor: "#16A34A" }}
              onClick={() => onRenewClick(t, c)}
            >
              Renew Lease
            </button>
          </div>
        </td>
      )}
    </tr>
  );
});

export function RenewalsTable() {
  const { role, tenants, contracts, updateContract } = useApp();
  const [sort,         setSort]       = useState({ k: "leaseEnd", d: "asc" });
  const [noticeFor,    setNoticeFor]  = useState(null);  // { tenant, contract }
  const [noticeType,   setNoticeType] = useState("renewal");
  const [renewalFor,   setRenewalFor] = useState(null);  // { tenant, contract }
  // Soft-warning: contract to confirm renewal for when no notice has been sent
  const [renewWarn,    setRenewWarn]  = useState(null);  // { tenant, contract }

  // Contracts expiring within 90 days
  const expiringContracts = useMemo(() => 
    contracts.filter(
      (c) => c.status === "Active" && daysUntil(c.leaseEnd) <= 90
    ),
    [contracts]
  );

  // Enrich with tenant + daysLeft for sorting
  const enriched = useMemo(() => 
    expiringContracts.map((c) => ({
      contract: c,
      tenant:   tenants.find((t) => t.id === c.tenantId),
      daysLeft: daysUntil(c.leaseEnd),
    })).filter((row) => row.tenant),
    [expiringContracts, tenants]
  );

  const sorted = useMemo(() =>
    [...enriched].sort((a, b) => {
      const av = sort.k === "daysLeft" ? a.daysLeft
               : sort.k === "name"    ? a.tenant.name
               : a.contract[sort.k];
      const bv = sort.k === "daysLeft" ? b.daysLeft
               : sort.k === "name"    ? b.tenant.name
               : b.contract[sort.k];
      return sort.d === "asc" ? (av > bv ? 1 : -1) : (av < bv ? 1 : -1);
    }),
    [enriched, sort]
  );

  const noticeSentDate = useCallback((contract) => {
    const last = [...(contract.history || [])].reverse().find((h) => h.startsWith("Renewal notice sent"));
    return last ? last.replace("Renewal notice sent — ", "") : null;
  }, []);

  const handleRenewClick = useCallback((tenant, contract) => {
    // Soft-warning: if no notice has been sent, ask for confirmation
    if (!noticeSentDate(contract)) {
      setRenewWarn({ tenant, contract });
    } else {
      setRenewalFor({ tenant, contract });
    }
  }, [noticeSentDate]);

  const setIntent = useCallback((contract, intent) => {
    updateContract({ ...contract, intent });
  }, [updateContract]);

  const handleSendNotice = useCallback((tenant, contract) => {
    setNoticeFor({ tenant, contract });
    setNoticeType("renewal");
  }, []);

  const handleSendReminder = useCallback((tenant, contract) => {
    setNoticeFor({ tenant, contract });
    setNoticeType("reminder");
  }, []);

  const canAct = useMemo(() => ["admin", "leasing", "manager"].includes(role), [role]);

  return (
    <div className="card">
      <div className="card-h">
        <span className="card-t">Lease Renewals ({enriched.length})</span>
        <span style={{ fontSize: 11, color: "var(--tx3)" }}>Active leases expiring within 90 days</span>
      </div>
      <div className="tbl">
        <table>
          <thead>
            <tr>
              <SortTh label="Tenant"    k="name"     sort={sort} setSort={setSort} />
              <SortTh label="Unit"      k="unit"     sort={sort} setSort={setSort} />
              <SortTh label="Property"  k="prop"     sort={sort} setSort={setSort} />
              <SortTh label="Expiry"    k="leaseEnd" sort={sort} setSort={setSort} />
              <SortTh label="Days Left" k="daysLeft" sort={sort} setSort={setSort} />
              <SortTh label="Rent"      k="rent"     sort={sort} setSort={setSort} />
              <th>Intent</th>
              <th>Status</th>
              {canAct && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <RenewalRow
                key={row.contract.id}
                row={row}
                canAct={canAct}
                lastNotice={noticeSentDate(row.contract)}
                onSendNotice={handleSendNotice}
                onSendReminder={handleSendReminder}
                onRenewClick={handleRenewClick}
                onIntentChange={setIntent}
              />
            ))}
          </tbody>
        </table>
        {expiringContracts.length === 0 && (
          <EmptyState icon="🔁" message="No renewals due within 90 days"
            sub="All active leases have more than 90 days remaining." />
        )}
      </div>

      {/* Soft-warning: no notice sent before renewing */}
      {renewWarn && (
        <>
          <div className="ovl" style={{ zIndex: 55 }} onClick={() => setRenewWarn(null)} />
          <div className="drawer" style={{ width: 420, maxWidth: "95vw" }}>
            <div className="drw-hd">
              <div className="drw-t">No Renewal Notice Sent</div>
              <button className="drw-x" type="button" onClick={() => setRenewWarn(null)} aria-label="Close">✕</button>
            </div>
            <div className="drw-bd">
              <div style={{ fontSize: 13, color: "var(--tx)", marginBottom: 16 }}>
                A renewal notice has not been sent to <strong>{renewWarn.tenant.name}</strong> for{" "}
                <strong>{renewWarn.contract.unit}</strong>. It is recommended to notify the tenant
                before processing the renewal.
              </div>
              <div style={{ fontSize: 12, color: "var(--tx3)" }}>
                UAE tenancy law requires 90 days notice before renewal. Send the notice first, then return here to process the renewal.
              </div>
            </div>
            <div className="drw-ft">
              <button
                className="btn btn-p"
                onClick={() => {
                  setNoticeFor({ tenant: renewWarn.tenant, contract: renewWarn.contract });
                  setNoticeType("renewal");
                  setRenewWarn(null);
                }}
              >
                Send Notice First
              </button>
              <button className="btn" onClick={() => setRenewWarn(null)}>Cancel</button>
            </div>
          </div>
        </>
      )}

      {noticeFor && (
        <RenewalNoticeDrawer
          tenant={noticeFor.tenant}
          contract={noticeFor.contract}
          type={noticeType}
          onClose={() => setNoticeFor(null)}
        />
      )}

      {renewalFor && (
        <RenewalLeaseDrawer
          tenant={renewalFor.tenant}
          contract={renewalFor.contract}
          onClose={() => setRenewalFor(null)}
        />
      )}
    </div>
  );
}
