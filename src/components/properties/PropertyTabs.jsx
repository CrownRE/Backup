import { useState } from "react";
import { UnitsTab } from "./UnitsTab";
import { TasksTab } from "./TasksTab";
import { MaintenanceTab } from "./MaintenanceTab";
import { DocumentsTab } from "./DocumentsTab";

const TABS = [
  { id: "units", label: "Units" },
  { id: "tasks", label: "Tasks" },
  { id: "maintenance", label: "Maintenance" },
  { id: "documents", label: "Documents" },
];

export function PropertyTabs({ property, dark }) {
  const [activeTab, setActiveTab] = useState("units");

  return (
    <div style={{ padding: "0 14px 14px" }}>
      {/* Tab Navigation */}
      <div
        style={{
          display: "flex",
          gap: 4,
          borderBottom: "1px solid var(--bd)",
          marginBottom: 16,
        }}
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: "10px 16px",
              fontSize: 12,
              fontWeight: activeTab === tab.id ? 700 : 500,
              color: activeTab === tab.id ? "var(--ac)" : "var(--tx2)",
              background: "transparent",
              border: "none",
              borderBottom: `2px solid ${activeTab === tab.id ? "var(--ac)" : "transparent"}`,
              cursor: "pointer",
              transition: "all 0.2s",
              marginBottom: -1,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === "units" && <UnitsTab property={property} dark={dark} />}
        {activeTab === "tasks" && <TasksTab property={property} dark={dark} />}
        {activeTab === "maintenance" && <MaintenanceTab property={property} dark={dark} />}
        {activeTab === "documents" && <DocumentsTab property={property} dark={dark} />}
      </div>
    </div>
  );
}
