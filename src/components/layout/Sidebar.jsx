import { useApp, useNav }    from "../../context/AppContext";
import { ROLES }              from "../../constants/roles";
import { NAV_ITEMS }          from "../../constants/navigation";
import { useBadgeCounts }     from "../../hooks/useBadgeCounts";

export function Sidebar() {
  const { role, collapsed, setCollapsed, drawer, openNewLease, closeDrawer } = useApp();
  const { nav, setNav } = useNav();
  const { getCount } = useBadgeCounts();
  const r     = ROLES.find((x) => x.id === role);
  const items = NAV_ITEMS[role] || [];

  const handleClick = (item) => {
    if (item.action === "drawer" && item.id === "new-lease") {
      // Toggle drawer: close if already open, open if closed
      if (drawer === "new-lease") {
        closeDrawer();
      } else {
        openNewLease();
      }
    } else {
      setNav(item.id);
    }
  };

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
          const count = getCount(item.id);
          return (
            <div
              key={item.id}
              className={`ni ${nav === item.id || (item.id === "new-lease" && drawer === "new-lease") ? "on" : ""}`}
              onClick={() => handleClick(item)}
              title={item.l}
            >
              <div className="ni-ic">{item.i}</div>
              <span className="ni-lb">{item.l}</span>
              {count && <span className="ni-bd">{count}</span>}
            </div>
          );
        })}
      </div>

      <div className="sb-ft">v0.1.0 · Schema v3.0 · Sharjah UAE</div>
    </div>
  );
}
