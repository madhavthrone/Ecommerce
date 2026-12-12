import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { StoreIcon } from "@/components/store/icons";
import { StoreImage } from "@/components/store/store-image";
import { StatusPanel } from "@/components/store/status-panel";
import { listStoreCategories } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "All categories",
  description: "Browse every category in the Tulsimalas catalogue.",
  alternates: { canonical: "/categories" },
};

export const instant = false;

export default async function CategoriesPage() {
  await connection();
  const categories = await listStoreCategories();

  return (
    <main className="page-shell category-directory min-h-[60vh] py-10 md:py-16">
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
        <ul className="category-pinboard grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category, index) => (
            <li key={category.slug}>
              <Link
                className="category-pinboard__card group text-store-ink no-underline"
                href={`/category/${category.slug}`}
              >
                <span className="category-pinboard__image relative block aspect-square overflow-hidden bg-store-warm">
                  <StoreImage
                    alt=""
                    aria-hidden="true"
                    className="object-cover transition-transform duration-200 group-hover:scale-105"
                    fill
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 46vw, 100vw"
                    src={category.image}
                  />
                </span>
                <span className="category-pinboard__caption">
                  <span className="category-pinboard__index">
                    {String(index + 1).padStart(2, "0")} / COLLECTION
                  </span>
                  <span className="category-pinboard__name">
                    {category.name}
                  </span>
                  {category.productCount !== undefined ? (
                    <span className="category-pinboard__count">
                      {category.productCount}{" "}
                      {category.productCount === 1 ? "piece" : "pieces"}
                    </span>
                  ) : null}
                </span>
                <span
                  aria-hidden="true"
                  className="category-pinboard__arrow text-store-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-store-accent"
                >
                  <StoreIcon name="arrow" size={16} />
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
