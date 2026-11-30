import type { OfficeDayStatus } from "@/lib/office/calendar";

export function OfficeWindowNotice({ day }: { day: OfficeDayStatus }) {
  return (
    <p
      className={
        day.open
          ? "rounded-lg border bg-muted/40 px-4 py-3 text-sm"
          : "rounded-lg border border-status-warning/40 bg-status-warning-bg px-4 py-3 text-sm text-status-warning"
      }
    >
      {day.label}
      {day.open
        ? " New appointments use these hours and the slot capacity."
        : " New appointments are closed. The queue for this date stays visible for records."}
    </p>
  );
}
