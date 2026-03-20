import { fmt } from "../../../utils/format";
import { Badge } from "../../ui/Badge";
import { buildChequeHierarchy } from "../../../utils/cheques";

/**
 * Displays contract and cheque schedule information.
 * Shows contract details and full payment timeline for the unit.
 */
export function ContractTab({ cheque, contracts, cheques }) {
  const contract = contracts.find((c) => c.unit === cheque.unit && c.tenant === cheque.tenant);
  const unitCheques = cheques
    .filter((c) => c.unit === cheque.unit && c.tenant === cheque.tenant && !c.isDeposit)
    .sort((a, b) => (a.due < b.due ? -1 : 1));
  const { subsByParent, rootItems } = buildChequeHierarchy(unitCheques);

  // Calculate totals
  const rentTotal = rootItems.reduce((s, c) => s + (c.totalWithVat || c.amount), 0);
  const deposit = contract?.securityDeposit || 0;

  return (
    <div className="drw-bd">
      {contract ? (
        <>
          <div className="info-row">
            <span className="info-lb">Contract No.</span>  
            <span className="info-vl">{contract.contractNo || "—"}</span>
          </div>
          <div className="info-row">
            <span className="info-lb">Lease Start</span>   
            <span className="info-vl">{contract.leaseStart}</span>
          </div>
          <div className="info-row">
            <span className="info-lb">Lease End</span>     
            <span className="info-vl">{contract.leaseEnd}</span>
          </div>
          <div className="info-row">
            <span className="info-lb">Annual Rent</span>   
            <span className="info-vl" style={{ fontWeight: 700 }}>{fmt(contract.rent)}</span>
          </div>
          <div className="info-row">
            <span className="info-lb">Status</span>        
            <span className="info-vl"><Badge s={contract.status} /></span>
          </div>
          {contract.securityDeposit > 0 && (
            <div className="info-row">
              <span className="info-lb">Security Deposit</span>
              <span className="info-vl">{fmt(contract.securityDeposit)}</span>
            </div>
          )}
        </>
      ) : (
        <div style={{ color: "var(--tx3)", fontSize: 12, padding: "12px 0" }}>
          No contract found for this unit.
        </div>
      )}

      <div className="sect-hd" style={{ marginTop: 14 }}>
        Cheque Schedule ({unitCheques.length})
      </div>
      
      {rootItems.flatMap((c, i) => {
        const subs = subsByParent[c.id] || [];
        return [
          <ChequeScheduleItem 
            key={c.id} 
            cheque={c} 
            index={i} 
            isHighlighted={c.id === cheque.id}
            isSubstituted={subs.length > 0}
          />,
          ...subs.map((sub, si) => (
            <ChequeScheduleSubItem 
              key={sub.id} 
              cheque={sub} 
              parentIndex={i} 
              subIndex={si}
              isHighlighted={sub.id === cheque.id}
            />
          )),
        ];
      })}
      
      {contract && rootItems.length > 0 && (
        <div style={{ 
          borderTop: "2px solid var(--bd)", 
          marginTop: 6, 
          padding: "8px 0", 
          display: "flex", 
          justifyContent: "space-between", 
          alignItems: "flex-end", 
          fontSize: 12 
        }}>
          <span style={{ color: "var(--tx3)" }}>
            Rent total{deposit > 0 ? ` · Deposit: ${fmt(deposit)}` : ""}
          </span>
          <div style={{ textAlign: "right" }}>
            {deposit > 0 && (
              <div style={{ fontSize: 10, color: "var(--tx3)" }}>
                {fmt(rentTotal)} + {fmt(deposit)}
              </div>
            )}
            <strong style={{ color: "var(--ac)" }}>{fmt(rentTotal + deposit)}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

function ChequeScheduleItem({ cheque, index, isHighlighted, isSubstituted }) {
  return (
    <div style={{
      display: "flex", 
      alignItems: "center", 
      gap: 8, 
      padding: "5px 0",
      borderBottom: isSubstituted ? "none" : "1px solid var(--bd)", 
      fontSize: 12,
      background: isHighlighted ? "var(--sf2)" : "transparent",
    }}>
      <span style={{ color: "var(--tx3)", width: 18, flexShrink: 0, textAlign: "right" }}>
        {index + 1}
      </span>
      <span style={{ fontFamily: "monospace", flexShrink: 0, minWidth: 80 }}>{cheque.no}</span>
      <span style={{ color: "var(--tx3)", flexShrink: 0 }}>{cheque.due}</span>
      <span style={{ fontWeight: 700, marginLeft: "auto", flexShrink: 0 }}>
        {fmt(cheque.totalWithVat || cheque.amount)}
      </span>
      {isSubstituted ? (
        <span style={{ 
          fontSize: 10, 
          fontWeight: 700, 
          color: "var(--tx2)", 
          background: "var(--sf2)", 
          border: "1px solid var(--bd)", 
          borderRadius: 4, 
          padding: "1px 5px" 
        }}>
          Substituted
        </span>
      ) : (
        <Badge s={cheque.status} />
      )}
    </div>
  );
}

function ChequeScheduleSubItem({ cheque, parentIndex, subIndex, isHighlighted }) {
  return (
    <div style={{
      display: "flex", 
      alignItems: "center", 
      gap: 8, 
      padding: "4px 0 4px 20px",
      borderBottom: "1px solid var(--bd)", 
      fontSize: 11,
      background: isHighlighted ? "var(--sf2)" : "transparent",
    }}>
      <span style={{ color: "var(--tx3)", width: 18, flexShrink: 0, textAlign: "right" }}>
        {parentIndex + 1}{String.fromCharCode(97 + subIndex)}
      </span>
      <span style={{ fontFamily: "monospace", flexShrink: 0, minWidth: 80, color: "var(--tx2)" }}>
        {cheque.no}
      </span>
      <span style={{ color: "var(--tx3)", flexShrink: 0 }}>{cheque.due}</span>
      <span style={{ fontWeight: 700, marginLeft: "auto", flexShrink: 0 }}>
        {fmt(cheque.totalWithVat || cheque.amount)}
      </span>
      <Badge s={cheque.status} />
    </div>
  );
}
