import type { Metadata } from "next";
import { PolicyLayout } from "@/components/store/policy-page";

export const metadata: Metadata = {
  title: "Terms & conditions",
  description: "Draft terms for using the Morrow storefront.",
  alternates: { canonical: "/terms-and-conditions" },
};

export default function TermsAndConditionsPage() {
  return (
    <PolicyLayout
      currentPath="/terms-and-conditions"
      description="These draft terms describe the current concept storefront and are not a substitute for owner and legal review."
      sections={[
        {
          heading: "Store and catalogue",
          paragraphs: [
            "This storefront is still being prepared. Sample products, images, prices, availability, and checkout settings may be demonstration content and must be confirmed before live sales.",
          ],
        },
        {
          heading: "Accounts and orders",
          paragraphs: [
            "Account and order features are provided by the current application. Final rules for order acceptance, cancellations, payment, fulfilment, and customer responsibilities must be reviewed and supplied by the store owner.",
          ],
        },
        {
          heading: "Store identity and governing terms",
          paragraphs: [
            "The legal business name, business address, governing jurisdiction, dispute process, and effective date have not been provided. Complete these details and obtain appropriate review before treating these terms as final.",
          ],
        },
      ]}
      title="Terms & conditions"
    />
  );
}
