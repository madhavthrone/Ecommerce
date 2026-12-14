import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CatalogControls } from "@/components/store/catalog-controls";
import { StoreIcon } from "@/components/store/icons";
import { StoreImage } from "@/components/store/store-image";
import { StatusPanel } from "@/components/store/status-panel";
import { SearchPageBox } from "@/components/store/search-page-box";
import { listStoreCategories } from "@/lib/catalog";
import { searchSite } from "@/lib/site-search";

export const metadata: Metadata = {
  title: "Search",
  description: "Search the Tulsimalas catalogue.",
  alternates: { canonical: "/search" },
  robots: { index: false, follow: true },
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
  const [categories, siteResults] = await Promise.all([
    query ? Promise.resolve([]) : listStoreCategories(),
    query ? searchSite(query, { productLimit: 24 }) : Promise.resolve(null),
  ]);
  const productResults = siteResults?.products ?? [];

  return (
    <main className="page-shell min-h-[60vh] py-12 md:py-20">
      <div className="mb-9 border-b border-store-line pb-8">
        <SearchPageBox key={query} initialQuery={query} />
      </div>
      <div className="mb-9">
        <p className="section-kicker">Search the site</p>
        <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
          {query ? `Results for “${q.trim()}”` : "Search the catalogue"}
        </h1>
        {query && (
          <p className="mt-4 text-sm text-store-muted">
            Results from products, collections, and helpful pages
          </p>
        )}
      </div>
      {query ? (
        <>
          {siteResults &&
          (siteResults.categories.length > 0 || siteResults.pages.length > 0) ? (
            <div className="mb-12 grid gap-10 md:grid-cols-2">
              {siteResults.categories.length ? (
                <section aria-labelledby="search-matching-collections">
                  <h2
                    className="mb-4 text-xl font-medium tracking-tight"
                    id="search-matching-collections"
                  >
                    Collections
                  </h2>
                  <ul className="grid list-none gap-3 p-0">
                    {siteResults.categories.map((category) => (
                      <li key={category.slug}>
                        <Link
                          className="flex min-h-16 items-center justify-between gap-4 border border-store-line bg-store-surface px-4 py-3 text-store-ink no-underline transition hover:border-store-accent"
                          href={`/category/${encodeURIComponent(category.slug)}`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-medium">
                              {category.name}
                            </span>
                            <span className="mt-1 block truncate text-xs text-store-muted">
                              {category.description}
                            </span>
                          </span>
                          <span aria-hidden="true" className="text-store-accent">
                            ↗
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              {siteResults.pages.length ? (
                <section aria-labelledby="search-matching-pages">
                  <h2
                    className="mb-4 text-xl font-medium tracking-tight"
                    id="search-matching-pages"
                  >
                    Pages &amp; policies
                  </h2>
                  <ul className="grid list-none gap-3 p-0">
                    {siteResults.pages.map((page) => (
                      <li key={page.href}>
                        <Link
                          className="flex min-h-16 items-center justify-between gap-4 border border-store-line bg-store-surface px-4 py-3 text-store-ink no-underline transition hover:border-store-accent"
                          href={page.href}
                        >
                          <span className="min-w-0">
                            <span className="mb-1 block text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-store-accent">
                              {page.kind}
                            </span>
                            <span className="block truncate font-medium">
                              {page.title}
                            </span>
                            <span className="mt-1 block text-xs text-store-muted">
                              {page.description}
                            </span>
                          </span>
                          <span aria-hidden="true" className="text-store-accent">
                            ↗
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          ) : null}
          {productResults.length ? (
            <section aria-labelledby="search-matching-products">
              <h2
                className="mb-4 text-xl font-medium tracking-tight"
                id="search-matching-products"
              >
                Products
              </h2>
              <CatalogControls products={productResults} searchTerm={query} />
            </section>
          ) : null}
          {!siteResults?.categories.length &&
          !siteResults?.pages.length &&
          !productResults.length ? (
            <StatusPanel
              description="Try a different spelling or a broader search. You can also search for a collection, a policy, or a price such as “mala under 500”."
              kicker="No matches"
              title="We couldn’t find that yet"
            />
          ) : null}
        </>
      ) : categories.length ? (
        <section aria-labelledby="search-collections-heading">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <h2
              className="text-2xl font-medium tracking-[-0.04em] md:text-3xl"
              id="search-collections-heading"
            >
              Browse by collection
            </h2>
            <Link
              className="text-sm font-medium text-store-accent underline decoration-store-line underline-offset-4 transition hover:decoration-store-accent"
              href="/categories"
            >
              View all collections
            </Link>
          </div>
          <ul className="grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category, index) => (
              <li key={category.slug}>
                <Link
                  className="group grid grid-cols-[76px_minmax(0,1fr)_20px] items-center gap-4 border border-store-line bg-store-surface p-3 text-store-ink no-underline transition hover:border-store-accent hover:bg-white sm:p-3.5"
                  href={`/category/${category.slug}`}
                >
                  <span className="relative block aspect-square w-[76px] overflow-hidden bg-store-warm">
                    <StoreImage
                      alt=""
                      aria-hidden="true"
                      className="object-cover transition-transform duration-200 group-hover:scale-105"
                      fill
                      sizes="76px"
                      src={category.image}
                    />
                  </span>
                  <span className="grid min-w-0 gap-1">
                    <span className="text-[0.62rem] tracking-[0.08em] text-store-muted">
                      {String(index + 1).padStart(2, "0")} / COLLECTION
                    </span>
                    <span className="truncate text-base font-medium tracking-tight">
                      {category.name}
                    </span>
                    {category.productCount !== undefined ? (
                      <span className="text-xs text-store-muted">
                        {category.productCount}{" "}
                        {category.productCount === 1 ? "piece" : "pieces"}
                      </span>
                    ) : null}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-store-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-store-accent"
                  >
                    <StoreIcon name="arrow" size={16} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <StatusPanel
          description="Collections will appear here once they are added to the catalogue."
          kicker="Catalogue"
          title="No collections yet"
        />
      )}
    </main>
  );
}
