import { useApp, useNav } from "../../context/AppContext";
import { ROLES }          from "../../constants/roles";
import { NAV_ITEMS }      from "../../constants/navigation";
import { TODAY }          from "../../utils/dates";

export function Sidebar() {
  const { role, collapsed, setCollapsed, cheques, contracts, transfers, courts } = useApp();
  const { nav, setNav } = useNav();
  const r     = ROLES.find((x) => x.id === role);
  const items = NAV_ITEMS[role] || [];

  function getBadge(itemId) {
    switch (itemId) {
      case "cheques":
      case "collections":
        return cheques.filter((c) => c.status === "Returned").length || null;
      case "renewals":
      case "contracts": {
        const count = contracts.filter((c) => {
          if (c.status !== "Active") return false;
          const d = Math.ceil((new Date(c.leaseEnd + "T00:00:00") - new Date(TODAY + "T00:00:00")) / 86400000);
          return d <= 90;
        }).length;
        return count || null;
      }
      case "transfers":
        return transfers.filter((t) => t.status === "Pending").length || null;
      case "courts":
        return courts.filter((c) => c.status !== "Closed" && c.status !== "Settled").length || null;
      case "deposits":
        return cheques.filter((c) => c.status === "Collected").length || null;
      case "verify":
        return cheques.filter((c) => ["Deposited", "Pending Verification"].includes(c.status)).length || null;
      default:
        return null;
    }
  }

  return (
    <div className={`sb ${collapsed ? "col" : ""}`}>
      {/* Logo */}
      <div className="sb-top">
        <div className="logo-ic">🏠</div>
        <div style={{ overflow: "hidden", whiteSpace: "nowrap" }}>
          <div className="logo-nm">Crown Real Estate</div>
          <div className="logo-sb">Sharjah</div>
        </div>
      </div>

      {/* Collapse toggle */}
      <button className="col-btn" onClick={() => setCollapsed((c) => !c)}>
        {collapsed ? "›" : "‹"}
      </button>

      {/* User */}
      <div className="sb-usr">
        <div className="av">{r.icon}</div>
        <div style={{ overflow: "hidden" }}>
          <div className="u-n">{r.user}</div>
          <div className="u-r">{r.sub}</div>
        </div>
      </div>

      {/* Nav items */}
      <div className="sb-nav">
        {items.map((item) => {
          if (item.group) {
            return (
              <div key={`grp-${item.group}`} className="nav-grp">
                {!collapsed && item.group}
              </div>
            );
          }
          return (
            <div
              key={item.id}
              className={`ni ${nav === item.id ? "on" : ""}`}
              onClick={() => setNav(item.id)}
              title={item.l}
            >
              <div className="ni-ic">{item.i}</div>
              <span className="ni-lb">{item.l}</span>
              {getBadge(item.id) && <span className="ni-bd">{getBadge(item.id)}</span>}
            </div>
          );
        })}
      </div>

      <div className="sb-ft">v0.1.0 · Schema v3.0 · Sharjah UAE</div>
    </div>
  );
}
