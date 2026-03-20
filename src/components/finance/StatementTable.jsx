import { useState } from "react";
import { useDark, useApp } from "../../context/AppContext";
import { fmt } from "../../utils/format";

/**
 * StatementTable - Display owner statement data in a clean, professional table
 * 
 * Features:
 * - Expandable rows showing expense breakdown
 * - Highlight negative amounts in red
 * - Footer row with totals
 * - Responsive (horizontal scroll on mobile)
 */

function ExpenseDetailRow({ expense, dark }) {
  return (
    <tr style={{ 
      background: dark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
      fontSize: 12,
    }}>
      <td style={{ padding: "6px 14px 6px 32px", color: "var(--tx3)" }}>
        ↳ {expense.date}
      </td>
      <td colSpan={2} style={{ padding: "6px 14px", color: "var(--tx2)" }}>
        {expense.category} — {expense.description}
      </td>
      <td colSpan={6} style={{ padding: "6px 14px", textAlign: "right", color: "#DC2626" }}>
        {fmt(expense.amount)}
      </td>
    </tr>
  );
}

function PropertyRow({ property, isExpanded, onToggle, dark }) {
  const otherExpenses = property.expenses.reduce((sum, e) => sum + e.amount, 0);
  const hasExpenses = property.expenses.length > 0;
  
  return (
    <>
      <tr 
        style={{ 
          borderTop: "1px solid var(--bd)",
          cursor: hasExpenses ? "pointer" : "default",
        }}
        onClick={hasExpenses ? onToggle : undefined}
      >
        <td style={{ padding: "12px 14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {hasExpenses && (
              <span style={{ 
                fontSize: 10, 
                color: "var(--tx3)",
                transform: isExpanded ? "rotate(90deg)" : "rotate(0deg)",
                transition: "transform 0.2s",
              }}>
                ▶
              </span>
            )}
            <div>
              <div style={{ fontWeight: 600 }}>{property.propertyName}</div>
              <div style={{ fontSize: 11, color: "var(--tx3)" }}>
                {property.chequeCount} cheque{property.chequeCount !== 1 ? "s" : ""} cleared
              </div>
            </div>
          </div>
        </td>
        <td style={{ padding: "12px 14px", textAlign: "center" }}>
          <span style={{ 
            background: dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.05)",
            padding: "2px 8px",
            borderRadius: 4,
            fontSize: 12,
            fontWeight: 600,
          }}>
            {property.stakePercentage.toFixed(1)}%
          </span>
        </td>
        <td style={{ padding: "12px 14px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
          {fmt(property.grossRent)}
        </td>
        <td style={{ padding: "12px 14px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--tx2)" }}>
          {fmt(property.vatCollected)}
        </td>
        <td style={{ padding: "12px 14px", textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 500 }}>
          {fmt(property.subtotal)}
        </td>
        <td style={{ padding: "12px 14px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "#DC2626" }}>
          -{fmt(property.managementFee)}
        </td>
        <td style={{ padding: "12px 14px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "#DC2626" }}>
          -{fmt(property.maintenanceReserve)}
        </td>
        <td style={{ padding: "12px 14px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: otherExpenses > 0 ? "#DC2626" : "var(--tx3)" }}>
          {otherExpenses > 0 ? `-${fmt(otherExpenses)}` : "—"}
        </td>
        <td style={{ padding: "12px 14px", textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>
          {fmt(property.netAmount)}
        </td>
        <td style={{ padding: "12px 14px", textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 700, color: "#15803D" }}>
          {fmt(property.ownerShare)}
        </td>
      </tr>
      {isExpanded && property.expenses.map((expense, idx) => (
        <ExpenseDetailRow key={idx} expense={expense} dark={dark} />
      ))}
    </>
  );
}

export function StatementTable({ statement, loading = false }) {
  const dark = useDark();
  const [expandedRows, setExpandedRows] = useState(new Set());
  
  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "48px 16px", color: "var(--tx3)" }}>
        <div style={{ fontSize: 24, marginBottom: 12 }}>⏳</div>
        <div>Generating statement...</div>
      </div>
    );
  }
  
  if (!statement || !statement.properties || statement.properties.length === 0) {
    return (
      <div style={{ 
        textAlign: "center", 
        padding: "48px 16px", 
        color: "var(--tx3)",
        background: "var(--sf)",
        border: "1px solid var(--bd)",
        borderRadius: 8,
      }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>📭</div>
        <div style={{ fontWeight: 600, color: "var(--tx2)", marginBottom: 4 }}>
          No activity for selected period
        </div>
        <div style={{ fontSize: 13 }}>
          No cleared cheques or expenses found for {statement?.monthLabel || "this month"}.
        </div>
      </div>
    );
  }
  
  const toggleRow = (propertyId) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(propertyId)) {
        next.delete(propertyId);
      } else {
        next.add(propertyId);
      }
      return next;
    });
  };
  
  const { properties, totals } = statement;
  const totalOtherExpenses = properties.reduce((sum, p) => 
    sum + p.expenses.reduce((s, e) => s + e.amount, 0), 0
  );
  
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ 
        width: "100%", 
        borderCollapse: "collapse", 
        fontSize: 13,
        background: "var(--sf)",
        border: "1px solid var(--bd)",
        borderRadius: 8,
        overflow: "hidden",
      }}>
        <thead>
          <tr style={{ background: "var(--sf2)" }}>
            <th style={{ padding: "12px 14px", textAlign: "left", color: "var(--tx3)", fontWeight: 600, whiteSpace: "nowrap" }}>
              Property
            </th>
            <th style={{ padding: "12px 14px", textAlign: "center", color: "var(--tx3)", fontWeight: 600, whiteSpace: "nowrap" }}>
              Stake
            </th>
            <th style={{ padding: "12px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600, whiteSpace: "nowrap" }}>
              Gross Rent
            </th>
            <th style={{ padding: "12px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600, whiteSpace: "nowrap" }}>
              VAT
            </th>
            <th style={{ padding: "12px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600, whiteSpace: "nowrap" }}>
              Subtotal
            </th>
            <th style={{ padding: "12px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600, whiteSpace: "nowrap" }}>
              Mgmt Fee
            </th>
            <th style={{ padding: "12px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600, whiteSpace: "nowrap" }}>
              Reserve
            </th>
            <th style={{ padding: "12px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600, whiteSpace: "nowrap" }}>
              Expenses
            </th>
            <th style={{ padding: "12px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600, whiteSpace: "nowrap" }}>
              Net Amount
            </th>
            <th style={{ padding: "12px 14px", textAlign: "right", color: "var(--tx3)", fontWeight: 600, whiteSpace: "nowrap" }}>
              Owner Share
            </th>
          </tr>
        </thead>
        <tbody>
          {properties.map(property => (
            <PropertyRow
              key={property.propertyId}
              property={property}
              isExpanded={expandedRows.has(property.propertyId)}
              onToggle={() => toggleRow(property.propertyId)}
              dark={dark}
            />
          ))}
        </tbody>
        <tfoot>
          <tr style={{ 
            background: dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
            borderTop: "2px solid var(--bd)",
            fontWeight: 700,
          }}>
            <td style={{ padding: "14px", fontWeight: 700 }}>
              TOTALS
            </td>
            <td style={{ padding: "14px" }} />
            <td style={{ padding: "14px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
              {fmt(totals.grossRent)}
            </td>
            <td style={{ padding: "14px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
              {fmt(totals.vatCollected)}
            </td>
            <td style={{ padding: "14px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
              {fmt(totals.grossRent + totals.vatCollected)}
            </td>
            <td style={{ padding: "14px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "#DC2626" }}>
              -{fmt(totals.managementFee)}
            </td>
            <td style={{ padding: "14px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "#DC2626" }}>
              -{fmt(totals.maintenanceReserve)}
            </td>
            <td style={{ padding: "14px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: totalOtherExpenses > 0 ? "#DC2626" : undefined }}>
              {totalOtherExpenses > 0 ? `-${fmt(totalOtherExpenses)}` : "—"}
            </td>
            <td style={{ padding: "14px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
              {fmt(totals.netAmount)}
            </td>
            <td style={{ padding: "14px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "#15803D" }}>
              {fmt(totals.ownerShare)}
            </td>
          </tr>
        </tfoot>
      </table>
      
      {/* Legend / Help */}
      <div style={{ 
        marginTop: 12, 
        fontSize: 11, 
        color: "var(--tx3)",
        display: "flex",
        gap: 16,
        flexWrap: "wrap",
      }}>
        <span>💡 Click rows with expenses to see details</span>
        <span>•</span>
        <span style={{ color: "#DC2626" }}>Red = Deduction</span>
        <span>•</span>
        <span style={{ color: "#15803D" }}>Green = Owner Payout</span>
      </div>
    </div>
  );
}

export default StatementTable;
