import { createContext, useContext, useState, useEffect, useMemo } from "react";
import { FinanceProvider,    useFinanceContext    } from "./FinanceContext";
import { EntityProvider,     useEntityContext     } from "./EntityContext";
import { OperationsProvider, useOperationsContext } from "./OperationsContext";
import { usePersisted } from "./contextUtils";

const AppCtx   = createContext(null);
const ThemeCtx = createContext(false);
const NavCtx   = createContext(null);

export const useDark = () => useContext(ThemeCtx);
export const useNav  = () => useContext(NavCtx);
export const useApp  = () => useContext(AppCtx);

// Inner bridge: sits inside all 3 sub-providers so it can call their hooks,
// then merges everything into the single flat AppCtx value that all consumers expect.
function AppCtxBridge({ authNav, children }) {
  const finance    = useFinanceContext();
  const entity     = useEntityContext();
  const operations = useOperationsContext();

  // Memoize value to prevent unnecessary re-renders of all consumers
  const value = useMemo(() => ({
    ...authNav, ...finance, ...entity, ...operations
  }), [authNav, finance, entity, operations]);

  return (
    <AppCtx.Provider value={value}>
      {children}
    </AppCtx.Provider>
  );
}

export function AppProvider({ children }) {
  const [role,      setRole]      = usePersisted("alwan_role", "admin");
  const [nav,       setNav_]      = useState("dashboard");
  const [navParam,  setNavParam]  = useState(null);
  const [dark,      setDark]      = usePersisted("alwan_dark", false);
  const [collapsed, setCollapsed] = useState(false);
  const [ownerName, setOwnerName] = usePersisted("alwan_owner_name", "");
  const [drawer,    setDrawer]    = useState(null); // 'new-lease' | null

  const setNav = (page, param = null) => {
    setNav_(page);
    setNavParam(param);
  };

  // Reset nav to dashboard on role change
  useEffect(() => setNav("dashboard"), [role]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync theme class to document
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }, [dark]);

  const authNav = {
    role, setRole,
    dark, setDark,
    collapsed, setCollapsed,
    ownerName, setOwnerName,
    drawer, setDrawer,
    openNewLease: () => setDrawer('new-lease'),
    closeDrawer: () => setDrawer(null),
  };

  return (
    <ThemeCtx.Provider value={dark}>
      <NavCtx.Provider value={{ nav, setNav, navParam }}>
        <FinanceProvider role={role}>
          <EntityProvider>
            <OperationsProvider>
              <AppCtxBridge authNav={authNav}>
                {children}
              </AppCtxBridge>
            </OperationsProvider>
          </EntityProvider>
        </FinanceProvider>
      </NavCtx.Provider>
    </ThemeCtx.Provider>
  );
}
