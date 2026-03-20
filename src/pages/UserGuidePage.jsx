import { useState } from "react";
import { useApp }  from "../context/AppContext";

const ROLES = [
  { key: "admin",      label: "Admin",      icon: "🛡️" },
  { key: "leasing",    label: "Leasing",    icon: "🏠" },
  { key: "accountant", label: "Accountant", icon: "📊" },
  { key: "manager",    label: "Manager",    icon: "👔" },
  { key: "owner",      label: "Owner",      icon: "👤" },
];

const GUIDE = {
  admin: [
    {
      icon: "📊", title: "Dashboard",
      items: [
        "Today's collection snapshot — total collected, upcoming, overdue amounts",
        "Occupancy rate across all properties",
        "Leases expiring within 90 days and renewals pending",
        "Quick-action links to open a new lease or view overdue cheques",
      ],
    },
    {
      icon: "💰", title: "Collection",
      items: [
        "Full overview of all rent collections grouped by status (Upcoming, Due, Overdue, Collected)",
        "Bulk-deposit: mark multiple Collected cheques as Deposited in one action",
        "Filter by property, tenant, or date range",
        "Click any row to open the cheque detail drawer",
      ],
    },
    {
      icon: "🏛", title: "Properties",
      items: [
        "Add new properties and edit existing ones (name, location, deed number)",
        "View all units per property with occupancy status",
        "Open the Units bulk manager to add or update multiple units at once",
        "Log maintenance events against any property",
      ],
    },
    {
      icon: "👤", title: "Owners",
      items: [
        "Add and manage owner profiles (name, phone, email, bank details)",
        "Bank name and account are used when generating owner transfer records",
        "View all properties linked to each owner",
      ],
    },
    {
      icon: "👥", title: "Tenants",
      items: [
        "Search and filter all tenants by name, status, or property",
        "Click a tenant to open the Tenant Drawer: Details, Cheques, Contracts, Comms tabs",
        "Start a New Lease wizard from the Tenant Drawer or the New Lease sidebar item",
        "View grouped cheque history (Owner Installments → VAT → Security Deposit → Company)",
      ],
    },
    {
      icon: "📄", title: "Contracts",
      items: [
        "View all contracts with filters by status, property, and tenant search",
        "Renew: start a renewal wizard for leases expiring within 90 days",
        "Amend: adjust rent, cheque count, or terms on an active contract",
        "Terminate: end an active or pending contract with a reason and effective date",
        "Reactivate: restore a terminated contract",
        "Force Delete (admin only): permanently remove a contract and its cheques if no cheques have been collected",
      ],
    },
    {
      icon: "💳", title: "Cheques",
      items: [
        "Full payment ledger for all tenants and contracts",
        "Filter by status: Upcoming, Due, Overdue, Collected, Deposited, Cleared, Returned, Cancelled",
        "Click any cheque to record a collection, deposit, bounce, or replacement",
        "Cheques tab shows grouped sections: installments, VAT, deposit, company charges",
      ],
    },
    {
      icon: "🏦", title: "Finance",
      items: [
        "File quarterly VAT returns and view VAT summary",
        "Record expenses (maintenance costs, agency fees, etc.)",
        "Income vs expense dashboard by property and period",
        "Owner payout records and transfer history",
      ],
    },
    {
      icon: "⚖️", title: "Court Cases",
      items: [
        "Log new legal disputes against tenants (case number, court, hearing dates)",
        "Track case status: Open, Adjourned, Settled, Closed",
        "Record case notes and outcomes",
        "Court hearing dates appear in the Calendar view",
      ],
    },
    {
      icon: "🔧", title: "Maintenance",
      items: [
        "Log maintenance requests against a specific property and unit",
        "Track status: Reported, In Progress, Resolved",
        "Assign cost and contractor details",
        "Maintenance log is visible per property on the Properties page",
      ],
    },
    {
      icon: "📅", title: "Calendar",
      items: [
        "Unified view of all scheduled events: cheque due dates, lease expirations, court hearings, transfers",
        "Events are filtered to your role automatically",
        "Click any event to navigate to the relevant record",
      ],
    },
    {
      icon: "📈", title: "Reports",
      items: [
        "Income statement by property and date range",
        "Cheque collection performance report",
        "Owner payout summary",
        "Export tables to print or share",
      ],
    },
  ],

  leasing: [
    {
      icon: "📊", title: "Dashboard",
      items: [
        "Active leases count, pending contracts, and expiring leases in the next 90 days",
        "Recent new leases and renewals",
        "Quick access to start a new lease",
      ],
    },
    {
      icon: "🏛", title: "Properties",
      items: [
        "Browse all properties and their units",
        "View unit details: status (Vacant/Occupied), expected rent, floor, type",
        "Identify available units to offer to prospective tenants",
      ],
    },
    {
      icon: "👥", title: "Tenants",
      items: [
        "Search and manage all tenant profiles",
        "Open Tenant Drawer to view contract history, cheques, and communications",
        "Start a New Lease wizard: select unit, set terms, configure cheque schedule",
        "Record communications with tenants in the Comms tab",
      ],
    },
    {
      icon: "📄", title: "Contracts",
      items: [
        "View all leasing contracts with status filters",
        "Renew contracts: launch the renewal wizard for expiring leases",
        "Amend active contracts: adjust rent or payment structure",
        "Monitor Municipality (Ejari) registration status — overdue registrations are flagged",
      ],
    },
    {
      icon: "💳", title: "Collections",
      items: [
        "View rent collection status for all active leases",
        "Track which cheques are Upcoming, Due, or Overdue",
        "Useful for follow-up with tenants before due dates",
      ],
    },
    {
      icon: "📅", title: "Calendar",
      items: [
        "Lease start/end dates, renewal deadlines, and cheque due dates",
        "Helps plan outreach to tenants ahead of renewals",
      ],
    },
    {
      icon: "📈", title: "Reports",
      items: [
        "Leasing activity summary: new leases, renewals, vacancies",
        "Collection performance overview",
      ],
    },
  ],

  accountant: [
    {
      icon: "📊", title: "Dashboard",
      items: [
        "Total collected this month vs target",
        "Pending deposits and verification queue count",
        "VAT position for the current quarter",
      ],
    },
    {
      icon: "🏦", title: "Deposit Queue",
      items: [
        "Lists all cheques with status 'Collected' that are ready for bank deposit",
        "Select one or multiple cheques and mark them as Deposited",
        "Records the deposit date and updates the cheque status",
      ],
    },
    {
      icon: "✅", title: "Verification",
      items: [
        "Lists Deposited cheques awaiting bank clearance confirmation",
        "Mark cheques as Cleared once the bank confirms receipt",
        "Updates the cheque ledger and triggers owner transfer calculations",
      ],
    },
    {
      icon: "💳", title: "All Cheques",
      items: [
        "Full cheque ledger across all tenants and contracts",
        "Filter by any status, property, date range, or tenant",
        "Click a cheque to view its full history and take actions",
      ],
    },
    {
      icon: "🏦", title: "Finance",
      items: [
        "File quarterly VAT returns with income and expense breakdowns",
        "Record and categorize expenses",
        "View income and expense ledger by property and period",
      ],
    },
    {
      icon: "📅", title: "Calendar",
      items: [
        "Cheque due dates and deposit schedules",
        "VAT return deadlines",
      ],
    },
    {
      icon: "📈", title: "Reports",
      items: [
        "Income statement and VAT summary reports",
        "Cheque collection and clearance performance",
      ],
    },
  ],

  manager: [
    {
      icon: "📊", title: "Dashboard",
      items: [
        "Portfolio occupancy rate and total active contracts",
        "Maintenance alerts and overdue tasks",
        "Collection performance across all properties",
      ],
    },
    {
      icon: "🏛", title: "Properties",
      items: [
        "View and manage all properties in the portfolio",
        "Open unit lists to check availability and tenant assignment",
        "View and log maintenance history per property",
      ],
    },
    {
      icon: "👤", title: "Owners",
      items: [
        "View owner profiles and their property portfolios",
        "Record owner instructions and preferences",
        "Bank details used for generating transfer records",
      ],
    },
    {
      icon: "👥", title: "Tenants",
      items: [
        "Search and manage tenant profiles",
        "Review cheque history and contract status from the Tenant Drawer",
        "Log and view communications in the Comms tab",
      ],
    },
    {
      icon: "📄", title: "Contracts",
      items: [
        "View all contracts; Terminate active/pending leases with reason and date",
        "Reactivate terminated contracts when appropriate",
        "Amend contract terms with manager approval",
        "Monitor Municipality registration compliance",
      ],
    },
    {
      icon: "✅", title: "Verify Queue",
      items: [
        "Confirm that deposited cheques have cleared the bank",
        "Mark cheques as Cleared to update the payment ledger",
      ],
    },
    {
      icon: "💳", title: "Cheques",
      items: [
        "View all payment records across the portfolio",
        "Filter and search by tenant, status, or property",
      ],
    },
    {
      icon: "🏦", title: "Finance",
      items: [
        "Financial overview: income, expenses, VAT position",
        "Owner payout records and transfer history",
      ],
    },
    {
      icon: "⚖️", title: "Court Cases",
      items: [
        "Manage active and historical legal disputes",
        "Update hearing dates, case status, and outcomes",
        "Court dates appear in the Calendar",
      ],
    },
    {
      icon: "🔧", title: "Maintenance",
      items: [
        "Log new maintenance requests with cost and contractor details",
        "Track status: Reported → In Progress → Resolved",
        "Maintenance history is linked to each property",
      ],
    },
    {
      icon: "📅", title: "Calendar",
      items: [
        "All portfolio events: cheques, renewals, court hearings, maintenance",
        "Filtered to show only events relevant to your properties",
      ],
    },
    {
      icon: "📈", title: "Reports",
      items: [
        "Portfolio performance: occupancy, income, collection rate",
        "Owner payout summaries and expense breakdowns",
      ],
    },
  ],

  owner: [
    {
      icon: "📊", title: "Dashboard",
      items: [
        "Income summary for your properties: collected, pending, and overdue rent",
        "Current occupancy status for each unit you own",
        "Recent activity: new leases, renewals, and transfers",
      ],
    },
    {
      icon: "🏛", title: "My Properties",
      items: [
        "List of all properties and units you own",
        "Current tenant details and lease terms per unit",
        "Unit status (Occupied / Vacant) and expected rent",
      ],
    },
    {
      icon: "🔄", title: "Transfers",
      items: [
        "View all income transfers made to your account",
        "Each transfer shows the property, period, amount, and status",
        "Click a transfer to see the breakdown of rent and deductions",
      ],
    },
    {
      icon: "📅", title: "Calendar",
      items: [
        "Cheque due dates and lease expiration dates for your properties",
        "Upcoming transfer dates",
      ],
    },
    {
      icon: "📄", title: "Statements",
      items: [
        "Income and expense statements for your properties",
        "Filter by property and date range",
        "Printable summary reports for each period",
      ],
    },
  ],
};

