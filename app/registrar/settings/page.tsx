import type { Metadata } from "next";

import { OfficeSettingsForm } from "@/components/settings/office-settings-form";
import { PageHeader } from "@/components/shared/page-header";
import { requireStaffContext } from "@/lib/auth/session";
import { getOfficeIdentity } from "@/lib/office/identity";
import { getOfficeSchedule } from "@/lib/office/schedule";

export const metadata: Metadata = {
  title: "Settings",
};

export const dynamic = "force-dynamic";

export default async function RegistrarSettingsPage() {
  await requireStaffContext();
  const [identity, schedule] = await Promise.all([
    getOfficeIdentity(),
    getOfficeSchedule(),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Set the school identity, window hours, slot capacity, and days the office is closed."
      />
      <OfficeSettingsForm
        identity={identity}
        hours={schedule.hours}
        closedDates={schedule.closedDates}
      />
    </div>
  );
}
