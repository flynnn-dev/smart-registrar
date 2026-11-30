import { AppShell } from "@/components/layout/app-shell";
import {
  getRequestPathname,
  requireStudentContext,
  toAppUser,
} from "@/lib/auth/session";
import { getNotificationInbox } from "@/lib/notifications/query";
import { getOfficeIdentity } from "@/lib/office/identity";
import { studentNavigation, studentPageTitles, titleForPath } from "@/lib/navigation";

export default async function StudentLayout({
  children,
}: LayoutProps<"/student">) {
  const context = await requireStudentContext();
  const pathname = await getRequestPathname();
  const [inbox, identity] = await Promise.all([
    getNotificationInbox(context.userId),
    getOfficeIdentity(),
  ]);

  return (
    <AppShell
      title={titleForPath(pathname, studentPageTitles, "Student portal")}
      navigation={studentNavigation}
      user={toAppUser(context.profile)}
      inbox={inbox}
      schoolName={identity.schoolName}
      mobileNav="tabs"
    >
      {children}
    </AppShell>
  );
}
