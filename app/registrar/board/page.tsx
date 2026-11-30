import type { Metadata } from "next";
import Link from "next/link";

import { NowServing } from "@/components/queue/now-serving";
import { OfficeWindowNotice } from "@/components/queue/office-window-notice";
import { QueueLiveSync } from "@/components/queue/queue-live-sync";
import { Button } from "@/components/ui/button";
import { requireStaffContext } from "@/lib/auth/session";
import { schoolCalendarDate } from "@/lib/format/datetime";
import { officeDayStatus } from "@/lib/office/calendar";
import { getOfficeIdentity } from "@/lib/office/identity";
import { getOfficeSchedule } from "@/lib/office/schedule";
import { getRegistrarQueue } from "@/lib/registrar/queue";

export const metadata: Metadata = {
  title: "Waiting room",
};

export const dynamic = "force-dynamic";

export default async function WaitingRoomBoardPage() {
  await requireStaffContext();
  const today = schoolCalendarDate();
  const [queue, schedule, identity] = await Promise.all([
    getRegistrarQueue(today),
    getOfficeSchedule(),
    getOfficeIdentity(),
  ]);
  const day = officeDayStatus(today, schedule.hours, schedule.closedDates);

  return (
    <main className="flex min-h-dvh flex-col bg-background px-6 py-8 md:px-12 md:py-12">
      <QueueLiveSync date={today} />
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-caption uppercase tracking-[0.16em]">
            {identity.schoolName}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            {identity.officeName}
          </h1>
        </div>
        <Button asChild variant="outline" className="print:hidden">
          <Link href="/registrar/queue">Staff queue</Link>
        </Button>
      </header>
      <div className="mt-8">
        <OfficeWindowNotice day={day} />
      </div>
      <div className="mt-8 flex flex-1 flex-col justify-center gap-8">
        <NowServing number={queue.board.servingNumber} />
        <section>
          <p className="text-caption uppercase tracking-[0.16em]">Next</p>
          {queue.board.nextNumbers.length === 0 ? (
            <p className="mt-3 text-lg text-muted-foreground">
              No one else is waiting.
            </p>
          ) : (
            <ol className="mt-4 flex flex-wrap gap-4">
              {queue.board.nextNumbers.map((number) => (
                <li
                  key={number}
                  className="rounded-lg bg-muted px-5 py-3 font-mono text-3xl font-semibold"
                >
                  {number}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  );
}
