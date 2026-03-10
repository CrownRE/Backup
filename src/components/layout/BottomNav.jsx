import { useApp, useNav } from "../../context/AppContext";
import { NAV_ITEMS }      from "../../constants/navigation";
import { TODAY }          from "../../utils/dates";

export function BottomNav() {
  const { role, cheques, contracts, transfers, courts } = useApp();
  const { nav, setNav } = useNav();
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
    <div className="bna">
      {items.filter((item) => !item.group).map((item) => (
        <div
          key={item.id}
          className={`bn-it ${nav === item.id ? "on" : ""}`}
          onClick={() => setNav(item.id)}
        >
          <div className="bn-iw">
            <span className="bn-ic">{item.i}</span>
            {getBadge(item.id) && <span className="bn-dot" />}
          </div>
          <span className="bn-lb">{item.l}</span>
        </div>
      ))}
    </div>
  );
}
