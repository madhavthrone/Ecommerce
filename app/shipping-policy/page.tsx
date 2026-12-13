import type { Metadata } from "next";
import { PolicyLayout } from "@/components/store/policy-page";

export const metadata: Metadata = {
  title: "Shipping & delivery",
  description: "Shipping coverage, charges, and delivery estimates for Tulsimalas.",
  alternates: { canonical: "/shipping-policy" },
};

export default function ShippingPolicyPage() {
  return (
    <PolicyLayout
      currentPath="/shipping-policy"
      description="We deliver across India, with an expected delivery time of 7–10 working days."
      lastUpdated="13 December 2026"
      sections={[
        {
          heading: "Delivery coverage",
          paragraphs: [
            "We deliver across India, subject to postal-code and courier serviceability. Delivery availability may vary by destination.",
          ],
        },
        {
          heading: "Shipping charges",
          paragraphs: [
            "Any applicable shipping charge is shown at checkout before you place your order. The checkout total includes the shipping charge displayed for that order.",
          ],
        },
        {
          heading: "Delivery estimates and tracking",
          paragraphs: [
            "Expected delivery is 7–10 working days. This is an estimate and may vary by destination, courier operations, weather, or other events outside our control. Tracking details will appear in your order information when available.",
          ],
        },
        {
          heading: "Delivery address and assistance",
          paragraphs: [
            "Please check that your delivery address and phone number are accurate before placing an order. Contact us as soon as possible if you need to correct an address; changes may not be possible once an order is being processed or has been dispatched.",
          ],
        },
      ]}
      title="Shipping & delivery"
    />
  );
}
