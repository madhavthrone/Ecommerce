import type { Metadata } from "next";
import { JsonLdScript } from "@/components/store/json-ld-script";
import { getSiteOrigin } from "@/lib/site-url";

export const metadata: Metadata = {
  title: "About",
  description: "Learn about the Tulsimalas japa mala catalogue.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  const siteOrigin = getSiteOrigin();

  return (
    <>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@type": "AboutPage",
          "@id": `${siteOrigin}/about#webpage`,
          url: `${siteOrigin}/about`,
          name: "About Tulsimalas",
          isPartOf: { "@id": `${siteOrigin}/#website` },
          about: { "@id": `${siteOrigin}/#organization` },
        }}
      />
      <main className="page-shell min-h-[60vh] py-12 md:py-20" id="main-content">
        <header className="mb-10 max-w-3xl border-b border-store-line pb-8 md:mb-14">
          <p className="section-kicker">About</p>
          <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
            About Tulsimalas
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-store-muted md:text-base">
            Tulsimalas is a focused catalogue for japa malas. The site lets
            visitors browse available products by category and review each
            product listing.
          </p>
        </header>
        <section aria-labelledby="catalogue-purpose-heading" className="max-w-3xl">
          <h2
            className="text-xl font-medium tracking-[-0.03em] md:text-2xl"
            id="catalogue-purpose-heading"
          >
            Browse the catalogue
          </h2>
          <p className="mt-4 text-sm leading-7 text-store-muted md:text-base">
            Product descriptions and prices are shown on their individual
            pages. Store policies are available in the footer; review them
            before placing an order.
          </p>
        </section>
      </main>
    </>
  );
}
