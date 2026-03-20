import { useState, useEffect, useMemo, useCallback } from "react";
import { useApp, useDark } from "../../context/AppContext";
import { usePermission } from "../../hooks/usePermission";
import { StatementFilters } from "../../components/finance/StatementFilters";
import { StatementTable } from "../../components/finance/StatementTable";
import { StatementSummaryCard } from "../../components/finance/StatementExport";
import { EmptyState } from "../../components/ui/Badge";
import { 
  generateOwnerStatement, 
  getAvailableStatementMonths,
  calculateReserveBalance,
} from "../../utils/statements";
import { fmt } from "../../utils/format";
import { filterPropertiesForOwner } from "../../utils/businessRules";

/**
 * OwnerStatementsPage - Main page for owner statements
 * 
 * Features:
 * - Full-page layout with header
 * - Owner selector dropdown (if admin/manager role)
 * - Month selector (dropdown of available months)
 * - Property filter (optional, default all)
 * - Display statement using StatementTable component
 * - Export buttons (CSV, PDF)
 * - Responsive design
 */

function ReserveBalanceCard({ ownerName, properties, cheques, expenses }) {
  const dark = useDark();
  const [balance, setBalance] = useState(0);
  
  useEffect(() => {
    if (ownerName) {
      const bal = calculateReserveBalance(ownerName, { properties, cheques, expenses, owners: [] });
      setBalance(bal);
    }
  }, [ownerName, properties, cheques, expenses]);
  
  if (!ownerName) return null;
  
  return (
    <div style={{
      background: dark ? "rgba(59,130,246,0.1)" : "#EFF6FF",
      border: "1px solid var(--bd)",
      borderRadius: 8,
      padding: 12,
      display: "flex",
      alignItems: "center",
      gap: 12,
    }}>
      <div style={{ fontSize: 24 }}>🏦</div>
      <div>
        <div style={{ fontSize: 11, color: "var(--tx3)", fontWeight: 600, textTransform: "uppercase" }}>
          Maintenance Reserve Balance
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, color: "#2563EB", fontVariantNumeric: "tabular-nums" }}>
          {fmt(balance)}
        </div>
      </div>
    </div>
  );
}

