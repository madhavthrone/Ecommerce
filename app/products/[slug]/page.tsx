import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import { getStoreProductBySlug } from "@/lib/catalog";
import { getProductHref } from "@/lib/store-data";

type LegacyProductPageProps = {
  params: Promise<{ slug: string }>;
};

export const instant = false;

export async function generateMetadata({
  params,
}: LegacyProductPageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const product = await getStoreProductBySlug(slug);
  if (!product) notFound();

  return {
    title: product.metaTitle || product.name,
    description: product.metaDescription || product.shortDescription || product.description,
  };
}

export default async function LegacyProductPage({
  params,
}: LegacyProductPageProps) {
  await connection();
  const { slug } = await params;
  const product = await getStoreProductBySlug(slug);
  if (!product) notFound();
  permanentRedirect(getProductHref(product));
}
