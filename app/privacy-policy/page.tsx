import type { Metadata } from "next";
import { PolicyLayout } from "@/components/store/policy-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Tulsimalas collects, uses, and protects customer information.",
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyLayout
      currentPath="/privacy-policy"
      description="This policy explains how Vrajwasi Global Private Limited, operating as Tulsimalas, handles information when you use our store."
      lastUpdated="13 December 2026"
      sections={[
        {
          heading: "Who we are",
          paragraphs: [
            "Tulsimalas is operated by Vrajwasi Global Private Limited. You can contact us through the WhatsApp link on our Contact page for questions or requests about your personal information.",
          ],
        },
        {
          heading: "Information used on this site",
          paragraphs: [
            "Depending on the features you use, we process account details such as your name, email address, and phone number; delivery addresses; cart and wishlist contents; order, payment-status, and fulfilment records; and reviews or support requests you submit. If you report a damaged or defective item, you may send an unboxing video through WhatsApp as supporting evidence.",
          ],
        },
        {
          heading: "How information is used",
          paragraphs: [
            "We use this information to provide account access, verify email addresses, process orders and payments, arrange delivery, respond to support requests, review damage or defect claims, moderate product reviews, protect the store, and meet legal obligations. We do not use customer information for unrelated marketing through this site.",
          ],
        },
        {
          heading: "Browser storage",
          paragraphs: [
            "The site uses an authentication session cookie and may store cart contents, guest wishlist items, recent searches, and recently viewed products in your browser so these features continue to work between visits.",
          ],
        },
        {
          heading: "Sharing and retention",
          paragraphs: [
            "Information is shared only as needed with service providers that support hosting, authentication, email, payment processing, delivery, and customer communications, or when disclosure is required by law. We keep account and order information for as long as needed to provide the service and meet legal, accounting, security, and dispute-resolution needs. When an account is deleted, login and profile details are removed if there are no orders; where order records must remain, identifying account and service-request details are anonymized while order and payment records are retained.",
          ],
        },
        {
          heading: "Your choices and contact",
          paragraphs: [
            "You may contact us to request access to or correction of your account details, or to request account deletion. We may retain transaction records where required for legal, accounting, security, or dispute-resolution purposes. Messages and videos sent through WhatsApp are also subject to WhatsApp's own privacy terms.",
          ],
        },
      ]}
      title="Privacy policy"
    />
  );
}
