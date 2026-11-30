import { formatClock } from "@/lib/format/datetime";

export const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export type OfficeHoursDay = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  maxPerSlot: number;
  isActive: boolean;
};

export type OfficeDayStatus = {
  date: string;
  open: boolean;
  reason: "open" | "closed-day" | "holiday";
  startTime: string | null;
  endTime: string | null;
  label: string;
};

export function weekdayIndex(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

export function clockInputValue(value: string): string {
  return value.slice(0, 5);
}

export function emptyOfficeWeek(): OfficeHoursDay[] {
  return WEEKDAY_LABELS.map((_, dayOfWeek) => ({
    dayOfWeek,
    startTime: "08:00",
    endTime: "17:00",
    slotMinutes: 30,
    maxPerSlot: 8,
    isActive: dayOfWeek >= 1 && dayOfWeek <= 5,
  }));
}

export function officeDayStatus(
  date: string,
  hours: OfficeHoursDay[],
  closedDates: string[]
): OfficeDayStatus {
  if (closedDates.includes(date)) {
    return {
      date,
      open: false,
      reason: "holiday",
      startTime: null,
      endTime: null,
      label: "The registrar is closed this date.",
    };
  }

  const hoursForDay = hours.find(
    (day) => day.dayOfWeek === weekdayIndex(date) && day.isActive
  );

  if (!hoursForDay) {
    return {
      date,
      open: false,
      reason: "closed-day",
      startTime: null,
      endTime: null,
      label: "The registrar window is closed this day.",
    };
  }

  const start = clockInputValue(hoursForDay.startTime);
  const end = clockInputValue(hoursForDay.endTime);

  return {
    date,
    open: true,
    reason: "open",
    startTime: start,
    endTime: end,
    label: `Window hours ${formatClock(start)} – ${formatClock(end)}.`,
  };
}
