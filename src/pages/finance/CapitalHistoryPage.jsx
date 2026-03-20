import { useMemo, useState } from "react";
import { useApp, useNav } from "../../context/AppContext";
import { fmt, fmtDate } from "../../utils/format";
import { EmptyState } from "../../components/ui/Badge";
import { CapitalContributionDrawer } from "../../components/finance/CapitalContributionDrawer";
import { DevelopmentChargeDrawer } from "../../components/finance/DevelopmentChargeDrawer";
import { EquityTransferDrawer } from "../../components/finance/EquityTransferDrawer";

export function CapitalHistoryPage() {
  const { 
    properties, 
    dark,
    capitalContributions,
    developmentCharges,
    equityTransfers,
    addCapitalContribution,
    updateCapitalContribution,
    deleteCapitalContribution,
    addDevelopmentCharge,
    updateDevelopmentCharge,
    deleteDevelopmentCharge,
    transferEquity,
  } = useApp();
  const { setNav, navParam } = useNav();

  // Get property filter from navParam (when coming from Properties page)
  const selectedPropertyId = navParam;
  
  // Get selected property details
  const selectedProperty = useMemo(() => {
    if (!selectedPropertyId) return null;
    return properties.find((p) => p.id === selectedPropertyId);
  }, [selectedPropertyId, properties]);

  // Filter data by property if selected
  const filteredContributions = useMemo(() => {
    if (!selectedPropertyId) return capitalContributions;
    return capitalContributions.filter((c) => c.propertyId === selectedPropertyId);
  }, [selectedPropertyId, capitalContributions]);

  const filteredCharges = useMemo(() => {
    if (!selectedPropertyId) return developmentCharges;
    return developmentCharges.filter((c) => c.propertyId === selectedPropertyId);
  }, [selectedPropertyId, developmentCharges]);

  const filteredTransfers = useMemo(() => {
    if (!selectedPropertyId) return equityTransfers;
    return equityTransfers.filter((t) => t.propertyId === selectedPropertyId);
  }, [selectedPropertyId, equityTransfers]);

  // Calculate totals (filtered)
  const totals = useMemo(() => {
    const contributions = filteredContributions.reduce((sum, c) => sum + c.amount, 0);
    const charges = filteredCharges.reduce((sum, c) => sum + c.amount, 0);
    return { contributions, charges, net: contributions - charges };
  }, [filteredContributions, filteredCharges]);

  // Get property name by ID
  const getPropertyName = (propId) => {
    const prop = properties.find((p) => p.id === propId);
    return prop?.name || propId;
  };

  // Group contributions by property (for all-properties view)
  const contributionsByProperty = useMemo(() => {
    const grouped = {};
    capitalContributions.forEach((c) => {
      if (!grouped[c.propertyId]) grouped[c.propertyId] = [];
      grouped[c.propertyId].push(c);
    });
    return grouped;
  }, [capitalContributions]);

  // Group charges by property (for all-properties view)
  const chargesByProperty = useMemo(() => {
    const grouped = {};
    developmentCharges.forEach((c) => {
      if (!grouped[c.propertyId]) grouped[c.propertyId] = [];
      grouped[c.propertyId].push(c);
    });
    return grouped;
  }, [developmentCharges]);

  // Get all property IDs that have capital history
  const propertyIds = useMemo(() => {
    const ids = new Set([
      ...Object.keys(contributionsByProperty),
      ...Object.keys(chargesByProperty),
    ]);
    return Array.from(ids);
  }, [contributionsByProperty, chargesByProperty]);

  const isPropertyView = !!selectedPropertyId;

  // Drawer states
  const [contributionDrawer, setContributionDrawer] = useState(null); // { contribution } or null
  const [chargeDrawer, setChargeDrawer] = useState(null); // { charge } or null
  const [transferDrawerOpen, setTransferDrawerOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState(null);
  const [errorMessage,   setErrorMessage]   = useState(null);

  const showSuccess = (message) => {
    setSuccessMessage(message);
    setTimeout(() => setSuccessMessage(null), 3000);
  };
  const showError = (message) => {
    setErrorMessage(message);
    setTimeout(() => setErrorMessage(null), 5000);
  };

  // ===== CAPITAL CONTRIBUTION HANDLERS =====
  
  const handleSaveContribution = (contribution) => {
    if (capitalContributions.some(c => c.id === contribution.id)) {
      updateCapitalContribution(contribution);
      showSuccess("Capital contribution updated successfully");
    } else {
      addCapitalContribution(contribution);
      showSuccess("Capital contribution added successfully");
    }
    setContributionDrawer(null);
  };

  const handleDeleteContribution = (id) => {
    deleteCapitalContribution(id);
    setContributionDrawer(null);
    showSuccess("Capital contribution deleted");
  };

  // ===== DEVELOPMENT CHARGE HANDLERS =====
  
  const handleSaveCharge = (charge) => {
    if (developmentCharges.some(c => c.id === charge.id)) {
      updateDevelopmentCharge(charge);
      showSuccess("Charge updated successfully");
    } else {
      addDevelopmentCharge(charge);
      showSuccess("Charge added successfully");
    }
    setChargeDrawer(null);
  };

  const handleDeleteCharge = (id) => {
    deleteDevelopmentCharge(id);
    setChargeDrawer(null);
    showSuccess("Charge deleted");
  };

  // ===== EQUITY TRANSFER HANDLER =====
  
  const handleTransferEquity = (transferData) => {
    const result = transferEquity(transferData);
    if (result && !result.ok) {
      showError(result.reason || "Equity transfer failed.");
      return;
    }
    setTransferDrawerOpen(false);
    showSuccess(`Equity transferred: ${transferData.percentage}% ${transferData.type === "BuyOut" ? "bought out" : "gifted"}`);
  };

  return (
    <>
      <div className="ph">
        <div className="ph-t">
          {isPropertyView 
            ? `Capital History — ${selectedProperty?.name || "Property"}` 
            : "Capital History"
          }
        </div>
        <div className="ph-s">
          {isPropertyView
            ? "Capital contributions and development/service charges for this property"
            : "Capital contributions and development/service charges across all properties"
          }
        </div>
        {isPropertyView && (
          <button 
            className="btn" 
            style={{ marginTop: 8, fontSize: 11 }}
            onClick={() => setNav("properties")}
          >
            ← Back to Properties
          </button>
        )}
      </div>

      {/* Success Toast */}
      {successMessage && (
        <div className="al al-s" style={{ marginBottom: 16, animation: "fadeUp 0.3s ease" }}>
          ✅ {successMessage}
        </div>
      )}
      {/* Error Toast */}
      {errorMessage && (
        <div className="al al-r" style={{ marginBottom: 16, animation: "fadeUp 0.3s ease" }}>
          {errorMessage}
        </div>
      )}

      {/* Summary Cards */}
      <div className="sg" style={{ marginBottom: 24 }}>
        <div className="sc">
          <div className="s-ic" style={{ background: "#ECFDF5", color: "#065F46" }}>💰</div>
          <div>
            <div className="s-lb">Total Contributions</div>
            <div className="s-vl" style={{ color: "#065F46" }}>{fmt(totals.contributions)}</div>
          </div>
        </div>
        <div className="sc">
          <div className="s-ic" style={{ background: "#FEF3C7", color: "#B45309" }}>🔧</div>
          <div>
            <div className="s-lb">Total Charges</div>
            <div className="s-vl" style={{ color: "#B45309" }}>{fmt(totals.charges)}</div>
          </div>
        </div>
        <div className="sc">
          <div className="s-ic" style={{ background: "#EEF2FF", color: "#4A6CF7" }}>📊</div>
          <div>
            <div className="s-lb">Net Position</div>
            <div className="s-vl" style={{ color: totals.net >= 0 ? "#065F46" : "#DC2626" }}>
              {fmt(totals.net)}
            </div>
          </div>
        </div>
        {!isPropertyView && (
          <div className="sc">
            <div className="s-ic" style={{ background: dark ? "#1E2440" : "#F3F4F6", color: "#6B7280" }}>🏛️</div>
            <div>
              <div className="s-lb">Properties</div>
              <div className="s-vl">{propertyIds.length}</div>
            </div>
          </div>
        )}
        {isPropertyView && selectedProperty && (
          <div className="sc">
            <div className="s-ic" style={{ background: dark ? "#1E2440" : "#F3F4F6", color: "#6B7280" }}>👥</div>
            <div>
              <div className="s-lb">Owners</div>
              <div className="s-vl">{selectedProperty.owners?.length || 0}</div>
            </div>
          </div>
        )}
      </div>

      {/* Capital Contributions Ledger */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-h">
          <div className="card-t">Capital Contributions Ledger</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 12, color: "var(--tx3)" }}>
              Total: <strong>{fmt(totals.contributions)}</strong>
            </div>
            {isPropertyView && (
              <button 
                className="btn btn-p"
                onClick={() => setContributionDrawer({ contribution: null })}
              >
                + Add Contribution
              </button>
            )}
          </div>
        </div>
        <div style={{ padding: "0 0 12px" }}>
          {filteredContributions.length === 0 ? (
            <EmptyState message="No capital contributions recorded" />
          ) : (
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    {!isPropertyView && <th>Property</th>}
                    <th>Description</th>
                    <th>Contributor</th>
                    <th>Source Account</th>
                    <th style={{ textAlign: "right" }}>Amount (AED)</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredContributions
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .map((c) => (
                      <tr 
                        key={c.id}
                        onClick={() => isPropertyView && setContributionDrawer({ contribution: c })}
                        style={{ cursor: isPropertyView ? "pointer" : "default" }}
                      >
                        <td>{fmtDate(c.date)}</td>
                        {!isPropertyView && <td>{getPropertyName(c.propertyId)}</td>}
                        <td>{c.description}</td>
                        <td>{c.contributor}</td>
                        <td>{c.sourceAccount}</td>
                        <td style={{ 
                          textAlign: "right", 
                          fontWeight: 700,
                          color: c.amount < 0 ? "#DC2626" : "inherit"
                        }}>
                          {c.amount < 0 ? "-" : ""}{fmt(Math.abs(c.amount))}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Development & Service Charges Ledger */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-h">
          <div className="card-t">Development & Service Charges Ledger</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 12, color: "var(--tx3)" }}>
              Total: <strong>{fmt(totals.charges)}</strong>
            </div>
            {isPropertyView && (
              <button 
                className="btn btn-p"
                onClick={() => setChargeDrawer({ charge: null })}
              >
                + Add Charge
              </button>
            )}
          </div>
        </div>
        <div style={{ padding: "0 0 12px" }}>
          {filteredCharges.length === 0 ? (
            <EmptyState message="No development or service charges recorded" />
          ) : (
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    {!isPropertyView && <th>Property</th>}
                    <th>Description</th>
                    <th>Type</th>
                    <th style={{ textAlign: "right" }}>Amount (AED)</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCharges
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .map((c) => (
                      <tr 
                        key={c.id}
                        onClick={() => isPropertyView && setChargeDrawer({ charge: c })}
                        style={{ cursor: isPropertyView ? "pointer" : "default" }}
                      >
                        <td>{fmtDate(c.date)}</td>
                        {!isPropertyView && <td>{getPropertyName(c.propertyId)}</td>}
                        <td>{c.description}</td>
                        <td>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: "2px 8px",
                              borderRadius: 10,
                              background: c.type === "Development" ? "#DBEAFE" : "#FEF3C7",
                              color: c.type === "Development" ? "#1E40AF" : "#B45309",
                            }}
                          >
                            {c.type}
                          </span>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(c.amount)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Equity Transfers Section (Property View Only) */}
      {isPropertyView && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-h">
            <div className="card-t">Equity Transfer History</div>
            <button 
              className="btn btn-p"
              onClick={() => setTransferDrawerOpen(true)}
            >
              Transfer Equity
            </button>
          </div>
          <div style={{ padding: "0 0 12px" }}>
            {filteredTransfers.length === 0 ? (
              <EmptyState message="No equity transfers recorded" />
            ) : (
              <div className="tbl">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>From</th>
                      <th>To</th>
                      <th>Percentage</th>
                      <th>Revenue Start</th>
                      <th style={{ textAlign: "right" }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTransfers
                      .sort((a, b) => new Date(b.date) - new Date(a.date))
                      .map((t) => (
                        <tr key={t.id}>
                          <td>{fmtDate(t.date)}</td>
                          <td>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                padding: "2px 8px",
                                borderRadius: 10,
                                background: t.type === "BuyOut" ? "#DBEAFE" : "#D1FAE5",
                                color: t.type === "BuyOut" ? "#1E40AF" : "#065F46",
                              }}
                            >
                              {t.type === "BuyOut" ? "Buy Out" : "Gift"}
                            </span>
                          </td>
                          <td>{t.fromOwner}</td>
                          <td>{t.toOwner}</td>
                          <td>{t.percentage}%</td>
                          <td>
                            {t.revenueStartDate ? (
                              <span style={{ fontSize: 12, color: "var(--ac)" }}>
                                {fmtDate(t.revenueStartDate)}
                              </span>
                            ) : (
                              <span style={{ fontSize: 12, color: "var(--tx3)" }}>Same as transfer</span>
                            )}
                          </td>
                          <td style={{ textAlign: "right", fontWeight: 700 }}>
                            {t.amount ? fmt(t.amount) : "—"}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Actions Card (Property View Only) */}
      {isPropertyView && (
        <div className="card">
          <div className="card-h">
            <div className="card-t">Actions</div>
          </div>
          <div style={{ padding: 16, display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button 
              className="btn btn-p"
              onClick={() => setContributionDrawer({ contribution: null })}
            >
              + Add Contribution
            </button>
            <button 
              className="btn btn-p"
              onClick={() => setChargeDrawer({ charge: null })}
            >
              + Add Charge
            </button>
            <button 
              className="btn"
              onClick={() => setTransferDrawerOpen(true)}
            >
              ↔ Transfer Equity
            </button>
          </div>
        </div>
      )}

      {/* Property Breakdown - Only show in All Properties view */}
      {!isPropertyView && (
        <div className="card">
          <div className="card-h">
            <div className="card-t">Property Breakdown</div>
          </div>
          <div style={{ padding: "12px 16px" }}>
            {propertyIds.length === 0 ? (
              <EmptyState message="No capital history data available" />
            ) : (
              <div style={{ display: "grid", gap: 16 }}>
                {propertyIds.map((propId) => {
                  const propContributions = contributionsByProperty[propId] || [];
                  const propCharges = chargesByProperty[propId] || [];
                  const propTotalContrib = propContributions.reduce((s, c) => s + c.amount, 0);
                  const propTotalCharges = propCharges.reduce((s, c) => s + c.amount, 0);
                  const propNet = propTotalContrib - propTotalCharges;

                  return (
                    <div
                      key={propId}
                      style={{
                        padding: 14,
                        background: "var(--sf2)",
                        borderRadius: 10,
                        border: "1px solid var(--bd)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 10,
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{getPropertyName(propId)}</div>
                        <button
                          className="btn"
                          style={{ fontSize: 11 }}
                          onClick={() => setNav("capital", propId)}
                        >
                          View Details →
                        </button>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                          gap: 12,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 10, color: "var(--tx3)", textTransform: "uppercase" }}>
                            Contributions
                          </div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: "#065F46" }}>
                            {fmt(propTotalContrib)}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: 10, color: "var(--tx3)", textTransform: "uppercase" }}>
                            Charges
                          </div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: "#B45309" }}>
                            {fmt(propTotalCharges)}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: 10, color: "var(--tx3)", textTransform: "uppercase" }}>
                            Net Position
                          </div>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 700,
                              color: propNet >= 0 ? "#065F46" : "#DC2626",
                            }}
                          >
                            {fmt(propNet)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Drawers */}
      {contributionDrawer && (
        <CapitalContributionDrawer
          contribution={contributionDrawer.contribution}
          property={selectedProperty}
          onClose={() => setContributionDrawer(null)}
          onSave={handleSaveContribution}
          onDelete={handleDeleteContribution}
        />
      )}

      {chargeDrawer && (
        <DevelopmentChargeDrawer
          charge={chargeDrawer.charge}
          property={selectedProperty}
          onClose={() => setChargeDrawer(null)}
          onSave={handleSaveCharge}
          onDelete={handleDeleteCharge}
        />
      )}

      {transferDrawerOpen && selectedProperty && (
        <EquityTransferDrawer
          property={selectedProperty}
          onClose={() => setTransferDrawerOpen(false)}
          onTransfer={handleTransferEquity}
        />
      )}
    </>
  );
}