export function OwnerStatementsPage() {
  const { 
    role, 
    ownerName, 
    properties, 
    cheques, 
    contracts, 
    owners, 
    expenses = [],
    developmentCharges = [],
  } = useApp();
  const { isOwner } = usePermission();
  const dark = useDark();
  
  // State
  const [selectedOwner, setSelectedOwner] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [availableMonths, setAvailableMonths] = useState([]);
  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState(false);
  
  // Initialize owner selection
  useEffect(() => {
    if (isOwner && ownerName) {
      setSelectedOwner(ownerName);
    } else if (!isOwner && owners?.length > 0 && !selectedOwner) {
      // For admin/manager, don't pre-select to encourage explicit selection
      setSelectedOwner(null);
    }
  }, [isOwner, ownerName, owners, selectedOwner]);
  
  // Update available months when owner changes
  useEffect(() => {
    if (selectedOwner) {
      const months = getAvailableStatementMonths(selectedOwner, {
        properties,
        cheques,
        expenses,
        owners,
      });
      setAvailableMonths(months);
      // Don't auto-select month to encourage explicit selection
      setSelectedMonth(null);
      setStatement(null);
      setGenerated(false);
    } else {
      setAvailableMonths([]);
      setSelectedMonth(null);
      setStatement(null);
      setGenerated(false);
    }
  }, [selectedOwner, properties, cheques, expenses, owners]);
  
  // Generate statement
  const handleGenerate = useCallback(() => {
    if (!selectedOwner || !selectedMonth) return;
    
    setLoading(true);
    
    // Small delay to show loading state (UX improvement)
    setTimeout(() => {
      const stmt = generateOwnerStatement(selectedOwner, selectedMonth, {
        properties,
        cheques,
        contracts,
        owners,
        expenses,
        developmentCharges,
      });
      
      setStatement(stmt);
      setGenerated(true);
      setLoading(false);
    }, 300);
  }, [selectedOwner, selectedMonth, properties, cheques, contracts, owners, expenses, developmentCharges]);
  
  // Get owner properties for display
  const ownerProperties = useMemo(() => {
    if (!selectedOwner || !properties) return [];
    return filterPropertiesForOwner(properties, selectedOwner);
  }, [selectedOwner, properties]);
  
  return (
    <div style={{ maxWidth: 1400, margin: "0 auto", padding: "20px 24px" }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
          <div style={{ fontSize: 28 }}>📊</div>
          <h1 style={{ 
            fontSize: 24, 
            fontWeight: 700, 
            margin: 0,
            color: "var(--tx)",
          }}>
            Owner Statements
          </h1>
        </div>
        <p style={{ 
          margin: "4px 0 0 0",
          color: "var(--tx2)",
          fontSize: 14,
        }}>
          Monthly P&L statements showing rental income, deductions, and net payouts per property.
        </p>
      </div>
      
      {/* Reserve Balance (for owner role) */}
      {isOwner && selectedOwner && (
        <div style={{ marginBottom: 16 }}>
          <ReserveBalanceCard 
            ownerName={selectedOwner}
            properties={properties}
            cheques={cheques}
            expenses={expenses}
          />
        </div>
      )}
      
      {/* Filters */}
      <StatementFilters
        selectedOwner={selectedOwner}
        onOwnerChange={setSelectedOwner}
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        availableMonths={availableMonths}
        onGenerate={handleGenerate}
        loading={loading}
      />
      
      {/* Summary Card (shown after generation) */}
      {generated && statement && (
        <StatementSummaryCard statement={statement} />
      )}
      
      {/* Statement Table */}
      <StatementTable statement={statement} loading={loading} />
      
      {/* Initial State - No selection yet */}
      {!generated && !loading && (
        <div style={{ 
          textAlign: "center", 
          padding: "60px 20px",
          color: "var(--tx3)",
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📋</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: "var(--tx2)", marginBottom: 8 }}>
            Generate Your Statement
          </div>
          <div style={{ fontSize: 14, maxWidth: 400, margin: "0 auto", lineHeight: 1.5 }}>
            Select an owner and month above, then click "Generate Statement" to view the monthly P&L breakdown.
          </div>
          
          {/* Quick stats about available data */}
          {selectedOwner && availableMonths.length > 0 && (
            <div style={{ 
              marginTop: 24,
              padding: 16,
              background: "var(--sf)",
              border: "1px solid var(--bd)",
              borderRadius: 8,
              display: "inline-block",
            }}>
              <div style={{ fontSize: 13, color: "var(--tx2)", marginBottom: 8 }}>
                <strong>{ownerProperties.length}</strong> propert{ownerProperties.length === 1 ? "y" : "ies"} found with{" "}
                <strong>{availableMonths.length}</strong> month{availableMonths.length === 1 ? "" : "s"} of activity
              </div>
              <div style={{ fontSize: 12, color: "var(--tx3)" }}>
                Latest activity: {availableMonths[0] ? new Date(availableMonths[0] + "-01").toLocaleDateString("en-AE", { month: "long", year: "numeric" }) : "—"}
              </div>
            </div>
          )}
          
          {selectedOwner && availableMonths.length === 0 && (
            <div style={{ 
              marginTop: 24,
              padding: 16,
              background: dark ? "rgba(239,68,68,0.1)" : "#FEF2F2",
              border: "1px solid var(--bd)",
              borderRadius: 8,
              display: "inline-block",
              color: "#DC2626",
            }}>
              <div style={{ fontSize: 13 }}>
                No cleared cheques or expenses found for this owner.
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Information Section */}
      <div style={{ 
        marginTop: 40,
        padding: 20,
        background: dark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
        borderRadius: 8,
        fontSize: 12,
        color: "var(--tx3)",
      }}>
        <div style={{ fontWeight: 600, marginBottom: 12, color: "var(--tx2)", textTransform: "uppercase" }}>
          About Owner Statements
        </div>
        <div style={{ 
          display: "grid", 
          gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
          gap: 16,
        }}>
          <div>
            <strong style={{ color: "var(--tx2)" }}>Gross Rent</strong>
            <p style={{ margin: "4px 0 0 0", lineHeight: 1.5 }}>
              Total base rent collected from all cleared cheques during the month.
            </p>
          </div>
          <div>
            <strong style={{ color: "var(--tx2)" }}>VAT Collected</strong>
            <p style={{ margin: "4px 0 0 0", lineHeight: 1.5 }}>
              VAT portion of collected payments, shown separately for transparency.
            </p>
          </div>
          <div>
            <strong style={{ color: "var(--tx2)" }}>Management Fee</strong>
            <p style={{ margin: "4px 0 0 0", lineHeight: 1.5 }}>
              Typically 5% of gross rent for property management services.
            </p>
          </div>
          <div>
            <strong style={{ color: "var(--tx2)" }}>Maintenance Reserve</strong>
            <p style={{ margin: "4px 0 0 0", lineHeight: 1.5 }}>
              5% withheld for future maintenance and repairs.
            </p>
          </div>
          <div>
            <strong style={{ color: "var(--tx2)" }}>Owner Share</strong>
            <p style={{ margin: "4px 0 0 0", lineHeight: 1.5 }}>
              Your portion based on ownership percentage after all deductions.
            </p>
          </div>
          <div>
            <strong style={{ color: "var(--tx2)" }}>Multi-Owner Properties</strong>
            <p style={{ margin: "4px 0 0 0", lineHeight: 1.5 }}>
              For shared properties, calculations are pro-rated by your stake %.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OwnerStatementsPage;
