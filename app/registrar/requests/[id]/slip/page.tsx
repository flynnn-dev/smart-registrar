import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ClaimSlip } from "@/components/requests/claim-slip";
import { PrintReportButton } from "@/components/reports/print-report-button";
import { Button } from "@/components/ui/button";
import { requireStaffContext } from "@/lib/auth/session";
import { formatCalendarDate } from "@/lib/format/datetime";
import { getOfficeIdentity } from "@/lib/office/identity";
import { REQUEST_ID_PATTERN } from "@/lib/requests/types";
import { getStaffRequestDetail } from "@/lib/registrar/requests";

export const dynamic = "force-dynamic";

type ClaimSlipPageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: ClaimSlipPageProps): Promise<Metadata> {
  const { id } = await params;
  return { title: REQUEST_ID_PATTERN.test(id) ? "Claim slip" : "Request" };
}

export default async function RegistrarClaimSlipPage({
  params,
}: ClaimSlipPageProps) {
  const { id } = await params;
  await requireStaffContext();

  if (!REQUEST_ID_PATTERN.test(id)) {
    notFound();
  }

  const [request, identity] = await Promise.all([
    getStaffRequestDetail(id),
    getOfficeIdentity(),
  ]);

  if (!request) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button asChild variant="outline">
          <Link href={`/registrar/requests/${request.id}`}>Back to request</Link>
        </Button>
        <PrintReportButton label="Print claim slip" />
      </div>
      <ClaimSlip
        identity={identity}
        requestNumber={request.requestNumber}
        documentName={request.documentName}
        studentName={request.studentName}
        appointmentLabel={request.appointmentLabel}
        queueNumber={request.queueNumber}
        expectedReadyLabel={formatCalendarDate(request.expectedReadyOn)}
        purpose={request.purpose}
      />
    </div>
  );
}
