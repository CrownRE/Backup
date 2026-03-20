import { useState } from "react";
import { useDark } from "../../context/AppContext";
import { fmt } from "../../utils/format";
import { 
  exportStatementToCSV, 
  downloadStatementCSV, 
  formatStatementForPrint 
} from "../../utils/statements";

/**
 * StatementExport - Export functionality for owner statements
 * 
 * Features:
 * - CSV Export: Generate CSV string from statement data
 * - PDF Export (basic): Generate formatted text/PDF content
 * - Print view: Prepare HTML for print-to-PDF
 */

export function StatementExport({ statement }) {
  const dark = useDark();
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [copied, setCopied] = useState(false);
  
  if (!statement || !statement.properties || statement.properties.length === 0) {
    return null;
  }
  
  const handleCSVExport = () => {
    downloadStatementCSV(statement);
  };
  
  const handleCopyToClipboard = async () => {
    const text = formatStatementForPrint(statement);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };
  
  const printContent = formatStatementForPrint(statement);
  
  return (
    <>
      {/* Export Buttons */}
      <div style={{ 
        display: "flex", 
        gap: 10,
        flexWrap: "wrap",
      }}>
        <button
          onClick={handleCSVExport}
          className="btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13,
            padding: "8px 16px",
          }}
        >
          <span>📥</span>
          Export CSV
        </button>
        
        <button
          onClick={() => setShowPrintModal(true)}
          className="btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13,
            padding: "8px 16px",
          }}
        >
          <span>🖨️</span>
          Print / PDF
        </button>
      </div>
      
      {/* Print/PDF Modal */}
      {showPrintModal && (
        <>
          <div 
            className="ovl"
            style={{ zIndex: 60 }}
            onClick={() => setShowPrintModal(false)}
          />
          <div 
            className="drawer"
            style={{ 
              width: 600, 
              maxWidth: "90vw",
              maxHeight: "80vh",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div className="drw-hd">
              <div className="drw-t">Print Statement — {statement.monthLabel}</div>
              <button 
                className="drw-x" 
                type="button" 
                onClick={() => setShowPrintModal(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            
            <div className="drw-bd" style={{ overflow: "auto", flex: 1 }}>
              <div style={{ marginBottom: 12 }}>
                <button
                  onClick={handleCopyToClipboard}
                  className="btn"
                  style={{
                    fontSize: 12,
                    padding: "5px 12px",
                    marginRight: 8,
                  }}
                >
                  {copied ? "✓ Copied!" : "📋 Copy to Clipboard"}
                </button>
                <button
                  onClick={() => window.print()}
                  className="btn btn-p"
                  style={{
                    fontSize: 12,
                    padding: "5px 12px",
                  }}
                >
                  🖨️ Print Page
                </button>
              </div>
              
              <textarea
                readOnly
                value={printContent}
                style={{
                  width: "100%",
                  height: 400,
                  fontFamily: "monospace",
                  fontSize: 12,
                  lineHeight: 1.5,
                  background: dark ? "#1a1a1a" : "#f5f5f5",
                  color: dark ? "#e0e0e0" : "#333",
                  border: "1px solid var(--bd)",
                  borderRadius: 6,
                  padding: 12,
                  resize: "vertical",
                  boxSizing: "border-box",
                }}
              />
              
              <div style={{ 
                marginTop: 12, 
                fontSize: 12, 
                color: "var(--tx3)",
                padding: 12,
                background: dark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)",
                borderRadius: 6,
              }}>
                <strong>Tip:</strong> To save as PDF:
                <ol style={{ margin: "8px 0", paddingLeft: 20 }}>
                  <li>Click "Print Page" button above</li>
                  <li>Select "Save as PDF" as the destination</li>
                  <li>Choose your preferred layout (Portrait recommended)</li>
                  <li>Click Save</li>
                </ol>
              </div>
            </div>
            
            <div className="drw-ft">
              <button 
                className="btn" 
                onClick={() => setShowPrintModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

/**
 * StatementSummaryCard - Quick summary display for the statement
 */
export function StatementSummaryCard({ statement }) {
  const dark = useDark();
  
  if (!statement || !statement.totals) return null;
  
  const { totals, monthLabel, ownerName } = statement;
  
  const cards = [
    { 
      label: "Gross Rent", 
      value: totals.grossRent, 
      icon: "💰",
      bg: dark ? "rgba(34,197,94,0.15)" : "#DCFCE7",
      color: "#15803D",
    },
    { 
      label: "VAT Collected", 
      value: totals.vatCollected, 
      icon: "📋",
      bg: dark ? "rgba(59,130,246,0.15)" : "#DBEAFE",
      color: "#2563EB",
    },
    { 
      label: "Total Deductions", 
      value: totals.managementFee + totals.maintenanceReserve + totals.totalExpenses, 
      icon: "📉",
      bg: dark ? "rgba(239,68,68,0.15)" : "#FEE2E2",
      color: "#DC2626",
      isDeduction: true,
    },
    { 
      label: "Owner Payout", 
      value: totals.ownerShare, 
      icon: "💵",
      bg: dark ? "rgba(34,197,94,0.25)" : "#D1FAE5",
      color: "#15803D",
      isTotal: true,
    },
  ];
  
  return (
    <div style={{ 
      background: "var(--sf)",
      border: "1px solid var(--bd)",
      borderRadius: 8,
      padding: 16,
      marginBottom: 20,
    }}>
      <div style={{ 
        display: "flex", 
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 16,
        flexWrap: "wrap",
        gap: 8,
      }}>
        <div>
          <div style={{ fontSize: 12, color: "var(--tx3)", textTransform: "uppercase", fontWeight: 600 }}>
            Statement Summary
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
            {monthLabel}
          </div>
          <div style={{ fontSize: 13, color: "var(--tx2)" }}>
            {ownerName}
          </div>
        </div>
        <StatementExport statement={statement} />
      </div>
      
      <div style={{ 
        display: "grid", 
        gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
        gap: 12,
      }}>
        {cards.map((card, idx) => (
          <div
            key={idx}
            style={{
              background: card.bg,
              borderRadius: 8,
              padding: 12,
              border: card.isTotal ? `2px solid ${card.color}` : "none",
            }}
          >
            <div style={{ 
              fontSize: 20, 
              marginBottom: 4,
            }}>
              {card.icon}
            </div>
            <div style={{ 
              fontSize: 11, 
              color: "var(--tx3)", 
              textTransform: "uppercase", 
              fontWeight: 600,
              marginBottom: 2,
            }}>
              {card.label}
            </div>
            <div style={{ 
              fontSize: 16, 
              fontWeight: 700, 
              color: card.color,
              fontVariantNumeric: "tabular-nums",
            }}>
              {card.isDeduction ? "-" : ""}{fmt(card.value)}
            </div>
          </div>
        ))}
      </div>
      
      {/* Detailed Breakdown */}
      <div style={{ 
        marginTop: 16,
        paddingTop: 16,
        borderTop: "1px solid var(--bd)",
        fontSize: 12,
        color: "var(--tx2)",
      }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 24px" }}>
          <div>
            <span style={{ color: "var(--tx3)" }}>Management Fee:</span>{" "}
            <span style={{ color: "#DC2626", fontWeight: 500 }}>-{fmt(totals.managementFee)}</span>
          </div>
          <div>
            <span style={{ color: "var(--tx3)" }}>Maintenance Reserve:</span>{" "}
            <span style={{ color: "#DC2626", fontWeight: 500 }}>-{fmt(totals.maintenanceReserve)}</span>
          </div>
          {totals.totalExpenses > 0 && (
            <div>
              <span style={{ color: "var(--tx3)" }}>Other Expenses:</span>{" "}
              <span style={{ color: "#DC2626", fontWeight: 500 }}>-{fmt(totals.totalExpenses)}</span>
            </div>
          )}
          <div>
            <span style={{ color: "var(--tx3)" }}>Net Amount:</span>{" "}
            <span style={{ fontWeight: 600 }}>{fmt(totals.netAmount)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default StatementExport;
