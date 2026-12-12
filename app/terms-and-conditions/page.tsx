import type { Metadata } from "next";
import { PolicyLayout } from "@/components/store/policy-page";

export const metadata: Metadata = {
  title: "Terms & conditions",
  description: "Draft terms for using Tulsimalas.",
  alternates: { canonical: "/terms-and-conditions" },
};

export default function TermsAndConditionsPage() {
  return (
    <PolicyLayout
      currentPath="/terms-and-conditions"
      description="These draft terms are not a substitute for owner and legal review."
      sections={[
        {
          heading: "Store and catalogue",
          paragraphs: [
            "Product details, images, prices, availability, and checkout settings must be confirmed by the store owner before live sales.",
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
