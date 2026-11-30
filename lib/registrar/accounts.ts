import "server-only";

import type { UserRole } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type StaffAccount = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  studentId: string | null;
};

const ROLE_ORDER: Record<UserRole, number> = {
  admin: 0,
  registrar: 1,
  student: 2,
};

export async function getStaffAccounts(): Promise<StaffAccount[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, student_id");

  if (error) {
    throw new Error(`Unable to load accounts: ${error.message}`);
  }

  return (data ?? [])
    .map((row) => ({
      id: row.id,
      name: row.full_name?.trim() || row.email,
      email: row.email,
      role: row.role,
      studentId: row.student_id,
    }))
    .sort((left, right) => {
      const byRole = ROLE_ORDER[left.role] - ROLE_ORDER[right.role];
      if (byRole !== 0) {
        return byRole;
      }

      return left.name.localeCompare(right.name);
    });
}
