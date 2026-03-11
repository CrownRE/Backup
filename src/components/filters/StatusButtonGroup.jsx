/** Reusable status/tab button group filter. */
export function StatusButtonGroup({ options, value, onChange, style, buttonStyle }) {
  return (
    <div style={{ display: "flex", gap: 4, ...style }}>
      {options.map((s) => (
        <button
          key={s}
          className={`btn ${value === s ? "btn-p" : ""}`}
          style={{ fontSize: 11, padding: "4px 10px", ...buttonStyle }}
          onClick={() => onChange(s)}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
