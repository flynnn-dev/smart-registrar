import { AppShell } from "@/components/layout/app-shell";
import {
  getRequestPathname,
  requireStaffContext,
  toAppUser,
} from "@/lib/auth/session";
import { getNotificationInbox } from "@/lib/notifications/query";
import { registrarNavigation, registrarNavigationGroups, titleForPath } from "@/lib/navigation";
import { getOfficeIdentity } from "@/lib/office/identity";

export default async function RegistrarLayout({
  children,
}: LayoutProps<"/registrar">) {
  const context = await requireStaffContext();
  const pathname = await getRequestPathname();

  if (pathname === "/registrar/board") {
    return children;
  }

  const [inbox, identity] = await Promise.all([
    getNotificationInbox(context.userId),
    getOfficeIdentity(),
  ]);

  return (
    <AppShell
      title={
        pathname.startsWith("/registrar/notifications")
          ? "Notifications"
          : titleForPath(pathname, registrarNavigation, "Registrar portal")
      }
      navigation={registrarNavigation}
      groups={registrarNavigationGroups}
      user={toAppUser(context.profile)}
      inbox={inbox}
      schoolName={identity.schoolName}
    >
      {children}
    </AppShell>
  );
}
