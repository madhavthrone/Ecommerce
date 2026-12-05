import type { Metadata } from "next";
import { CartView } from "@/components/store/cart-view";

export const metadata: Metadata = {
  title: "Your bag",
  description: "Review items in your shopping bag.",
};

export default function CartPage() {
  return <CartView />;
}
