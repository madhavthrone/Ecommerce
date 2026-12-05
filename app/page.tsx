import type { Metadata } from "next";
import { connection } from "next/server";
import { HomeStorefront } from "@/components/store/home-storefront";
import { listStoreCategories } from "@/lib/catalog";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export const instant = false;

export default async function Home() {
  await connection();
  const categories = await listStoreCategories();
  return <HomeStorefront categories={categories} />;
}
