import { lazy, Suspense } from "react";
import { useApp, useNav }      from "./context/AppContext";
import { AdminDashboard }      from "./dashboards/AdminDashboard";
import { LeasingDashboard }    from "./dashboards/LeasingDashboard";
import { AccountantDashboard } from "./dashboards/AccountantDashboard";
import { ManagerDashboard }    from "./dashboards/ManagerDashboard";
import { OwnerDashboard }      from "./dashboards/OwnerDashboard";
import { ChequesPage }         from "./pages/ChequesPage";
import { RenewalsPage }        from "./pages/RenewalsPage";
import { TransfersPage }       from "./pages/TransfersPage";
import { CourtsPage }          from "./pages/CourtsPage";
import { CalendarPage }        from "./pages/CalendarPage";
import { ReportsPage }         from "./pages/ReportsPage";
import { PropertiesPage }      from "./pages/PropertiesPage";
import { TenantsPage }         from "./pages/TenantsPage";
import { UnitsPage }           from "./pages/UnitsPage";
import { OwnersPage }          from "./pages/OwnersPage";
import { FinancePage }         from "./pages/FinancePage";
import { CollectionPage }      from "./pages/CollectionPage";
import { ContractsPage }      from "./pages/ContractsPage";
import { MaintenancePage }           from "./pages/MaintenancePage";
import { CapitalHistoryPage }        from "./pages/finance/CapitalHistoryPage";
import { UserGuidePage }            from "./pages/UserGuidePage";

// Lazy load heavy components for better initial load performance
const OwnerStatementsPage = lazy(() => import("./pages/finance/OwnerStatementsPage"));
const ChequeScheduleWizardPage = lazy(() => import("./pages/ChequeScheduleWizardPage"));

// Simple fallback for lazy-loaded components
const LazyFallback = () => (
  <div style={{ 
    display: "flex", 
    alignItems: "center", 
    justifyContent: "center", 
    height: "100%",
    color: "var(--tx3)",
    fontSize: 14
  }}>
    Loading...
  </div>
);

const DASHBOARDS = {
  admin:      <AdminDashboard />,
  leasing:    <LeasingDashboard />,
  accountant: <AccountantDashboard />,
  manager:    <ManagerDashboard />,
  owner:      <OwnerDashboard />,
};

// Role-based nav guard — owner/leasing/accountant cannot access restricted pages
const ROLE_NAV = {
  admin:      null, // unrestricted
  manager:    new Set(["dashboard","properties","owners","tenants","contracts","verify","cheques","collections","finance","statements","capital","courts","maintenance","calendar","reports","renewals","transfers","collection","user-guide"]),
  leasing:    new Set(["dashboard","properties","tenants","contracts","collections","cheques","calendar","reports","renewals","user-guide"]),
  accountant: new Set(["dashboard","deposits","verify","cheques","finance","statements","capital","calendar","reports","user-guide"]),
  owner:      new Set(["dashboard","properties","transfers","calendar","statements","user-guide"]),
};

export function Router() {
  const { role } = useApp();
  const { nav }  = useNav();

  // Guard: redirect to dashboard if nav is not in the role's allowed set
  const allowed = ROLE_NAV[role];
  if (allowed && !allowed.has(nav)) return DASHBOARDS[role] || DASHBOARDS.admin;

  if (nav === "dashboard")  return DASHBOARDS[role] || DASHBOARDS.admin;
  if (nav === "calendar")   return <CalendarPage />;
  if (nav === "reports")    return <ReportsPage />;
  if (nav === "renewals")   return <RenewalsPage />;
  if (nav === "transfers")  return <TransfersPage />;
  if (nav === "courts")     return <CourtsPage />;
  if (nav === "statements") return (
    <Suspense fallback={<LazyFallback />}>
      <OwnerStatementsPage />
    </Suspense>
  );
  if (nav === "capital") return <CapitalHistoryPage />;
  if (nav === "tenants")    return <TenantsPage />;
  if (nav === "contracts")  return <ContractsPage />;
  if (nav === "owners")     return <OwnersPage />;
  if (nav === "finance")     return <FinancePage />;
  if (nav === "collection")    return <CollectionPage />;
  if (nav === "cheque-wizard") return (
    <Suspense fallback={<LazyFallback />}>
      <ChequeScheduleWizardPage />
    </Suspense>
  );
  if (nav === "maintenance")  return <MaintenancePage />;
  if (nav === "user-guide")   return <UserGuidePage />;
  if (nav === "units")        return <UnitsPage />;

  // Properties — owner sees their portfolio dashboard; others see full properties page
  if (nav === "properties") return role === "owner" ? <OwnerDashboard /> : <PropertiesPage />;

  // Cheque variants (filtered by page context)
  if (["cheques", "collections", "deposits", "verify"].includes(nav)) {
    return <ChequesPage pageId={nav} />;
  }

  return DASHBOARDS[role] || DASHBOARDS.admin;
}
