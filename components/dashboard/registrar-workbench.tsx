import Link from "next/link";

import { formatCalendarDate } from "@/lib/format/datetime";
import type {
  RegistrarTodayWindow,
  WorkbenchAppointment,
  WorkbenchRequest,
} from "@/lib/registrar/dashboard-types";

type RegistrarWorkbenchProps = {
  today: RegistrarTodayWindow;
  overdue: WorkbenchRequest[];
  nextAppointments: WorkbenchAppointment[];
};

export function RegistrarWorkbench({
  today,
  overdue,
  nextAppointments,
}: RegistrarWorkbenchProps) {
  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <article className="surface-card p-5">
        <p className="text-caption uppercase tracking-[0.16em]">Now serving</p>
        <p className="mt-3 font-mono text-4xl font-semibold tracking-tight">
          {today.servingNumber ?? "—"}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {today.waitingCount} waiting in the queue
        </p>
        <Link
          href="/registrar/queue"
          className="mt-4 inline-flex text-sm font-medium text-primary hover:underline"
        >
          Open queue
        </Link>
      </article>

      <article className="surface-card p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-caption uppercase tracking-[0.16em]">Overdue</p>
          <Link
            href="/registrar/requests?overdue=1"
            className="text-sm font-medium text-primary hover:underline"
          >
            View all
          </Link>
        </div>
        {overdue.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No active requests are past their expected date.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {overdue.map((request) => (
              <li key={request.id}>
                <Link
                  href={`/registrar/requests/${request.id}`}
                  className="block rounded-md hover:bg-accent/50"
                >
                  <p className="font-mono text-sm font-semibold">
                    {request.requestNumber}
                  </p>
                  <p className="text-sm">{request.studentName}</p>
                  <p className="text-caption">
                    Expected {formatCalendarDate(request.expectedReadyOn)} ·{" "}
                    {request.documentName}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="surface-card p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-caption uppercase tracking-[0.16em]">
            Next appointments
          </p>
          <Link
            href="/registrar/appointments"
            className="text-sm font-medium text-primary hover:underline"
          >
            Today
          </Link>
        </div>
        {nextAppointments.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No open appointments left today.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {nextAppointments.map((appointment) => (
              <li key={appointment.id} className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{appointment.studentName}</p>
                  <p className="text-caption">
                    {appointment.requestNumber ?? "Registrar visit"}
                  </p>
                </div>
                <p className="font-mono text-sm">{appointment.timeLabel}</p>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}
