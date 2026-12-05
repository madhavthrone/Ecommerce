import { AdminNotificationInbox } from "@/components/admin/admin-notification-center";

export const metadata = {
  title: "Notifications",
  robots: { index: false, follow: false },
};

export default function AdminNotificationsPage() {
  return <AdminNotificationInbox />;
}
