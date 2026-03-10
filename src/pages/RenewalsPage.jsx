import { RenewalsTable }  from "../components/renewals/RenewalsTable";
import { NoticesArchive } from "../components/renewals/NoticesArchive";

export function RenewalsPage() {
  return (
    <>
      <div className="ph">
        <div className="ph-t">Lease Renewals</div>
        <div className="ph-s">Leases expiring within 90 days, sorted by urgency. Send a notice before initiating a renewal.</div>
      </div>
      <RenewalsTable />
      <NoticesArchive />
    </>
  );
}
