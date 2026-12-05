import type { Metadata } from "next";
import { OrderDetailView } from "@/components/store/order-detail-view";

export const metadata: Metadata = {
  title: "Order status",
  description: "View the latest recorded status for your order.",
};
export const instant = false;

export default async function OrderStatusPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  return <OrderDetailView reference={reference} />;
}
