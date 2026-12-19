export type StoreCategory = {
  id?: string;
  name: string;
  homepageName?: string;
  slug: string;
  description: string;
  image: string;
  productCount?: number;
  showOnHome: boolean;
  updatedAt?: Date;
};

export type StoreProduct = {
  id: string;
  sku: string;
  name: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  shortDescription?: string;
  description: string;
  weight?: string;
  dimensions?: string;
  countryOfOrigin?: string;
  metaTitle?: string;
  metaDescription?: string;
  tags?: string[];
  pricePaise: number;
  compareAtPricePaise?: number;
  stock: number;
  lowStockThreshold?: number;
  image: string;
  imageAlt: string;
  images?: { url: string; altText: string }[];
  featured: boolean;
  updatedAt?: Date;
};

export function formatCategoryDisplayName(name: string): string {
  return name.replace(/\\n|\r?\n/g, " ").replace(/\s+/g, " ").trim();
}

export function formatHomepageCategoryName(name: string): string {
  return name
    .replace(/\\n|\r?\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
}

export const LOW_STOCK_THRESHOLD = 5;

export const categories: StoreCategory[] = [
  {
    name: "Japa Malas",
    slug: "malas",
    description: "Explore japa malas.",
    image: "/products/tulsi-mala.svg",
    showOnHome: true,
  },
];

export const products: StoreProduct[] = [
  {
    id: "mala-tulsi-108",
    sku: "DEMO-MALA-001",
    name: "Tulsi Bead Mala",
    slug: "tulsi-bead-mala",
    categorySlug: "malas",
    categoryName: "Japa Malas",
    description:
      "A strand of naturally varied tulsi beads, finished with a soft cotton tassel. Each piece has its own subtle differences in grain and tone.",
    pricePaise: 129900,
    compareAtPricePaise: 159900,
    stock: 12,
    image: "/products/tulsi-mala.svg",
    imageAlt: "Natural brown bead strand arranged in an oval on a warm neutral surface",
    featured: true,
  },
];

export function getProductBySlug(slug: string) {
  return products.find((product) => product.slug === slug);
}

export function getProductBySku(sku: string) {
  return products.find(
    (product) => product.sku.toLocaleLowerCase() === sku.toLocaleLowerCase(),
  );
}

export function getProductHref(product: Pick<StoreProduct, "slug">) {
  return `/product/${encodeURIComponent(product.slug)}`;
}

export function getCategoryBySlug(slug: string) {
  return categories.find((category) => category.slug === slug);
}

export function formatPrice(pricePaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(pricePaise / 100);
}
