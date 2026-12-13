import type { Metadata } from "next";
import { PolicyLayout } from "@/components/store/policy-page";

export const metadata: Metadata = {
  title: "Returns & refunds",
  description: "Return, replacement, and refund terms for damaged or defective items.",
  alternates: { canonical: "/returns-refunds" },
};

export default function ReturnsRefundsPage() {
  return (
    <PolicyLayout
      currentPath="/returns-refunds"
      description="Returns are accepted only for items that arrive damaged or defective."
      lastUpdated="13 December 2026"
      sections={[
        {
          heading: "Eligible returns and reporting window",
          paragraphs: [
            "A return request is accepted only when an item arrives damaged or defective. Contact us and submit a return request within 72 hours of delivery. Requests for other reasons, including a change of mind, are not eligible under this policy.",
          ],
        },
        {
          heading: "Unboxing video and return request",
          paragraphs: [
            "Provide an unboxing video as proof by sending it through the WhatsApp contact link on our Contact page within the same 72-hour period. Also sign in, open the order, and submit a damage or defect request. Please wait for our review and return instructions before sending an item back. Claims are reviewed individually and are not approved automatically.",
          ],
        },
        {
          heading: "Return shipping and resolution",
          paragraphs: [
            "For an approved damage or defect claim, Tulsimalas covers the return shipping cost. After reviewing the returned item, we will confirm whether the resolution is a refund or replacement.",
          ],
        },
        {
          heading: "Refund timing",
          paragraphs: [
            "After a refund is approved and initiated, it takes 7–15 working days to appear. The exact credit date depends on the payment method and the relevant bank or payment provider.",
          ],
        },
      ]}
      title="Returns & refunds"
    />
  );
}
