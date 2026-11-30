import { describe, expect, it } from "vitest";

import { emptyOfficeWeek, officeDayStatus } from "@/lib/office/calendar";

describe("office calendar", () => {
  const hours = emptyOfficeWeek();

  it("closes weekends and holidays and keeps weekday hours", () => {
    expect(officeDayStatus("2026-11-18", hours, []).open).toBe(true);
    expect(officeDayStatus("2026-11-18", hours, []).label).toContain("8:00");
    expect(officeDayStatus("2026-11-21", hours, []).reason).toBe("closed-day");
    expect(officeDayStatus("2026-11-18", hours, ["2026-11-18"]).reason).toBe(
      "holiday"
    );
  });
});
