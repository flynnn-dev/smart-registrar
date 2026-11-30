import { Check } from "lucide-react";

import { formatCalendarDate, formatClock } from "@/lib/format/datetime";
import type { AppointmentSlot } from "@/lib/student/request";
import { cn } from "@/lib/utils";

type AppointmentPickerProps = {
  slots: AppointmentSlot[];
  date: string;
  time: string;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  dateError?: string;
  timeError?: string;
};

function uniqueDates(slots: AppointmentSlot[]): string[] {
  return [...new Set(slots.map((slot) => slot.date))];
}

const choiceClass = cn(
  "cursor-pointer border-2 border-border bg-background text-foreground shadow-xs transition",
  "hover:border-primary hover:bg-primary/15 hover:shadow-md",
  "focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none"
);

const selectedClass =
  "border-primary bg-primary text-primary-foreground shadow-md ring-2 ring-primary/50 ring-offset-2 ring-offset-background hover:border-primary hover:bg-primary hover:text-primary-foreground";

export function AppointmentPicker({
  slots,
  date,
  time,
  onDateChange,
  onTimeChange,
  dateError,
  timeError,
}: AppointmentPickerProps) {
  const dates = uniqueDates(slots);
  const times = slots.filter((slot) => slot.date === date);
  const selectedTime = times.find((slot) => slot.time.slice(0, 5) === time.slice(0, 5));

  if (slots.length === 0) {
    return (
      <p className="rounded-xl border bg-muted/40 px-4 py-6 text-sm text-muted-foreground">
        No appointment slots are open in the next two weeks. Try again later.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Appointment date</legend>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
          {dates.map((value) => {
            const selected = date === value;
            const label = formatCalendarDate(value).split(", ");

            return (
              <button
                key={value}
                type="button"
                onClick={() => onDateChange(value)}
                aria-pressed={selected}
                className={cn(
                  choiceClass,
                  "min-h-16 min-w-24 shrink-0 rounded-xl px-3 py-2 text-center",
                  selected && selectedClass
                )}
              >
                <span className="block text-xs font-medium tracking-wide uppercase opacity-80">
                  {label[0] ?? value}
                </span>
                <span className="mt-0.5 block text-sm font-semibold">
                  {label[1] ?? value}
                </span>
                <span className="mt-1 block text-[11px] font-medium">
                  {selected ? "Selected" : "Choose"}
                </span>
              </button>
            );
          })}
        </div>
        {dateError ? (
          <p className="text-xs text-destructive" role="alert">
            {dateError}
          </p>
        ) : null}
      </fieldset>

      {date ? (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Appointment time</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {times.map((slot) => {
              const selected = time.slice(0, 5) === slot.time.slice(0, 5);
              const full = slot.remaining <= 0;

              return (
                <button
                  key={`${slot.date}-${slot.time}`}
                  type="button"
                  disabled={full}
                  onClick={() => onTimeChange(slot.time)}
                  aria-pressed={selected}
                  className={cn(
                    choiceClass,
                    "min-h-16 rounded-xl px-3 py-2 text-left",
                    selected && selectedClass,
                    full &&
                      "cursor-not-allowed border-border bg-muted/50 opacity-60 hover:border-border hover:bg-muted/50 hover:shadow-none"
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">
                      {formatClock(slot.time)}
                    </span>
                    {selected ? <Check className="size-4 shrink-0" aria-hidden /> : null}
                  </span>
                  <span
                    className={cn(
                      "mt-1 block text-xs font-medium",
                      selected ? "text-primary-foreground/90" : "text-muted-foreground"
                    )}
                  >
                    {full
                      ? "Unavailable"
                      : selected
                        ? "Selected"
                        : `${slot.remaining} of ${slot.capacity} left`}
                  </span>
                </button>
              );
            })}
          </div>
          {selectedTime ? (
            <p className="rounded-lg border-2 border-primary/40 bg-primary/10 px-3 py-2 text-sm font-medium text-foreground">
              Selected time: {formatClock(selectedTime.time)}
            </p>
          ) : null}
          {timeError ? (
            <p className="text-xs text-destructive" role="alert">
              {timeError}
            </p>
          ) : null}
        </fieldset>
      ) : null}
    </div>
  );
}
