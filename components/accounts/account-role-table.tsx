"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { updateAccountRole } from "@/lib/registrar/account-actions";
import type { StaffAccount } from "@/lib/registrar/accounts";
import { ROLE_LABELS, USER_ROLES, type UserRole } from "@/lib/roles";

const selectClassName =
  "h-8 w-full min-w-32 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

type AccountRoleTableProps = {
  accounts: StaffAccount[];
  currentUserId: string;
};

export function AccountRoleTable({
  accounts,
  currentUserId,
}: AccountRoleTableProps) {
  return (
    <>
      <div className="space-y-3 md:hidden">
        {accounts.map((account) => (
          <article key={account.id} className="surface-card space-y-3 p-4">
            <AccountIdentity account={account} currentUserId={currentUserId} />
            <RoleControl account={account} currentUserId={currentUserId} idSuffix="mobile" />
          </article>
        ))}
      </div>

      <div className="surface-card hidden overflow-x-auto md:block">
        <table className="w-full min-w-3xl text-sm">
          <thead className="border-b bg-muted/40 text-left text-caption">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Student ID</th>
              <th className="px-4 py-3 font-medium">Role</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((account) => (
              <tr key={account.id} className="border-b last:border-0">
                <td className="px-4 py-3">
                  <AccountIdentity account={account} currentUserId={currentUserId} />
                </td>
                <td className="px-4 py-3">{account.email}</td>
                <td className="px-4 py-3 font-mono">{account.studentId ?? "—"}</td>
                <td className="px-4 py-3">
                  <RoleControl
                    account={account}
                    currentUserId={currentUserId}
                    idSuffix="desktop"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function AccountIdentity({
  account,
  currentUserId,
}: {
  account: StaffAccount;
  currentUserId: string;
}) {
  return (
    <div className="min-w-0">
      <p className="font-medium">{account.name}</p>
      {account.id === currentUserId ? (
        <Badge variant="secondary" className="mt-1">
          You
        </Badge>
      ) : null}
      <p className="mt-1 text-sm text-muted-foreground md:hidden">{account.email}</p>
    </div>
  );
}

function RoleControl({
  account,
  currentUserId,
  idSuffix,
}: {
  account: StaffAccount;
  currentUserId: string;
  idSuffix: string;
}) {
  const router = useRouter();
  const [role, setRole] = useState<UserRole>(account.role);
  const [pending, setPending] = useState(false);
  const isSelf = account.id === currentUserId;

  async function save() {
    setPending(true);
    const result = await updateAccountRole(account.id, role);
    setPending(false);

    if ("error" in result) {
      toast.error(result.error);
      return;
    }

    toast.success(`${account.name} is now ${ROLE_LABELS[role].toLowerCase()}`);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`role-${account.id}-${idSuffix}`}>
        Role for {account.name}
      </label>
      <select
        id={`role-${account.id}-${idSuffix}`}
        className={selectClassName}
        value={role}
        disabled={isSelf || pending}
        onChange={(event) => setRole(event.target.value as UserRole)}
      >
        {USER_ROLES.map((option) => (
          <option key={option} value={option}>
            {ROLE_LABELS[option]}
          </option>
        ))}
      </select>
      <Button
        type="button"
        size="sm"
        disabled={isSelf || pending || role === account.role}
        onClick={() => {
          void save();
        }}
      >
        Save
      </Button>
    </div>
  );
}
