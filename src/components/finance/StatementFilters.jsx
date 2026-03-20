import { useApp, useDark } from "../../context/AppContext";
import { usePermission } from "../../hooks/usePermission";
import { filterPropertiesForOwner } from "../../utils/businessRules";
import { getMonthLabel } from "../../utils/statements";

/**
 * StatementFilters - Filter controls for the owner statement
 * 
 * Controls:
 * - Owner dropdown (filtered by role permissions)
 * - Month selector (show month labels)
 * - Property multi-select (optional)
 * - "Generate Statement" button
 */

export function StatementFilters({
  selectedOwner,
  onOwnerChange,
  selectedMonth,
  onMonthChange,
  availableMonths,
  onGenerate,
  loading = false,
}) {
  const { role, ownerName, properties, owners } = useApp();
  const { isOwner } = usePermission();
  const dark = useDark();
  
  // For owner role, they can only see their own statements
  const isOwnerRole = isOwner;
  const effectiveOwnerName = isOwnerRole ? ownerName : selectedOwner;
  
  // Get available owners based on role
  const getAvailableOwners = () => {
    if (isOwnerRole) {
      // Owner role - only show themselves
      return owners?.filter(o => o.name === ownerName) || [];
    }
    // Admin/Manager/Accountant - show all owners
    return owners || [];
  };
  
  const availableOwners = getAvailableOwners();
  
  // Get owner properties for display
  const getOwnerProperties = (ownerName) => {
    if (!ownerName || !properties) return [];
    return filterPropertiesForOwner(properties, ownerName);
  };
  
  const ownerProperties = getOwnerProperties(effectiveOwnerName);
  
  const handleGenerate = () => {
    if (onGenerate && selectedOwner && selectedMonth) {
      onGenerate();
    }
  };
  
  // Check if we can generate
  const canGenerate = selectedOwner && selectedMonth && !loading;
  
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
        flexWrap: "wrap", 
        gap: 16,
        alignItems: "flex-end",
      }}>
        {/* Owner Selector */}
        <div style={{ flex: "1 1 200px", minWidth: 180 }}>
          <label style={{ 
            display: "block", 
            fontSize: 11, 
            fontWeight: 600, 
            color: "var(--tx3)", 
            textTransform: "uppercase",
            marginBottom: 6,
            letterSpacing: "0.3px",
          }}>
            Owner
          </label>
          <select
            value={selectedOwner || ""}
            onChange={(e) => onOwnerChange?.(e.target.value || null)}
            disabled={isOwnerRole || loading}
            style={{
              width: "100%",
              padding: "8px 12px",
              fontSize: 14,
              border: "1px solid var(--bd)",
              borderRadius: 6,
              background: isOwnerRole 
                ? (dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)") 
                : "var(--sf2)",
              color: "var(--tx)",
              cursor: isOwnerRole ? "not-allowed" : "pointer",
            }}
          >
            <option value="">Select owner...</option>
            {availableOwners.map(owner => (
              <option key={owner.id} value={owner.name}>
                {owner.name}
              </option>
            ))}
          </select>
          {ownerProperties.length > 0 && (
            <div style={{ 
              fontSize: 11, 
              color: "var(--tx3)", 
              marginTop: 4,
            }}>
              {ownerProperties.length} propert{ownerProperties.length === 1 ? "y" : "ies"}
            </div>
          )}
        </div>
        
        {/* Month Selector */}
        <div style={{ flex: "1 1 180px", minWidth: 160 }}>
          <label style={{ 
            display: "block", 
            fontSize: 11, 
            fontWeight: 600, 
            color: "var(--tx3)", 
            textTransform: "uppercase",
            marginBottom: 6,
            letterSpacing: "0.3px",
          }}>
            Statement Month
          </label>
          <select
            value={selectedMonth || ""}
            onChange={(e) => onMonthChange?.(e.target.value || null)}
            disabled={loading}
            style={{
              width: "100%",
              padding: "8px 12px",
              fontSize: 14,
              border: "1px solid var(--bd)",
              borderRadius: 6,
              background: "var(--sf2)",
              color: "var(--tx)",
              cursor: "pointer",
            }}
          >
            <option value="">Select month...</option>
            {availableMonths.map(month => (
              <option key={month} value={month}>
                {getMonthLabel(month)}
              </option>
            ))}
          </select>
          {availableMonths.length === 0 && selectedOwner && (
            <div style={{ 
              fontSize: 11, 
              color: "var(--tx3)", 
              marginTop: 4,
            }}>
              No activity found
            </div>
          )}
        </div>
        
        {/* Generate Button */}
        <div>
          <button
            onClick={handleGenerate}
            disabled={!canGenerate}
            style={{
              padding: "9px 20px",
              fontSize: 14,
              fontWeight: 600,
              background: canGenerate ? "var(--ac)" : (dark ? "#333" : "#ddd"),
              color: canGenerate ? "#fff" : "var(--tx3)",
              border: "none",
              borderRadius: 6,
              cursor: canGenerate ? "pointer" : "not-allowed",
              transition: "all 0.2s",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            {loading ? (
              <>
                <span style={{ animation: "spin 1s linear infinite" }}>⏳</span>
                Generating...
              </>
            ) : (
              <>
                📊 Generate Statement
              </>
            )}
          </button>
        </div>
      </div>
      
      {/* Quick Month Chips */}
      {availableMonths.length > 0 && (
        <div style={{ 
          marginTop: 16,
          paddingTop: 16,
          borderTop: "1px solid var(--bd)",
        }}>
          <div style={{ 
            fontSize: 11, 
            fontWeight: 600, 
            color: "var(--tx3)", 
            textTransform: "uppercase",
            marginBottom: 8,
          }}>
            Quick Select
          </div>
          <div style={{ 
            display: "flex", 
            flexWrap: "wrap", 
            gap: 8,
          }}>
            {availableMonths.slice(0, 6).map(month => (
              <button
                key={month}
                onClick={() => onMonthChange?.(month)}
                disabled={loading}
                style={{
                  padding: "5px 12px",
                  fontSize: 12,
                  background: selectedMonth === month 
                    ? "var(--ac)" 
                    : (dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)"),
                  color: selectedMonth === month ? "#fff" : "var(--tx)",
                  border: "none",
                  borderRadius: 4,
                  cursor: loading ? "not-allowed" : "pointer",
                  fontWeight: selectedMonth === month ? 600 : 400,
                }}
              >
                {getMonthLabel(month)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default StatementFilters;
