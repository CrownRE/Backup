/** Reusable owner dropdown filter. */
export function OwnerFilter({ owners, value, onChange, style }) {
  return (
    <select className="form-in" style={{ minWidth: 140, ...style }} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="All">All Owners</option>
      {owners.map((o) => <option key={o.id} value={o.name}>{o.name}</option>)}
    </select>
  );
}
