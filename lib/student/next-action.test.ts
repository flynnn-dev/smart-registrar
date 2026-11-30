import { describe, expect, it } from "vitest";

import { describeStudentNextStep } from "@/lib/student/next-action";

const base = {
  id: "11111111-1111-1111-1111-111111111111",
  status: "processing" as const,
  appointmentLabel: "Thu, Nov 19 · 2:00 PM",
  correctionNote: null,
  expectedReadyLabel: "Nov 20",
  queueNumber: null,
  peopleAhead: null,
  overdue: false,
};

describe("student next step", () => {
  it("leads with a correction, then pickup, then the queue", () => {
    expect(
      describeStudentNextStep({
        ...base,
        status: "rejected",
        correctionNote: "Attach a clearer ID.",
      }).title
    ).toBe("The office needs a correction.");

    expect(
      describeStudentNextStep({ ...base, status: "ready_for_pickup" }).detail
    ).toContain("claim slip");

    expect(
      describeStudentNextStep({
        ...base,
        queueNumber: "A14",
        peopleAhead: 3,
      }).title
    ).toBe("You are number A14.");
  });
});
