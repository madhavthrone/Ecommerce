import type { Metadata } from "next";
import { JsonLdScript } from "@/components/store/json-ld-script";
import { getSiteOrigin } from "@/lib/site-url";
import { whatsappChatUrl } from "@/lib/store-social-links";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Tulsimalas for catalogue and order questions.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const siteOrigin = getSiteOrigin();

  return (
    <>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@type": "ContactPage",
          "@id": `${siteOrigin}/contact#webpage`,
          url: `${siteOrigin}/contact`,
          name: "Contact Tulsimalas",
          isPartOf: { "@id": `${siteOrigin}/#website` },
          mainEntity: { "@id": `${siteOrigin}/#organization` },
        }}
      />
      <main className="page-shell min-h-[60vh] py-12 md:py-20" id="main-content">
        <header className="mb-10 max-w-3xl border-b border-store-line pb-8 md:mb-14">
          <p className="section-kicker">Contact</p>
          <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
            Contact Tulsimalas
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-store-muted md:text-base">
            {whatsappChatUrl
              ? "Use WhatsApp to send a message about the catalogue or an order."
              : "Our WhatsApp contact option is currently unavailable."}
          </p>
        </header>
        {whatsappChatUrl ? (
          <section aria-labelledby="whatsapp-contact-heading" className="max-w-3xl">
            <h2
              className="text-xl font-medium tracking-[-0.03em] md:text-2xl"
              id="whatsapp-contact-heading"
            >
              Message us on WhatsApp
            </h2>
            <a
              className="mt-5 inline-flex min-h-11 items-center border border-store-line px-5 py-2 text-sm font-medium text-store-ink underline underline-offset-4 transition-colors hover:bg-store-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-store-accent"
              href={whatsappChatUrl}
              rel="noreferrer"
              target="_blank"
            >
              Open WhatsApp chat
            </a>
          </section>
        ) : null}
      </main>
    </>
  );
}
