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

export function StatCard({ icon, iconBg, label, value, sub, sparkline }) {
  return (
    <div className="sc">
      <div className="s-ic" style={{ background: iconBg }}>{icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="s-lb">{label}</div>
        <div className="s-vl">{value}</div>
        {sub && <div className="s-sb">{sub}</div>}
        {sparkline}
      </div>
    </div>
  );
}

export function Alert({ type = "r", children }) {
  return <div className={`al al-${type}`}>{children}</div>;
}

/** SVG sparkline — normalises `data` array into a small polyline chart. */
export function MiniSparkline({ data, color = "var(--ac)", height = 28 }) {
  if (!data || data.length < 2) return null;
  const w = 80;
  const h = height;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 6) - 3;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg width={w} height={h} style={{ display: "block", marginTop: 5, opacity: 0.75 }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Confirm modal for destructive / irreversible actions. */
export function ConfirmModal({ title, message, confirmLabel = "Confirm", danger = false, onConfirm, onCancel }) {
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,.55)",
      zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
    }}>
      <div className="modal">
        <div className="modal-h">
          <span className="modal-t">{title}</span>
        </div>
        <div className="modal-bd">
          <p style={{ fontSize: 13, color: "var(--tx2)", lineHeight: 1.6 }}>{message}</p>
        </div>
        <div className="modal-ft">
          <button className="btn" onClick={onCancel}>Cancel</button>
          <button className={`btn ${danger ? "btn-d" : "btn-p"}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Animated skeleton placeholder row for tables. */
export function SkeletonRow({ cols = 5 }) {
  const widths = ["75%", "55%", "45%", "35%", "50%"];
  return (
    <tr>
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i}>
          <span className="skel" style={{ height: 13, width: widths[i % widths.length] }} />
        </td>
      ))}
    </tr>
  );
}

/** Animated skeleton placeholder for stat cards. */
export function SkeletonCard() {
  return (
    <div className="sc">
      <span className="skel" style={{ width: 48, height: 48, borderRadius: 12, flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <span className="skel" style={{ height: 11, width: "50%", marginBottom: 7 }} />
        <span className="skel" style={{ height: 20, width: "65%" }} />
      </div>
    </div>
  );
}
