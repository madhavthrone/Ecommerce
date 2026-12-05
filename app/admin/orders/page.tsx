import { AdminOrderManager } from "@/components/admin/admin-order-manager";

export const metadata = {
  title: "Orders",
  robots: { index: false, follow: false },
};

export default function AdminOrdersPage() {
  return <AdminOrderManager />;
}
