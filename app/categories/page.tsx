import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { StoreImage } from "@/components/store/store-image";
import { StatusPanel } from "@/components/store/status-panel";
import { listStoreCategories } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "All categories",
  description: "Browse every category in the Morrow catalogue.",
  alternates: { canonical: "/categories" },
};

export const instant = false;

export default async function CategoriesPage() {
  await connection();
  const categories = await listStoreCategories();

  return (
    <main className="page-shell min-h-[60vh] py-10 md:py-16">
      <header className="mb-8 border-b border-store-line pb-7 md:mb-10 md:pb-9">
        <p className="section-kicker">Browse by category</p>
        <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
          All categories
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-7 text-store-muted md:text-base">
          Explore the catalogue by category and find the collection you are
          looking for.
        </p>
      </header>

      {categories.length ? (
        <ul className="grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <li key={category.slug}>
              <Link
                className="group grid h-full gap-4 border border-store-line bg-store-surface p-3 text-store-ink no-underline transition hover:-translate-y-0.5 hover:border-store-accent sm:p-4"
                href={`/category/${category.slug}`}
              >
                <span className="relative block aspect-square overflow-hidden bg-store-warm">
                  <StoreImage
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                    src={category.image}
                  />
                </span>
                <span className="grid content-start gap-2">
                  <span className="text-lg font-medium tracking-tight">
                    {category.name}
                  </span>
                  <span className="text-sm leading-6 text-store-muted">
                    {category.description}
                  </span>
                  {category.productCount !== undefined ? (
                    <span className="text-xs text-store-muted">
                      {category.productCount}{" "}
                      {category.productCount === 1 ? "product" : "products"}
                    </span>
                  ) : null}
                  <span className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-store-accent">
                    Explore category
                    <span
                      aria-hidden="true"
                      className="transition-transform group-hover:translate-x-1"
                    >
                      →
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <StatusPanel
          description="Categories will appear here once they are added to the catalogue."
          kicker="Catalogue"
          title="No categories yet"
        />
      )}
    </main>
  );
}
