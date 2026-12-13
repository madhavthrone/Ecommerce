import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, permanentRedirect } from "next/navigation";
import { getStoreProductBySlug } from "@/lib/catalog";
import { getProductHref } from "@/lib/store-data";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export const instant = false;

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const product = await getStoreProductBySlug(slug);
  if (!product) notFound();

  return {
    title: product.name,
    description: product.description,
  };
}

export default async function LegacyProductPage({
  params,
}: ProductPageProps) {
  await connection();
  const { slug } = await params;
  const product = await getStoreProductBySlug(slug);
  if (!product) notFound();
  permanentRedirect(getProductHref(product));
}
