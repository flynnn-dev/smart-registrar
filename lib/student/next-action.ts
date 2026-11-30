import type { RequestStatus } from "@/lib/status";

export type StudentNextStep = {
  title: string;
  detail: string;
  href: string;
  action: string;
};

export function describeStudentNextStep(input: {
  id: string;
  status: RequestStatus;
  appointmentLabel: string | null;
  correctionNote: string | null;
  expectedReadyLabel: string;
  queueNumber: string | null;
  peopleAhead: number | null;
  overdue: boolean;
}): StudentNextStep {
  const requestHref = `/student/requests/${input.id}`;

  if (input.status === "rejected") {
    return {
      title: "The office needs a correction.",
      detail:
        input.correctionNote?.trim() ||
        "Update the request and send it back to the registrar.",
      href: requestHref,
      action: "Update and resubmit",
    };
  }

  if (input.status === "ready_for_pickup") {
    return {
      title: "Your document is ready for pickup.",
      detail: input.appointmentLabel
        ? `Bring your claim slip on ${input.appointmentLabel}.`
        : "Bring your claim slip to the registrar window.",
      href: `${requestHref}/slip`,
      action: "Open claim slip",
    };
  }

  if (input.queueNumber && input.peopleAhead !== null) {
    const ahead =
      input.peopleAhead === 0
        ? "You are next at the window."
        : `${input.peopleAhead} ${input.peopleAhead === 1 ? "person is" : "people are"} ahead of you.`;

    return {
      title: `You are number ${input.queueNumber}.`,
      detail: ahead,
      href: "/student/queue",
      action: "View queue",
    };
  }

  if (input.overdue) {
    return {
      title: "This request is past the expected date.",
      detail: `The office expected it by ${input.expectedReadyLabel}.`,
      href: requestHref,
      action: "View request",
    };
  }

  return {
    title: "The registrar is working on this request.",
    detail: `Expected by ${input.expectedReadyLabel}.`,
    href: requestHref,
    action: "View request",
  };
}
