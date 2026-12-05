import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductDetail } from "@/components/store/product-detail";
import { getStoreProductBySku, listStoreCategories, listStoreProducts } from "@/lib/catalog";
import { getProductHref } from "@/lib/store-data";

type ProductPageProps = {
  params: Promise<{ sku: string }>;
};

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  await connection();
  const { sku } = await params;
  const product = await getStoreProductBySku(sku);
  return product
    ? {
        title: product.name,
        description: product.description,
        keywords: product.tags,
        alternates: { canonical: getProductHref(product) },
      }
    : {};
}

export const instant = false;

export default function ProductPage({ params }: ProductPageProps) {
  return (
    <Suspense
      fallback={
        <main aria-busy="true" className="page-shell py-12">
          <p className="sr-only">Loading product details</p>
          <div aria-hidden="true" className="product-page-skeleton">
            <span className="product-page-skeleton__image" />
            <div className="product-page-skeleton__details">
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
        </main>
      }
    >
      <ProductContent params={params} />
    </Suspense>
  );
}

async function ProductContent({ params }: ProductPageProps) {
  await connection();
  const { sku } = await params;
  const product = await getStoreProductBySku(sku);
  if (!product) notFound();

  const [inCategory, categories] = await Promise.all([
    listStoreProducts({ categorySlug: product.categorySlug, limit: 5 }),
    listStoreCategories(),
  ]);
  const recommendations = inCategory
    .filter((candidate) => candidate.slug !== product.slug)
    .slice(0, 4);
  const complementaryCategories = categories
    .filter((category) => category.slug !== product.categorySlug)
    .slice(0, 4);
  const complementaryResults = await Promise.all(
    complementaryCategories.map((category) =>
      listStoreProducts({ categorySlug: category.slug, limit: 1 }),
    ),
  );

  return (
    <ProductDetail
      complementary={complementaryResults.flatMap((products) => products)}
      product={product}
      recommendations={recommendations}
    />
  );
}
