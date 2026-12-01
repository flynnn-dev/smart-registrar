"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  WEEKDAY_LABELS,
  clockInputValue,
  type OfficeHoursDay,
} from "@/lib/office/calendar";
import type { OfficeIdentity } from "@/lib/office/types";
import {
  saveClosedDates,
  saveOfficeHours,
  saveOfficeProfile,
} from "@/lib/registrar/settings-actions";

type OfficeSettingsFormProps = {
  identity: OfficeIdentity;
  hours: OfficeHoursDay[];
  closedDates: string[];
};

export function OfficeSettingsForm({
  identity,
  hours,
  closedDates,
}: OfficeSettingsFormProps) {
  const router = useRouter();
  const [profile, setProfile] = useState(identity);
  const [week, setWeek] = useState(
    hours.map((day) => ({
      ...day,
      startTime: clockInputValue(day.startTime),
      endTime: clockInputValue(day.endTime),
    }))
  );
  const [dates, setDates] = useState(closedDates);
  const [nextDate, setNextDate] = useState("");
  const [pending, setPending] = useState<string | null>(null);

  function updateDay(index: number, patch: Partial<OfficeHoursDay>) {
    setWeek((current) =>
      current.map((day, dayIndex) =>
        dayIndex === index ? { ...day, ...patch } : day
      )
    );
  }

  async function onProfile(event: React.FormEvent) {
    event.preventDefault();
    setPending("profile");
    const result = await saveOfficeProfile(profile);
    setPending(null);

    if ("error" in result) {
      toast.error(result.error);
      return;
    }

    toast.success("Office profile saved");
    router.refresh();
  }

  async function onHours(event: React.FormEvent) {
    event.preventDefault();
    setPending("hours");
    const result = await saveOfficeHours(week);
    setPending(null);

    if ("error" in result) {
      toast.error(result.error);
      return;
    }

    toast.success("Office hours saved");
    router.refresh();
  }

  async function onDates(event: React.FormEvent) {
    event.preventDefault();
    setPending("dates");
    const result = await saveClosedDates(dates);
    setPending(null);

    if ("error" in result) {
      toast.error(result.error);
      return;
    }

    toast.success("Closed dates saved");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <form onSubmit={onProfile} className="surface-card space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="text-section">Office identity</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            This name appears on the public site, claim slips, and printed reports.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="school-name">School</Label>
            <Input
              id="school-name"
              value={profile.schoolName}
              onChange={(event) =>
                setProfile((current) => ({
                  ...current,
                  schoolName: event.target.value,
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="office-name">Office</Label>
            <Input
              id="office-name"
              value={profile.officeName}
              onChange={(event) =>
                setProfile((current) => ({
                  ...current,
                  officeName: event.target.value,
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="office-email">Email</Label>
            <Input
              id="office-email"
              type="email"
              value={profile.email}
              onChange={(event) =>
                setProfile((current) => ({
                  ...current,
                  email: event.target.value,
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="office-location">Location</Label>
            <Input
              id="office-location"
              value={profile.location}
              onChange={(event) =>
                setProfile((current) => ({
                  ...current,
                  location: event.target.value,
                }))
              }
            />
          </div>
        </div>
        <Button type="submit" disabled={pending !== null}>
          {pending === "profile" ? "Saving…" : "Save identity"}
        </Button>
      </form>

      <form onSubmit={onHours} className="surface-card space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="text-section">Window hours</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Students can book only inside an open day, and only up to the slot capacity.
          </p>
        </div>
        <div className="space-y-3">
          {week.map((day, index) => (
            <div
              key={day.dayOfWeek}
              className="grid min-w-0 gap-3 rounded-lg border p-3 sm:grid-cols-2 xl:grid-cols-[9rem_auto_minmax(0,1fr)_minmax(0,1fr)_6rem_6rem] xl:items-end"
            >
              <label className="flex min-h-10 items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={day.isActive}
                  onChange={(event) =>
                    updateDay(index, { isActive: event.target.checked })
                  }
                />
                {WEEKDAY_LABELS[day.dayOfWeek]}
              </label>
              <span className="hidden text-caption xl:block">
                {day.isActive ? "Open" : "Closed"}
              </span>
              <div className="space-y-1.5">
                <Label htmlFor={`open-${day.dayOfWeek}`}>Opens</Label>
                <Input
                  id={`open-${day.dayOfWeek}`}
                  className="min-w-0"
                  type="time"
                  value={day.startTime}
                  onChange={(event) =>
                    updateDay(index, { startTime: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`close-${day.dayOfWeek}`}>Closes</Label>
                <Input
                  id={`close-${day.dayOfWeek}`}
                  className="min-w-0"
                  type="time"
                  value={day.endTime}
                  onChange={(event) =>
                    updateDay(index, { endTime: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`slot-${day.dayOfWeek}`}>Minutes</Label>
                <Input
                  id={`slot-${day.dayOfWeek}`}
                  className="min-w-0"
                  type="number"
                  min={10}
                  max={120}
                  value={day.slotMinutes}
                  onChange={(event) =>
                    updateDay(index, { slotMinutes: Number(event.target.value) })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`cap-${day.dayOfWeek}`}>Per slot</Label>
                <Input
                  id={`cap-${day.dayOfWeek}`}
                  className="min-w-0"
                  type="number"
                  min={1}
                  max={50}
                  value={day.maxPerSlot}
                  onChange={(event) =>
                    updateDay(index, { maxPerSlot: Number(event.target.value) })
                  }
                />
              </div>
            </div>
          ))}
        </div>
        <Button type="submit" disabled={pending !== null}>
          {pending === "hours" ? "Saving…" : "Save hours"}
        </Button>
      </form>

      <form onSubmit={onDates} className="surface-card space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="text-section">Closed dates</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Holidays and no-window days are removed from the appointment picker.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="closed-date">Add a date</Label>
            <Input
              id="closed-date"
              type="date"
              value={nextDate}
              onChange={(event) => setNextDate(event.target.value)}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (!nextDate || dates.includes(nextDate)) {
                return;
              }
              setDates((current) => [...current, nextDate].sort());
              setNextDate("");
            }}
          >
            Add date
          </Button>
        </div>
        {dates.length === 0 ? (
          <p className="text-sm text-muted-foreground">No closed dates yet.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {dates.map((date) => (
              <li key={date}>
                <button
                  type="button"
                  className="rounded-md border px-2.5 py-1 text-sm"
                  onClick={() =>
                    setDates((current) => current.filter((entry) => entry !== date))
                  }
                >
                  {date}
                  <span className="sr-only"> Remove</span>
                  <span aria-hidden> ×</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Button type="submit" disabled={pending !== null}>
          {pending === "dates" ? "Saving…" : "Save closed dates"}
        </Button>
      </form>
    </div>
  );
}
