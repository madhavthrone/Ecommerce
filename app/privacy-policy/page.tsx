import type { Metadata } from "next";
import { PolicyLayout } from "@/components/store/policy-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How the Morrow storefront handles account and shopping data.",
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyLayout
      currentPath="/privacy-policy"
      description="This draft explains the information used by the current storefront features and highlights details that still need confirmation."
      sections={[
        {
          heading: "Information used by the storefront",
          paragraphs: [
            "When you use account and shopping features, the storefront may process account and contact details, email verification state, delivery addresses, wishlist and cart activity, order and payment status records, and product reviews or order-service requests you submit.",
          ],
        },
        {
          heading: "How information is used",
          paragraphs: [
            "Information supports account access, email verification, checkout, order fulfilment, customer-request handling, and review moderation. The final purposes and any additional analytics or marketing use must be confirmed before launch.",
          ],
        },
        {
          heading: "Browser storage",
          paragraphs: [
            "The current storefront uses an authentication session cookie. It may also store cart contents, guest wishlist items, recent searches, and recently viewed products in your browser so those features can work between visits.",
          ],
        },
        {
          heading: "Retention and account deletion",
          paragraphs: [
            "The current account-deletion flow removes account data when there are no orders. When orders exist, account access is revoked and identifying account and service-request details are anonymized while order and payment records are retained. Applicable legal retention periods and the final deletion policy still require confirmation.",
          ],
        },
        {
          heading: "Service providers and contact",
          paragraphs: [
            "The final list of email, payment, hosting, and other service providers, along with the store's legal identity, privacy contact, and applicable jurisdiction, has not yet been supplied. Add and verify these details before publishing a final privacy policy.",
          ],
        },
      ]}
      title="Privacy policy"
    />
  );
}
