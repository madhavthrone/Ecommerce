import type { Metadata } from "next";
import { PolicyLayout } from "@/components/store/policy-page";

export const metadata: Metadata = {
  title: "Terms & conditions",
  description: "Terms for using the Tulsimalas online store.",
  alternates: { canonical: "/terms-and-conditions" },
};

export default function TermsAndConditionsPage() {
  return (
    <PolicyLayout
      currentPath="/terms-and-conditions"
      description="These terms apply when you browse Tulsimalas or place an order through our store."
      lastUpdated="13 December 2026"
      sections={[
        {
          heading: "Store and catalogue information",
          paragraphs: [
            "Tulsimalas is operated by Vrajwasi Global Private Limited. Product descriptions, images, prices, and availability information are presented on each listing and may change as the catalogue is updated. If a listing contains a clear error or an item becomes unavailable, we may contact you to correct or cancel the affected order. If payment has already been collected for a cancelled order, we will arrange a refund.",
          ],
        },
        {
          heading: "Accounts, orders, and payment",
          paragraphs: [
            "You are responsible for providing accurate account, contact, and delivery details and for keeping your sign-in credentials secure. Orders are subject to stock availability and confirmation. Available payment methods and any shipping charge are shown at checkout. Cancellation requests may be submitted from your order details before fulfilment; a request is reviewed according to the order's status and is not automatically approved.",
          ],
        },
        {
          heading: "Delivery, returns, and refunds",
          paragraphs: [
            "Expected delivery is 7–10 working days across India, subject to postal-code and courier serviceability. Returns are accepted only for damaged or defective items reported within 72 hours of delivery with an unboxing video sent through WhatsApp. See our Shipping & Delivery and Returns & Refunds policies for the applicable process.",
          ],
        },
        {
          heading: "Acceptable use and intellectual property",
          paragraphs: [
            "Use the store lawfully and do not interfere with its security, availability, or other customers' use. Store text, design, and branding belong to Tulsimalas or its licensors and may not be copied or used commercially without permission. Product images and descriptions may be used only to present the relevant catalogue items.",
          ],
        },
        {
          heading: "Liability and governing law",
          paragraphs: [
            "Nothing in these terms limits any consumer rights that cannot be excluded under applicable law. These terms are governed by the laws of India, with disputes subject to courts of competent jurisdiction in Uttar Pradesh, India.",
          ],
        },
      ]}
      title="Terms & conditions"
    />
  );
}
