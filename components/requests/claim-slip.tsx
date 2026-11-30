import type { OfficeIdentity } from "@/lib/office/types";

type ClaimSlipProps = {
  identity: OfficeIdentity;
  requestNumber: string;
  documentName: string;
  studentName: string;
  appointmentLabel: string | null;
  queueNumber: string | null;
  expectedReadyLabel: string;
  purpose: string | null;
};

export function ClaimSlip({
  identity,
  requestNumber,
  documentName,
  studentName,
  appointmentLabel,
  queueNumber,
  expectedReadyLabel,
  purpose,
}: ClaimSlipProps) {
  return (
    <article className="surface-card mx-auto w-full max-w-xl px-6 py-8 print:border-0 print:shadow-none">
      <p className="text-caption uppercase tracking-[0.16em]">
        {identity.schoolName}
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">
        {identity.officeName}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {identity.location} · {identity.email}
      </p>
      <p className="mt-8 text-caption uppercase tracking-[0.16em]">
        Claim slip
      </p>
      <p className="mt-2 font-mono text-3xl font-semibold tracking-tight">
        {requestNumber}
      </p>
      <dl className="mt-6 grid gap-4 text-sm">
        <div>
          <dt className="text-caption">Student</dt>
          <dd className="mt-1 font-medium">{studentName}</dd>
        </div>
        <div>
          <dt className="text-caption">Document</dt>
          <dd className="mt-1 font-medium">{documentName}</dd>
        </div>
        <div>
          <dt className="text-caption">Queue number</dt>
          <dd className="mt-1 font-mono text-lg font-semibold">
            {queueNumber ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="text-caption">Appointment</dt>
          <dd className="mt-1 font-medium">
            {appointmentLabel ?? "No appointment scheduled"}
          </dd>
        </div>
        <div>
          <dt className="text-caption">Expected ready</dt>
          <dd className="mt-1 font-medium">{expectedReadyLabel}</dd>
        </div>
        {purpose ? (
          <div>
            <dt className="text-caption">Purpose</dt>
            <dd className="mt-1 leading-6">{purpose}</dd>
          </div>
        ) : null}
      </dl>
      <p className="mt-8 text-sm leading-6 text-muted-foreground">
        Bring this slip to the window. The registrar calls queue numbers in
        order during office hours.
      </p>
    </article>
  );
}
