import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CatalogControls } from "@/components/store/catalog-controls";
import { StatusPanel } from "@/components/store/status-panel";
import { listStoreProducts } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Search",
  description: "Search the Morrow catalogue.",
  alternates: { canonical: "/search" },
};

type SearchPageProps = {
  searchParams: Promise<{ q?: string }>;
};

export const instant = false;

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <Suspense
      fallback={
        <main
          aria-busy="true"
          className="page-shell min-h-[60vh] py-12 md:py-20"
        >
          <p className="sr-only">Loading search results</p>
          <div aria-hidden="true" className="catalog-page-skeleton">
            <span className="catalog-page-skeleton__title" />
            <span className="catalog-page-skeleton__toolbar" />
            <span className="catalog-page-skeleton__grid" />
          </div>
        </main>
      }
    >
      <SearchContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchContent({ searchParams }: SearchPageProps) {
  await connection();
  const { q = "" } = await searchParams;
  const query = q.trim();
  const results = query
    ? await listStoreProducts({ search: query, limit: 24 })
    : [];

  return (
    <main className="page-shell min-h-[60vh] py-12 md:py-20">
      <div className="mb-9 border-b border-store-line pb-8">
        <p className="section-kicker">Search the collection</p>
        <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
          {query ? `Results for “${q.trim()}”` : "What are you looking for?"}
        </h1>
        {query && (
          <p className="mt-4 text-sm text-store-muted">
            {results.length} {results.length === 1 ? "product" : "products"}
          </p>
        )}
      </div>
      {query ? (
        <CatalogControls products={results} searchTerm={query} />
      ) : (
        <StatusPanel
          description="Search by product name or collection, or browse all available collections."
          kicker="Start exploring"
          title="Search the catalogue"
          action={{ href: "/", label: "Browse all collections" }}
        />
      )}
    </main>
  );
}
