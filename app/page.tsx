import type { Metadata } from "next";
import { connection } from "next/server";
import { HomeStorefront } from "@/components/store/home-storefront";
import { JsonLdScript } from "@/components/store/json-ld-script";
import { WebMcpCatalogTools } from "@/components/store/webmcp-catalog-tools";
import { listStoreCategories } from "@/lib/catalog";
import { getSiteOrigin } from "@/lib/site-url";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export const instant = false;

export default async function Home() {
  await connection();
  const categories = await listStoreCategories();
  const siteOrigin = getSiteOrigin();

  return (
    <>
      <WebMcpCatalogTools />
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          "@id": `${siteOrigin}/#webpage`,
          url: siteOrigin,
          name: "Tulsimalas — Japa malas",
          isPartOf: { "@id": `${siteOrigin}/#website` },
          about: { "@id": `${siteOrigin}/#organization` },
        }}
      />
      <HomeStorefront categories={categories} />
    </>
  );
}
