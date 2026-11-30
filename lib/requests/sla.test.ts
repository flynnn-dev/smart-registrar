import { describe, expect, it } from "vitest";

import { expectedReadyDate, isRequestOverdue } from "@/lib/requests/sla";

describe("request due dates", () => {
  it("counts processing days from the school calendar date", () => {
    expect(expectedReadyDate("2026-11-10T02:00:00.000Z", 3)).toBe("2026-11-13");
  });

  it("flags active requests after the expected date", () => {
    expect(
      isRequestOverdue("processing", "2026-11-10T02:00:00.000Z", 2, "2026-11-13")
    ).toBe(true);
    expect(
      isRequestOverdue("processing", "2026-11-10T02:00:00.000Z", 2, "2026-11-12")
    ).toBe(false);
    expect(
      isRequestOverdue("completed", "2026-11-10T02:00:00.000Z", 1, "2026-12-01")
    ).toBe(false);
  });
});
