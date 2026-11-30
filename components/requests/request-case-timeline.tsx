import { formatDateTime } from "@/lib/format/datetime";
import type { RequestHistoryEvent } from "@/lib/requests/progress";
import { REQUEST_STATUS_LABELS } from "@/lib/status";

type RequestCaseTimelineProps = {
  events: RequestHistoryEvent[];
  showStaffNotes?: boolean;
};

export function RequestCaseTimeline({
  events,
  showStaffNotes = false,
}: RequestCaseTimelineProps) {
  if (events.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No status changes yet.</p>
    );
  }

  return (
    <ol className="space-y-4">
      {events.map((event) => (
        <li key={event.id} className="border-l-2 border-border pl-4">
          <p className="text-sm font-medium">
            {REQUEST_STATUS_LABELS[event.newStatus]}
          </p>
          <p className="text-caption">
            {formatDateTime(event.createdAt)}
            {event.actorName ? ` · ${event.actorName}` : ""}
          </p>
          {event.remarks ? (
            <p className="mt-1 text-sm leading-6">{event.remarks}</p>
          ) : null}
          {showStaffNotes && event.staffNote ? (
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Staff note: {event.staffNote}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
