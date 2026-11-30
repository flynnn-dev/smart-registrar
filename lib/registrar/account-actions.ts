"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getAuthContext } from "@/lib/auth/session";
import { USER_ROLES, isAdminRole, type UserRole } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const roleSchema = z.enum(USER_ROLES);

export async function updateAccountRole(
  accountId: string,
  role: UserRole
): Promise<{ ok: true } | { error: string }> {
  const parsedRole = roleSchema.safeParse(role);
  const parsedId = z.string().uuid().safeParse(accountId);

  if (!parsedRole.success || !parsedId.success) {
    return { error: "Choose a valid account role." };
  }

  const context = await getAuthContext();

  if (!context || !isAdminRole(context.profile.role)) {
    return { error: "Only an administrator can change account roles." };
  }

  if (parsedId.data === context.userId) {
    return { error: "You cannot change your own role." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: current, error: currentError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (currentError || !current) {
    return { error: "That account could not be found." };
  }

  if (current.role === parsedRole.data) {
    return { ok: true };
  }

  if (current.role === "admin" && parsedRole.data !== "admin") {
    const { count, error: countError } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");

    if (countError) {
      return { error: "We could not check the remaining administrators." };
    }

    if ((count ?? 0) <= 1) {
      return { error: "Keep at least one administrator." };
    }
  }

  const { error } = await supabase
    .from("profiles")
    .update({ role: parsedRole.data })
    .eq("id", parsedId.data);

  if (error) {
    return { error: "We could not update that account role." };
  }

  revalidatePath("/registrar/accounts");
  return { ok: true };
}
