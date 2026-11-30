import Link from "next/link";

import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { formatCalendarDate, formatDateTime } from "@/lib/format/datetime";
import type { StaffRequestSummary } from "@/lib/registrar/requests";
import { cn } from "@/lib/utils";

type RequestTableProps = {
  requests: StaffRequestSummary[];
  hideStudent?: boolean;
};

function StudentCell({ request }: { request: StaffRequestSummary }) {
  const name = request.studentUserId ? (
    <Link
      href={`/registrar/students/${request.studentUserId}`}
      className="hover:underline"
    >
      {request.studentName}
    </Link>
  ) : (
    request.studentName
  );

  return (
    <div>
      <p>{name}</p>
      {request.studentCampusId ? (
        <p className="text-caption">{request.studentCampusId}</p>
      ) : null}
    </div>
  );
}

export function RequestTable({
  requests,
  hideStudent = false,
}: RequestTableProps) {
  return (
    <>
      <div className="space-y-3 md:hidden">
        {requests.map((request) => (
          <Link
            key={request.id}
            href={`/registrar/requests/${request.id}`}
            className="surface-card hover-lift block p-4 motion-safe:transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <article className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold">
                    {request.requestNumber}
                  </p>
                  {hideStudent ? null : (
                    <>
                      <p className="mt-1 text-sm">{request.studentName}</p>
                      {request.studentCampusId ? (
                        <p className="text-caption">{request.studentCampusId}</p>
                      ) : null}
                    </>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge kind="request" status={request.status} />
                  {request.overdue ? (
                    <span className="text-[10px] font-medium text-status-warning">
                      Overdue
                    </span>
                  ) : null}
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                {request.documentName}
              </p>
              <p className="text-caption">
                {formatDateTime(request.submittedAt)}
                {request.appointmentLabel ? ` · ${request.appointmentLabel}` : ""}
                {` · Expected ${formatCalendarDate(request.expectedReadyOn)}`}
              </p>
            </article>
          </Link>
        ))}
      </div>

      <div className="surface-card hidden overflow-x-auto md:block">
        <table className="w-full min-w-[56rem] text-sm">
          <thead className="border-b bg-muted/40 text-left text-caption">
            <tr>
              <th className="px-4 py-3 font-medium">Request #</th>
              {hideStudent ? null : (
                <th className="px-4 py-3 font-medium">Student</th>
              )}
              <th className="px-4 py-3 font-medium">Document</th>
              <th className="px-4 py-3 font-medium">Appointment</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Submitted</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((request) => (
              <tr
                key={request.id}
                className="border-b last:border-0 motion-safe:transition-colors hover:bg-accent/40"
              >
                <td className="px-4 py-3 font-mono font-medium">
                  {request.requestNumber}
                </td>
                {hideStudent ? null : (
                  <td className="px-4 py-3">
                    <StudentCell request={request} />
                  </td>
                )}
                <td className="px-4 py-3">{request.documentName}</td>
                <td className="px-4 py-3">
                  {request.appointmentLabel ?? "—"}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge kind="request" status={request.status} />
                  {request.overdue ? (
                    <p className="mt-1 text-[10px] font-medium text-status-warning">
                      Overdue
                    </p>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  {formatDateTime(request.submittedAt)}
                  <p className="text-caption">
                    Expected {formatCalendarDate(request.expectedReadyOn)}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/registrar/requests/${request.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
