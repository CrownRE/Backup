import { useApp, useNav }  from "../../context/AppContext";
import { NAV_ITEMS }        from "../../constants/navigation";
import { useBadgeCounts }   from "../../hooks/useBadgeCounts";

export function BottomNav() {
  const { role }    = useApp();
  const { nav, setNav } = useNav();
  const { getCount }    = useBadgeCounts();
  const items = NAV_ITEMS[role] || [];

  return (
    <div className="bna">
      {items.filter((item) => !item.group).map((item) => {
        const count = getCount(item.id);
        return (
          <div
            key={item.id}
            className={`bn-it ${nav === item.id ? "on" : ""}`}
            onClick={() => setNav(item.id)}
          >
            <div className="bn-iw">
              <span className="bn-ic">{item.i}</span>
              {count && <span className="bn-cnt">{count}</span>}
            </div>
            <span className="bn-lb">{item.l}</span>
          </div>
        );
      })}
    </div>
  );
}
