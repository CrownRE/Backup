import { useState, useMemo } from "react";
import { useApp, useNav } from "../../context/AppContext";
import { Badge, EmptyState } from "../ui/Badge";
import { ROLE_TASKS } from "../../data/tasks";

export function TasksTab({ property, dark }) {
  const { role, dynamicTasks } = useApp();
  const { setNav } = useNav();
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTask, setNewTask] = useState({ text: "", pri: "Medium" });

  // Filter tasks related to this property
  const propertyTasks = useMemo(() => {
    const roleTasks = ROLE_TASKS[role] || [];
    // Match tasks that mention the property name
    return roleTasks.filter((t) => t.text.toLowerCase().includes(property.name.toLowerCase()));
  }, [property.name, role]);

  // Get priority badge
  const getPriorityBadge = (pri) => {
    const styles = {
      Urgent: { bg: "#FEE2E2", color: "#B91C1C" },
      High: { bg: "#FFFBEB", color: "#A16207" },
      Medium: { bg: "#DBEAFE", color: "#1E40AF" },
    };
    const style = styles[pri] || styles.Medium;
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
        {pri}
      </span>
    );
  };

  const handleAddTask = () => {
    if (!newTask.text.trim()) return;
    // In a real implementation, this would add to dynamicTasks
    setShowAddTask(false);
    setNewTask({ text: "", pri: "Medium" });
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em" }}>
          Property Tasks ({propertyTasks.length})
        </div>
        <button className="btn btn-p" style={{ fontSize: 11 }} onClick={() => setShowAddTask(true)}>
          + Add Task
        </button>
      </div>

      {showAddTask && (
        <div
          style={{
            padding: 12,
            background: "var(--sf2)",
            borderRadius: 8,
            border: "1px solid var(--bd)",
            marginBottom: 12,
          }}
        >
          <div style={{ marginBottom: 8 }}>
            <input
              type="text"
              className="form-in"
              placeholder="Enter task description..."
              value={newTask.text}
              onChange={(e) => setNewTask({ ...newTask, text: e.target.value })}
              style={{ marginBottom: 8 }}
            />
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 11, color: "var(--tx3)" }}>Priority:</span>
              {["Urgent", "High", "Medium"].map((pri) => (
                <button
                  key={pri}
                  className={`rad-btn ${newTask.pri === pri ? "on" : ""}`}
                  onClick={() => setNewTask({ ...newTask, pri })}
                  style={{ fontSize: 10, padding: "4px 10px" }}
                >
                  {pri}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-p" style={{ fontSize: 11 }} onClick={handleAddTask}>
              Save Task
            </button>
            <button className="btn" style={{ fontSize: 11 }} onClick={() => setShowAddTask(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {propertyTasks.length === 0 ? (
        <EmptyState message="No tasks assigned to this property" />
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {propertyTasks.map((task) => (
            <div
              key={task.id}
              onClick={() => task.nav && setNav(task.nav)}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                padding: "12px 14px",
                borderRadius: 8,
                background: "var(--sf2)",
                border: "1px solid var(--bd)",
                cursor: task.nav ? "pointer" : "default",
                transition: "all 0.2s",
              }}
            >
              <div
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 5,
                  border: "2px solid var(--bd2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  marginTop: 1,
                  cursor: "pointer",
                }}
              >
                {/* Checkbox placeholder */}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: "var(--tx)", lineHeight: 1.45 }}>{task.text}</div>
                {task.nav && (
                  <div style={{ fontSize: 10, color: "var(--ac)", marginTop: 4 }}>Go to {task.nav} →</div>
                )}
              </div>
              {getPriorityBadge(task.pri)}
            </div>
          ))}
        </div>
      )}

      <button
        className="btn"
        style={{ marginTop: 12, fontSize: 11, width: "100%" }}
        onClick={() => setNav("dashboard")}
      >
        View All Tasks →
      </button>
    </div>
  );
}

