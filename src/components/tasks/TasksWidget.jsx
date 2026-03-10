import { useState, useEffect } from "react";
import { useNav, useApp } from "../../context/AppContext";
import { ROLE_TASKS }     from "../../data/tasks";
import { PriBadge }       from "../ui/Badge";

export function TasksWidget({ role }) {
  const { setNav } = useNav();
  const { dynamicTasks, dismissTask } = useApp();

  const [staticDone, setStaticDone] = useState({});

  useEffect(() => { setStaticDone({}); }, [role]);

  const staticTasks = (ROLE_TASKS[role] || []).map((t) => ({
    ...t,
    done:    staticDone[t.id] ?? false,
    dynamic: false,
  }));

  // Dynamic tasks visible to the role that owns them (targetRole) or admin
  const dynTasks = dynamicTasks
    .filter((t) => !t.done && (t.targetRole === role || role === "admin"))
    .map((t) => ({ ...t, dynamic: true }));

  const allTasks = [...dynTasks, ...staticTasks];
  const pending  = allTasks.filter((t) => !t.done).length;

  const toggle = (e, t) => {
    e.stopPropagation();
    if (t.dynamic) {
      dismissTask(t.id);
    } else {
      setStaticDone((d) => ({ ...d, [t.id]: !d[t.id] }));
    }
  };

  return (
    <div className="tsk-card">
      <div className="tsk-hd">
        <span className="tsk-ht">
          📋 Today's Tasks
          {pending > 0 && <span className="tsk-hb">{pending}</span>}
        </span>
        <span style={{ fontSize: 11, color: "var(--tx3)" }}>
          {allTasks.filter((t) => t.done).length}/{allTasks.length} done
        </span>
      </div>

      {allTasks.map((t) => (
        <div key={t.id} className={`tsk-row ${t.done ? "done-r" : ""}`}>
          <div className={`tsk-ck ${t.done ? "done" : ""}`} onClick={(e) => toggle(e, t)}>
            {t.done ? "✓" : ""}
          </div>
          <span className="tsk-tx" onClick={() => !t.done && setNav(t.nav)}>
            {t.dynamic && (
              <span style={{ fontSize: 9, fontWeight: 700, color: "#DC2626", background: "#FEF2F2", padding: "1px 5px", borderRadius: 4, marginRight: 5 }}>
                NEW
              </span>
            )}
            {t.text}
          </span>
          <PriBadge p={t.pri} />
        </div>
      ))}
    </div>
  );
}