function GuideCard({ icon, title, items }) {
  return (
    <div className="card" style={{ marginBottom: 10 }}>
      <div className="card-h" style={{ paddingBottom: 8 }}>
        <span className="card-t">{icon} {title}</span>
      </div>
      <ul style={{
        margin: "4px 16px 12px 28px", padding: 0, listStyle: "disc",
        fontSize: 13, color: "var(--tx2)", lineHeight: 1.9,
      }}>
        {items.map((item, i) => <li key={i}>{item}</li>)}
      </ul>
    </div>
  );
}

export function UserGuidePage() {
  const { role } = useApp();
  const [tab, setTab] = useState(role);
  const pages = GUIDE[tab] || GUIDE.admin;

  return (
    <>
      <div className="ph">
        <div className="ph-t">User Guide</div>
        <div className="ph-s">Training manual — select a role to read its guide</div>
      </div>

      {/* Role selector */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
        {ROLES.map(r => (
          <button
            key={r.key}
            className={`btn ${tab === r.key ? "btn-p" : ""}`}
            style={{ fontSize: 12, padding: "4px 12px" }}
            onClick={() => setTab(r.key)}
          >
            {r.icon} {r.label}
          </button>
        ))}
      </div>

      {/* Page cards */}
      {pages.map((p, i) => (
        <GuideCard key={i} icon={p.icon} title={p.title} items={p.items} />
      ))}
    </>
  );
}
