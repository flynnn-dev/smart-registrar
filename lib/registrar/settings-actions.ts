"use server";

import { revalidatePath } from "next/cache";

import { getAuthContext } from "@/lib/auth/session";
import type { OfficeHoursDay } from "@/lib/office/calendar";
import { isStaffRole } from "@/lib/roles";
import {
  closedDatesSchema,
  officeHoursSchema,
  officeProfileSchema,
  type OfficeProfileInput,
} from "@/lib/registrar/settings-schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function revalidateOffice() {
  revalidatePath("/registrar/settings");
  revalidatePath("/registrar/queue");
  revalidatePath("/registrar/board");
  revalidatePath("/student/queue");
  revalidatePath("/student/requests/new");
  revalidatePath("/");
}

async function requireStaff(): Promise<{ ok: true } | { error: string }> {
  const context = await getAuthContext();

  if (!context || !isStaffRole(context.profile.role)) {
    return { error: "You must be signed in as registrar staff." };
  }

  return { ok: true };
}

function knownError(message: string, fallback: string): string {
  const known = [
    "Staff access required.",
    "Enter a school name between 2 and 80 characters.",
    "Enter an office name between 2 and 80 characters.",
    "Enter a valid office email.",
    "Enter an office location between 2 and 120 characters.",
    "Enter hours for every day of the week.",
    "Each weekday must appear once.",
    "Enter an opening and closing time.",
    "Closing time must be after opening time.",
    "Slot length must be between 10 and 120 minutes.",
    "Each slot can hold between 1 and 50 students.",
    "Keep the closed-date list to 60 dates or fewer.",
  ];

  return known.find((item) => message.includes(item)) ?? fallback;
}

export async function saveOfficeProfile(
  input: OfficeProfileInput
): Promise<{ ok: true } | { error: string }> {
  const access = await requireStaff();
  if ("error" in access) {
    return access;
  }

  const parsed = officeProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the office details.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("save_office_profile", {
    p_school_name: parsed.data.schoolName,
    p_office_name: parsed.data.officeName,
    p_email: parsed.data.email,
    p_location: parsed.data.location,
  });

  if (error) {
    return {
      error: knownError(error.message, "We could not save the office profile."),
    };
  }

  revalidateOffice();
  return { ok: true };
}

export async function saveOfficeHours(
  input: OfficeHoursDay[]
): Promise<{ ok: true } | { error: string }> {
  const access = await requireStaff();
  if ("error" in access) {
    return access;
  }

  const parsed = officeHoursSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the office hours.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("save_operating_hours", {
    p_days: parsed.data,
  });

  if (error) {
    return {
      error: knownError(error.message, "We could not save office hours."),
    };
  }

  revalidateOffice();
  return { ok: true };
}

export async function saveClosedDates(
  dates: string[]
): Promise<{ ok: true } | { error: string }> {
  const access = await requireStaff();
  if ("error" in access) {
    return access;
  }

  const parsed = closedDatesSchema.safeParse(dates);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the closed dates.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("save_closed_dates", {
    p_dates: parsed.data,
  });

  if (error) {
    return {
      error: knownError(error.message, "We could not save closed dates."),
    };
  }

  revalidateOffice();
  return { ok: true };
}
