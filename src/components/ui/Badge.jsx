import { useDark } from "../../context/AppContext";
import { getStatusColor } from "../../constants/statusColors";

export function Badge({ s }) {
  const dark = useDark();
  const col  = getStatusColor(s, dark);
  return (
    <span className="bdg" style={{ background: col.bg, color: col.c }}>
      {s}
    </span>
  );
}

export function PriBadge({ p }) {
  const cls = { Urgent: "pr-u", High: "pr-h", Medium: "pr-m" }[p] || "pr-m";
  return <span className={cls}>{p}</span>;
}

export function SortTh({ label, k, sort, setSort }) {
  const active = sort.k === k;
  const toggle = () =>
    setSort((s) => ({ k, d: s.k === k && s.d === "asc" ? "desc" : "asc" }));
  return (
    <th onClick={toggle}>
      {label}
      <span className={`sort-ic ${active ? "on" : ""}`}>
        {active ? (sort.d === "asc" ? " ↑" : " ↓") : " ↕"}
      </span>
    </th>
  );
}

export function VTog({ opts, val, set }) {
  return (
    <div className="vtog">
      {opts.map((o) => {
        const v = o?.v ?? o;
        const l = o?.l ?? o;
        return (
          <button key={v} className={`vtog-btn ${val === v ? "on" : ""}`} onClick={() => set(v)}>
            {l}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({ icon = "📭", message, sub }) {
  return (
    <div style={{ textAlign: "center", padding: "48px 16px", color: "var(--tx3)" }}>
      <div style={{ fontSize: 32 }}>{icon}</div>
      <div style={{ marginTop: 8, fontWeight: 600, color: "var(--tx2)" }}>{message}</div>
      {sub && <div style={{ marginTop: 4, fontSize: 13 }}>{sub}</div>}
    </div>
  );
}

export function StatCard({ icon, iconBg, label, value, sub }) {
  return (
    <div className="sc">
      <div className="s-ic" style={{ background: iconBg }}>{icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="s-lb">{label}</div>
        <div className="s-vl">{value}</div>
        {sub && <div className="s-sb">{sub}</div>}
      </div>
    </div>
  );
}

export function Alert({ type = "r", children }) {
  return <div className={`al al-${type}`}>{children}</div>;
}
