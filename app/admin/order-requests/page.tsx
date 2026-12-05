import { OrderRequestManager } from "@/components/admin/order-request-manager";

export const metadata = {
  title: "Cancellation and return requests",
  robots: { index: false, follow: false },
};

export default function OrderRequestsPage() {
  return <OrderRequestManager />;
}
