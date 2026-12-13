import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { CatalogControls } from "@/components/store/catalog-controls";
import {
  getStoreCategoryBySlug,
  listStoreProducts,
} from "@/lib/catalog";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const category = await getStoreCategoryBySlug(slug);
  if (!category) notFound();

  return {
    title: category.name,
    description: category.description,
    alternates: { canonical: `/category/${category.slug}` },
    ...(category.productCount === 0
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

export const instant = false;

export default function CategoryPage({ params }: CategoryPageProps) {
  return (
    <Suspense
      fallback={
        <main
          aria-busy="true"
          className="page-shell min-h-[60vh] py-12 md:py-20"
        >
          <p className="sr-only">Loading collection</p>
          <div aria-hidden="true" className="catalog-page-skeleton">
            <span className="catalog-page-skeleton__title" />
            <span className="catalog-page-skeleton__toolbar" />
            <span className="catalog-page-skeleton__grid" />
          </div>
        </main>
      }
    >
      <CategoryContent params={params} />
    </Suspense>
  );
}

async function CategoryContent({ params }: CategoryPageProps) {
  await connection();
  const { slug } = await params;
  const category = await getStoreCategoryBySlug(slug);
  if (!category) notFound();

  const categoryProducts = await listStoreProducts({
    categorySlug: category.slug,
    limit: 24,
  });

  return (
      <main className="page-shell category-catalog min-h-[60vh] py-12 md:py-20">
      <div className="mb-9 border-b border-store-line pb-8 md:mb-12">
        <p className="section-kicker">Category / {category.name}</p>
        <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
          {category.name}
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-7 text-store-muted md:text-base">
          {category.description}
        </p>
        <p className="mt-5 text-xs text-store-muted">
          {category.productCount ?? categoryProducts.length} products
        </p>
      </div>
      {categoryProducts.length ? (
        <CatalogControls
          categorySlug={category.slug}
          products={categoryProducts}
        />
      ) : (
        <p className="text-sm text-store-muted">
          This collection is ready for its first product. Browse other collections
          in the meantime.
        </p>
      )}
    </main>
  );
}
