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
import { ChequeScheduleWizardPage } from "./pages/ChequeScheduleWizardPage";

const DASHBOARDS = {
  admin:      <AdminDashboard />,
  leasing:    <LeasingDashboard />,
  accountant: <AccountantDashboard />,
  manager:    <ManagerDashboard />,
  owner:      <OwnerDashboard />,
};

export function Router() {
  const { role } = useApp();
  const { nav }  = useNav();

  if (nav === "dashboard")  return DASHBOARDS[role] || DASHBOARDS.admin;
  if (nav === "calendar")   return <CalendarPage />;
  if (nav === "reports")    return <ReportsPage />;
  if (nav === "renewals")   return <RenewalsPage />;
  if (nav === "transfers")  return <TransfersPage />;
  if (nav === "courts")     return <CourtsPage />;
  if (nav === "statements") return <ReportsPage />;
  if (nav === "tenants")    return <TenantsPage />;
  if (nav === "contracts")  return <ContractsPage />;
  if (nav === "owners")     return <OwnersPage />;
  if (nav === "finance")     return <FinancePage />;
  if (nav === "collection")    return <CollectionPage />;
  if (nav === "cheque-wizard") return <ChequeScheduleWizardPage />;
  if (nav === "maintenance")  return <MaintenancePage />;
  if (nav === "units")        return <UnitsPage />;

  // Properties — owner sees their portfolio dashboard; others see full properties page
  if (nav === "properties") return role === "owner" ? <OwnerDashboard /> : <PropertiesPage />;

  // Cheque variants (filtered by page context)
  if (["cheques", "collections", "deposits", "verify"].includes(nav)) {
    return <ChequesPage pageId={nav} />;
  }

  return DASHBOARDS[role] || DASHBOARDS.admin;
}
