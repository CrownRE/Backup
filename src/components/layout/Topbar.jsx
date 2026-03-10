import { useApp, useNav }  from "../../context/AppContext";
import { ROLES }            from "../../constants/roles";
import { NAV_ITEMS }        from "../../constants/navigation";
import { TODAY_DISPLAY }    from "../../utils/dates";

export function Topbar() {
  const { role, setRole, dark, setDark, ownerName, setOwnerName, owners } = useApp();
  const { nav } = useNav();
  const r       = ROLES.find((x) => x.id === role);
  const navItem = (NAV_ITEMS[role] || []).find((n) => n.id === nav);

  const displayName = role === "owner" && ownerName ? ownerName : r?.user || "";

  return (
    <div className="tb">
      <div className="tb-l">
        <span className="tb-title">{navItem?.l || "Dashboard"}</span>
        <span className="tb-date">{TODAY_DISPLAY}</span>
      </div>
      <div className="tb-r">
        <div>
          <div className="tb-unm">{displayName}</div>
          <div className="tb-url">{r?.sub}</div>
        </div>
        {role === "owner" && owners && owners.length > 0 && (
          <select
            className="rl-sel"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            title="Select owner identity"
          >
            <option value="">— Select Owner —</option>
            {owners.map((o) => (
              <option key={o.id} value={o.name}>{o.name}</option>
            ))}
          </select>
        )}
        <select
          className="rl-sel"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          {ROLES.map((x) => (
            <option key={x.id} value={x.id}>{x.icon} {x.label}</option>
          ))}
        </select>
        <button className="th-btn" onClick={() => setDark((d) => !d)}>
          {dark ? "☀️" : "🌙"}
        </button>
      </div>
    </div>
  );
}
