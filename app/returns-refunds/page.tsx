import type { Metadata } from "next";
import { PolicyLayout } from "@/components/store/policy-page";

export const metadata: Metadata = {
  title: "Returns & refunds",
  description:
    "Draft return-request and refund information for the Morrow storefront.",
  alternates: { canonical: "/returns-refunds" },
};

export default function ReturnsRefundsPage() {
  return (
    <PolicyLayout
      currentPath="/returns-refunds"
      description="The current prototype supports return requests, but final eligibility and refund terms still need confirmation."
      sections={[
        {
          heading: "Request window",
          paragraphs: [
            "The current store setting uses a seven-day default window from the recorded fulfilment date for submitting a return request. Confirm this window and its start date before publishing a live policy.",
          ],
        },
        {
          heading: "How to request a return",
          paragraphs: [
            "Sign in, open the relevant order, and submit a request with a reason. Requests are reviewed manually; submitting one does not mean it has been approved.",
          ],
        },
        {
          heading: "Refunds and return arrangements",
          paragraphs: [
            "Eligible products, condition requirements, return shipping responsibility, refund methods, and refund processing times have not been confirmed. These terms must be supplied before customers place live orders.",
          ],
        },
      ]}
      title="Returns & refunds"
    />
  );
}
