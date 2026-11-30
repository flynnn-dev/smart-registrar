import "server-only";

import {
  APP_CONTACT_EMAIL,
  APP_CONTACT_LOCATION,
  APP_CONTACT_OFFICE,
  APP_SCHOOL_NAME,
} from "@/lib/brand";
import type { OfficeIdentity } from "@/lib/office/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type { OfficeIdentity };

export const DEFAULT_OFFICE_IDENTITY: OfficeIdentity = {
  schoolName: APP_SCHOOL_NAME,
  officeName: APP_CONTACT_OFFICE,
  email: APP_CONTACT_EMAIL,
  location: APP_CONTACT_LOCATION,
};

function asIdentity(value: unknown): OfficeIdentity | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const schoolName = record.schoolName;
  const officeName = record.officeName;
  const email = record.email;
  const location = record.location;

  if (
    typeof schoolName !== "string" ||
    typeof officeName !== "string" ||
    typeof email !== "string" ||
    typeof location !== "string"
  ) {
    return null;
  }

  return { schoolName, officeName, email, location };
}

export async function getOfficeIdentity(): Promise<OfficeIdentity> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("office_identity");

    if (error) {
      return DEFAULT_OFFICE_IDENTITY;
    }

    return asIdentity(data) ?? DEFAULT_OFFICE_IDENTITY;
  } catch {
    return DEFAULT_OFFICE_IDENTITY;
  }
}
