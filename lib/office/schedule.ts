import "server-only";

import {
  emptyOfficeWeek,
  type OfficeHoursDay,
} from "@/lib/office/calendar";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type OfficeSchedule = {
  hours: OfficeHoursDay[];
  closedDates: string[];
};

function asClosedDates(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (entry): entry is string =>
      typeof entry === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry)
  );
}

export async function getOfficeSchedule(): Promise<OfficeSchedule> {
  const supabase = await createSupabaseServerClient();
  const [hoursResult, closedResult] = await Promise.all([
    supabase
      .from("operating_hours")
      .select(
        "day_of_week, start_time, end_time, slot_minutes, max_per_slot, is_active"
      )
      .order("day_of_week"),
    supabase.rpc("list_closed_dates"),
  ]);

  if (hoursResult.error) {
    throw new Error(`Unable to load office hours: ${hoursResult.error.message}`);
  }

  const hours = emptyOfficeWeek().map((day) => ({
    ...day,
    isActive: false,
  }));

  for (const row of hoursResult.data ?? []) {
    const day = hours.find((entry) => entry.dayOfWeek === row.day_of_week);
    if (!day) {
      continue;
    }

    day.startTime = row.start_time;
    day.endTime = row.end_time;
    day.slotMinutes = row.slot_minutes;
    day.maxPerSlot = row.max_per_slot;
    day.isActive = row.is_active;
  }

  return {
    hours,
    closedDates: closedResult.error ? [] : asClosedDates(closedResult.data),
  };
}
