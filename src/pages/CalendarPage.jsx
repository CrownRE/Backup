import { CalendarView } from "../components/calendar/CalendarView";

export function CalendarPage() {
  return (
    <>
      <div className="ph">
        <div className="ph-t">Calendar</div>
        <div className="ph-s">Cheques · Renewals · Transfers · Court dates — filtered to your role</div>
      </div>
      <CalendarView />
    </>
  );
}
