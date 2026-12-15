import { formatPrice, getProductHref } from "@/lib/store-data";
import { listStoreCategories, listStoreProducts } from "@/lib/catalog";
import { getSiteOrigin } from "@/lib/site-url";

function escapeMarkdownLabel(value: string) {
  return value.replace(/[\\[\]]/g, "\\$&");
}

export async function GET() {
  const origin = getSiteOrigin();
  const [categories, products] = await Promise.all([
    listStoreCategories(),
    listStoreProducts({ limit: 48 }),
  ]);
  const sections = [
    "# Tulsimalas",
    "",
    "> Explore the public Tulsimalas catalogue of japa malas and everyday objects.",
    "",
    "## Key pages",
    "",
    `- [Home](${origin}/)`,
    `- [About Tulsimalas](${origin}/about)`,
    `- [Contact Tulsimalas](${origin}/contact)`,
    `- [All categories](${origin}/categories)`,
    `- [Search products](${origin}/search)`,
    `- [Shipping policy](${origin}/shipping-policy)`,
    `- [Returns and refunds](${origin}/returns-refunds)`,
    `- [Privacy policy](${origin}/privacy-policy)`,
    `- [Terms and conditions](${origin}/terms-and-conditions)`,
    "",
    "## Categories",
    "",
    ...categories.map(
      (category) =>
        `- [${escapeMarkdownLabel(category.name)}](${origin}/category/${encodeURIComponent(category.slug)})`,
    ),
    "",
    "## Products",
    "",
    ...products.map(
      (product) =>
        `- [${escapeMarkdownLabel(product.name)}](${origin}${getProductHref(product)}) - ${formatPrice(product.pricePaise)}${product.stock > 0 ? " (available)" : " (unavailable)"}`,
    ),
    "",
  ];

  return new Response(sections.join("\n"), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=120",
    },
  });
}
