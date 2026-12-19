import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { ProductDetail } from "@/components/store/product-detail";
import { JsonLdScript } from "@/components/store/json-ld-script";
import { getStoreProductBySku, getStoreProductBySlug, listStoreCategories, listStoreProducts } from "@/lib/catalog";
import { getSiteOrigin } from "@/lib/site-url";
import { createProductStructuredData } from "@/lib/structured-data";
import { getProductHref } from "@/lib/store-data";
import {
  getPublicProductRatingSummary,
  type PublicProductRatingSummary,
} from "@/lib/public-reviews";

type ProductPageProps = {
  params: Promise<{ sku: string }>;
};

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  await connection();
  const { sku } = await params;
  const product = (await getStoreProductBySlug(sku)) ?? (await getStoreProductBySku(sku));
  if (!product) notFound();

  return {
    title: product.metaTitle || product.name,
    description: product.metaDescription || product.shortDescription || product.description,
    keywords: product.tags,
    alternates: { canonical: getProductHref(product) },
  };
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
  const product = (await getStoreProductBySlug(sku)) ?? (await getStoreProductBySku(sku));
  if (!product) notFound();
  if (product.slug !== sku) permanentRedirect(getProductHref(product));

  const ratingSummaryPromise: Promise<PublicProductRatingSummary | null> =
    getPublicProductRatingSummary(product.id).catch((error: unknown) => {
      console.error("Product rating summary fetch error:", error);
      return null;
    });
  const [inCategory, categories, ratingSummary] = await Promise.all([
    listStoreProducts({ categorySlug: product.categorySlug, limit: 5 }),
    listStoreCategories(),
    ratingSummaryPromise,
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
    <>
      <JsonLdScript
        data={createProductStructuredData(
          product,
          getSiteOrigin(),
          ratingSummary ?? undefined,
        )}
      />
      <ProductDetail
        complementary={complementaryResults.flatMap((products) => products)}
        product={product}
        ratingSummary={ratingSummary}
        recommendations={recommendations}
      />
    </>
  );
}
