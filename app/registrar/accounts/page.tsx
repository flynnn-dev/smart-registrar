import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";

import { AccountRoleTable } from "@/components/accounts/account-role-table";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { requireStaffContext } from "@/lib/auth/session";
import { getStaffAccounts } from "@/lib/registrar/accounts";
import { isAdminRole } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Accounts",
};

export const dynamic = "force-dynamic";

export default async function RegistrarAccountsPage() {
  const context = await requireStaffContext();

  if (!isAdminRole(context.profile.role)) {
    return (
      <div className="space-y-8">
        <PageHeader
          title="Accounts"
          description="Changing who is a student, registrar, or administrator."
        />
        <div className="surface-card">
          <EmptyState
            icon={ShieldCheck}
            title="Administrators only"
            description="Registrars use the same office tools. Only an administrator can open this page and change account roles."
          />
        </div>
      </div>
    );
  }

  const accounts = await getStaffAccounts();

  return (
    <div className="space-y-8">
      <PageHeader
        title="Accounts"
        description="This page is only in the administrator menu. Change a person's role here. Your own role stays locked."
      />
      <AccountRoleTable accounts={accounts} currentUserId={context.userId} />
    </div>
  );
}
