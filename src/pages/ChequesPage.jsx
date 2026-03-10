import { ChequesTable } from "../components/cheques/ChequesTable";

const PAGE_CONFIG = {
  cheques:     { title: "All Cheques",         filter: () => true,                                                                   showViewToggle: true  },
  collections: { title: "Collection Queue",    filter: (c) => ["Upcoming","Collected","Returned"].includes(c.status),                showViewToggle: true  },
  deposits:    { title: "Deposit Queue",       filter: (c) => c.status === "Collected",                                              showViewToggle: false },
  verify:      { title: "Verification Queue",  filter: (c) => ["Deposited","Pending Verification","Verified"].includes(c.status),    showViewToggle: false },
};

export function ChequesPage({ pageId = "cheques" }) {
  const cfg = PAGE_CONFIG[pageId] || PAGE_CONFIG.cheques;
  return (
    <>
      <div className="ph">
        <div className="ph-t">{cfg.title}</div>
        <div className="ph-s">Click any row to view details and take action</div>
      </div>
      <ChequesTable title={cfg.title} filter={cfg.filter} showViewToggle={cfg.showViewToggle} pageId={pageId} />
    </>
  );
}
