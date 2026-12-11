import type { Metadata } from "next";
import { PolicyLayout } from "@/components/store/policy-page";

export const metadata: Metadata = {
  title: "Shipping & delivery",
  description:
    "Draft shipping and delivery information for the Morrow storefront.",
  alternates: { canonical: "/shipping-policy" },
};

export default function ShippingPolicyPage() {
  return (
    <PolicyLayout
      currentPath="/shipping-policy"
      description="Shipping coverage, charges, and delivery estimates are not yet confirmed for this storefront."
      sections={[
        {
          heading: "Delivery areas",
          paragraphs: [
            "The regions served by the store have not been provided. Confirm serviceable locations before accepting live orders.",
          ],
        },
        {
          heading: "Shipping charges",
          paragraphs: [
            "Any shipping threshold or charge currently displayed by the prototype is sample configuration, not a confirmed delivery offer. Final shipping charges and any free-delivery threshold must be approved and shown at checkout before launch.",
          ],
        },
        {
          heading: "Dispatch and delivery estimates",
          paragraphs: [
            "Order processing times, carrier arrangements, tracking availability, and delivery estimates have not been confirmed. Do not rely on prototype values as delivery commitments.",
          ],
        },
        {
          heading: "Delivery address",
          paragraphs: [
            "Review the delivery address shown during checkout before placing an order. The store's process for address changes after order placement still needs to be confirmed.",
          ],
        },
      ]}
      title="Shipping & delivery"
    />
  );
}
