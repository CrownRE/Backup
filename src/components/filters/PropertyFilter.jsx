/** Reusable property dropdown filter. valueKey defaults to "name"; pass "id" for ID-based filters. */
export function PropertyFilter({ properties, value, onChange, valueKey = "name", style }) {
  return (
    <select className="form-in" style={{ minWidth: 160, ...style }} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="All">All Properties</option>
      {properties.map((p) => <option key={p.id} value={p[valueKey]}>{p.name}</option>)}
    </select>
  );
}
