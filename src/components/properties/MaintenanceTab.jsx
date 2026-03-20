import { useState } from "react";
import { useApp } from "../../context/AppContext";
import { EmptyState } from "../ui/Badge";
import { fmt, fmtDate } from "../../utils/format";
import { Drawer } from "../layout/Drawer";

export function MaintenanceTab({ property, dark }) {
  const { maintenanceLogs, logMaintenance, role } = useApp();
  const [showAddLog, setShowAddLog] = useState(false);
  const [newLog, setNewLog] = useState({
    description: "",
    cost: "",
    provider: "",
    date: new Date().toISOString().split("T")[0],
    paidFromReserve: false,
    status: "Completed",
  });

  const propLogs = maintenanceLogs[property.id] || [];

  const handleAddLog = () => {
    if (!newLog.description.trim() || !newLog.cost) return;

    const logEntry = {
      id: `m-${Date.now()}`,
      propId: property.id,
      description: newLog.description,
      cost: Number(newLog.cost),
      provider: newLog.provider,
      date: newLog.date,
      paidFromReserve: newLog.paidFromReserve,
      status: newLog.status,
    };

    logMaintenance(property.id, logEntry);
    setShowAddLog(false);
    setNewLog({
      description: "",
      cost: "",
      provider: "",
      date: new Date().toISOString().split("T")[0],
      paidFromReserve: false,
      status: "Completed",
    });
  };

  const getStatusBadge = (status) => {
    const styles = {
      Completed: { bg: "#ECFDF5", color: "#065F46" },
      "In Progress": { bg: "#DBEAFE", color: "#1E40AF" },
      Pending: { bg: "#FEF3C7", color: "#B45309" },
    };
    const style = styles[status] || styles.Completed;
    return (
      <span
        style={{
          fontSize: 9,
          fontWeight: 700,
          padding: "2px 7px",
          borderRadius: 8,
          background: style.bg,
          color: style.color,
        }}
      >
        {status}
      </span>
    );
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em" }}>
          Maintenance History ({propLogs.length})
        </div>
        {(role === "admin" || role === "manager") && (
          <button className="btn btn-p" style={{ fontSize: 11 }} onClick={() => setShowAddLog(true)}>
            + Log Maintenance
          </button>
        )}
      </div>

      {propLogs.length === 0 ? (
        <EmptyState message="No maintenance entries recorded for this property" />
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {propLogs.slice(0, 10).map((entry) => (
            <div
              key={entry.id}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                padding: "12px 14px",
                borderRadius: 8,
                background: "var(--sf2)",
                border: "1px solid var(--bd)",
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 12, color: "var(--tx)" }}>{entry.description}</div>
                <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 2 }}>
                  {fmtDate(entry.date)} · {entry.provider || "No provider specified"}
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 12, color: "var(--tx)" }}>{fmt(entry.cost)}</div>
                <span
                  style={{
                    fontSize: 9,
                    fontWeight: 700,
                    padding: "2px 6px",
                    borderRadius: 4,
                    background: entry.paidFromReserve ? "#DBEAFE" : "#FEF3C7",
                    color: entry.paidFromReserve ? "#1E40AF" : "#92400E",
                    marginTop: 3,
                    display: "inline-block",
                  }}
                >
                  {entry.paidFromReserve ? "From Reserve" : "Owner Expense"}
                </span>
                <div style={{ marginTop: 4 }}>{getStatusBadge(entry.status || "Completed")}</div>
              </div>
            </div>
          ))}
          {propLogs.length > 10 && (
            <div style={{ fontSize: 11, color: "var(--tx3)", textAlign: "center", padding: "8px 0" }}>
              +{propLogs.length - 10} more entries
            </div>
          )}
        </div>
      )}

      {/* Add Maintenance Log Drawer */}
      {showAddLog && (
        <Drawer title="Log Maintenance" onClose={() => setShowAddLog(false)}>
          <div className="form-row">
            <label className="form-lb required">Description</label>
            <input
              type="text"
              className="form-in"
              placeholder="e.g., HVAC repair, painting, etc."
              value={newLog.description}
              onChange={(e) => setNewLog({ ...newLog, description: e.target.value })}
            />
          </div>

          <div className="form-row">
            <label className="form-lb required">Cost (AED)</label>
            <input
              type="number"
              className="form-in"
              placeholder="0.00"
              value={newLog.cost}
              onChange={(e) => setNewLog({ ...newLog, cost: e.target.value })}
            />
          </div>

          <div className="form-row">
            <label className="form-lb">Service Provider</label>
            <input
              type="text"
              className="form-in"
              placeholder="e.g., ABC Maintenance LLC"
              value={newLog.provider}
              onChange={(e) => setNewLog({ ...newLog, provider: e.target.value })}
            />
          </div>

          <div className="form-row">
            <label className="form-lb">Date</label>
            <input
              type="date"
              className="form-in"
              value={newLog.date}
              onChange={(e) => setNewLog({ ...newLog, date: e.target.value })}
            />
          </div>

          <div className="form-row">
            <label className="form-lb">Status</label>
            <div className="rad-row">
              {["Pending", "In Progress", "Completed"].map((status) => (
                <button
                  key={status}
                  className={`rad-btn ${newLog.status === status ? "on" : ""}`}
                  onClick={() => setNewLog({ ...newLog, status })}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row">
            <label className="form-lb" style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={newLog.paidFromReserve}
                onChange={(e) => setNewLog({ ...newLog, paidFromReserve: e.target.checked })}
                style={{ width: 16, height: 16 }}
              />
              Pay from maintenance reserve
            </label>
            {newLog.paidFromReserve && (
              <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 6 }}>
                Current reserve balance: {fmt(property.maintenanceReserveBalance || 0)}
              </div>
            )}
          </div>

          <div className="drw-ft">
            <button className="btn" onClick={() => setShowAddLog(false)}>
              Cancel
            </button>
            <button
              className="btn btn-p"
              onClick={handleAddLog}
              disabled={!newLog.description.trim() || !newLog.cost}
            >
              Save Log
            </button>
          </div>
        </Drawer>
      )}
    </div>
  );
}
