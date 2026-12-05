import type { Metadata } from "next";
import { OrderHistory } from "@/components/store/order-history";

export const metadata: Metadata = {
  title: "Order history",
  description: "Review saved orders and their recorded statuses.",
};

export default function OrdersPage() {
  return (
    <main className="page-shell min-h-[60vh] py-12 md:py-20">
      <p className="section-kicker">Your account</p>
      <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] md:text-5xl">
        Order history
      </h1>
      <div className="mt-9">
        <OrderHistory />
      </div>
    </main>
  );
}
