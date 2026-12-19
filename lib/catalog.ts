import { hasDatabaseEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";
import {
  categories as sampleCategories,
  getCategoryBySlug as getSampleCategoryBySlug,
  getProductBySku as getSampleProductBySku,
  getProductBySlug as getSampleProductBySlug,
  products as sampleProducts,
  formatCategoryDisplayName,
  type StoreCategory,
  type StoreProduct,
} from "@/lib/store-data";
import { DEFAULT_LOW_STOCK_THRESHOLD, getStoreSettings } from "@/lib/store-settings";
import {
  matchesPriceIntent,
  parseSearchIntent,
  scoreSearchText,
} from "@/lib/search-intent";

export type CatalogSortOrder =
  | "featured"
  | "price-low"
  | "price-high"
  | "newest"
  | "name";

type CatalogOptions = {
  categorySlug?: string;
  search?: string;
  featured?: boolean;
  includeOutOfStock?: boolean;
  limit?: number;
  imageLimit?: number;
  sort?: CatalogSortOrder;
};

function categoryPlaceholder(slug: string) {
  return (
    sampleCategories.find((category) => category.slug === slug)?.image ??
    "/products/bead-object.svg"
  );
}

export function buildSearchTokens(search?: string): string[] {
  return parseSearchIntent(search).tokens;
}

export function parseStoredProductTags(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((tag): tag is string => typeof tag === "string")
    : [];
}

export function matchesSearchTokens(
  product: {
    name: string;
    description: string;
    tags?: unknown;
    category: { name: string };
  },
  tokens: string[],
): boolean {
  if (tokens.length === 0) return true;
  return scoreSearchText(tokens.join(" "), [
    product.name,
    product.description,
    product.category.name,
    ...parseStoredProductTags(product.tags),
  ]) > 0;
}

export function toStoreProduct(product: {
  id: string;
  name: string;
  slug: string;
  sku: string;
  shortDescription?: string;
  description: string;
  weight?: string;
  dimensions?: string;
  countryOfOrigin?: string;
  metaTitle?: string;
  metaDescription?: string;
  tags?: unknown;
  pricePaise: number;
  compareAtPricePaise: number | null;
  stock: number;
  featured: boolean;
  updatedAt?: Date;
  category: { name: string; slug: string };
  images: { url: string; altText: string }[];
}, lowStockThreshold = DEFAULT_LOW_STOCK_THRESHOLD): StoreProduct {
  const images =
    product.images.length > 0
      ? product.images
      : [
          {
            url: categoryPlaceholder(product.category.slug),
            altText: `${formatCategoryDisplayName(product.category.name)} product placeholder illustration`,
          },
        ];
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    slug: product.slug,
    categorySlug: product.category.slug,
    categoryName: formatCategoryDisplayName(product.category.name),
    shortDescription: product.shortDescription ?? "",
    description: product.description,
    weight: product.weight ?? "",
    dimensions: product.dimensions ?? "",
    countryOfOrigin: product.countryOfOrigin ?? "",
    metaTitle: product.metaTitle || product.name.slice(0, 60),
    metaDescription: (
      product.metaDescription || product.shortDescription || product.description
    ).slice(0, 160),
    tags: parseStoredProductTags(product.tags),
    pricePaise: product.pricePaise,
    compareAtPricePaise: product.compareAtPricePaise ?? undefined,
    stock: product.stock,
    lowStockThreshold,
    image: images[0].url,
    imageAlt: images[0].altText,
    images,
    featured: product.featured,
    updatedAt: product.updatedAt,
  };
}

export async function listStoreCategories(): Promise<StoreCategory[]> {
  if (!hasDatabaseEnvironment()) {
    return sampleCategories.map((category) => ({
      ...category,
      name: formatCategoryDisplayName(category.name),
      homepageName: category.name,
    }));
  }

  try {
    const settings = await getStoreSettings();
    const records = await prisma.category.findMany({
    where: {
      isActive: true,
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      imageUrl: true,
      showOnHome: true,
      updatedAt: true,
      _count: { select: { productCategories: { where: { product: { isActive: true, ...(settings.showOutOfStockProducts ? {} : { stock: { gt: 0 } }) } } } } },
    },
  });

    return records.map((category) => ({
      id: category.id,
      name: formatCategoryDisplayName(category.name),
      homepageName: category.name,
      slug: category.slug,
      description: category.description,
      image: category.imageUrl ?? categoryPlaceholder(category.slug),
      productCount: category._count.productCategories,
      showOnHome: category.showOnHome,
      updatedAt: category.updatedAt,
    }));
  } catch {
    return sampleCategories.map((category) => ({
      ...category,
      name: formatCategoryDisplayName(category.name),
      homepageName: category.name,
    }));
  }
}

export async function listStoreProducts(
  options: CatalogOptions = {},
): Promise<StoreProduct[]> {
  const {
    categorySlug,
    search,
    featured,
    includeOutOfStock = false,
    limit,
    imageLimit = 4,
    sort = "featured",
  } = options;
  const intent = parseSearchIntent(search);
  const tokens = intent.tokens;
  const matchesProduct = (product: StoreProduct) =>
    matchesPriceIntent(product.pricePaise, intent) &&
    (intent.tokens.length === 0 ||
      scoreSearchText(search ?? "", [
        product.name,
        product.description,
        product.categoryName,
        ...(product.tags ?? []),
      ]) > 0);

  if (!hasDatabaseEnvironment()) {
    const settings = await getStoreSettings().catch(() => null);
    const filteredProducts = sampleProducts.filter((product) => {
      if (!includeOutOfStock && settings?.showOutOfStockProducts === false && product.stock <= 0) return false;
      if (categorySlug && product.categorySlug !== categorySlug) return false;
      if (featured !== undefined && product.featured !== featured) return false;
      if (!search?.trim()) return true;
      return matchesProduct(product);
    });
    const sorted = [...filteredProducts].sort((a, b) => {
      if (sort === "price-low") return a.pricePaise - b.pricePaise;
      if (sort === "price-high") return b.pricePaise - a.pricePaise;
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "newest") return 0;
      return Number(b.featured) - Number(a.featured);
    });
    if (search?.trim()) {
      sorted.sort(
        (left, right) =>
          scoreSearchText(search, [
            right.name,
            right.categoryName,
            right.description,
            ...(right.tags ?? []),
          ]) -
          scoreSearchText(search, [
            left.name,
            left.categoryName,
            left.description,
            ...(left.tags ?? []),
          ]),
      );
    }
    const formatted = sorted.map((product) => ({
      ...product,
      categoryName: formatCategoryDisplayName(product.categoryName),
    }));
    return limit === undefined ? formatted : formatted.slice(0, limit);
  }

  try {
    const settings = await getStoreSettings();

    const orderBy =
    sort === "price-low"
      ? [{ pricePaise: "asc" as const }, { createdAt: "desc" as const }]
      : sort === "price-high"
        ? [{ pricePaise: "desc" as const }, { createdAt: "desc" as const }]
        : sort === "name"
          ? [{ name: "asc" as const }]
          : sort === "newest"
            ? [{ createdAt: "desc" as const }]
            : [{ featured: "desc" as const }, { createdAt: "desc" as const }];

    const records = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(settings.showOutOfStockProducts || includeOutOfStock ? {} : { stock: { gt: 0 } }),
      ...(categorySlug
        ? {
            productCategories: {
              some: {
                category: { isActive: true, slug: categorySlug },
              },
            },
          }
        : {
            productCategories: { some: { category: { isActive: true } } },
          }),
      ...(featured === undefined ? {} : { featured }),
      ...(intent.minPricePaise === undefined && intent.maxPricePaise === undefined
        ? {}
        : {
            pricePaise: {
              ...(intent.minPricePaise === undefined
                ? {}
                : { gte: intent.minPricePaise }),
              ...(intent.maxPricePaise === undefined
                ? {}
                : { lte: intent.maxPricePaise }),
            },
          }),
    },
    orderBy,
    ...(!search?.trim() && limit ? { take: limit } : {}),
    select: {
      id: true,
      name: true,
      slug: true,
      sku: true,
      shortDescription: true,
      description: true,
      tags: true,
      pricePaise: true,
      compareAtPricePaise: true,
      stock: true,
      featured: true,
      updatedAt: true,
      category: { select: { name: true, slug: true } },
      productCategories: { select: { category: { select: { name: true, slug: true } } } },
      images: {
        orderBy: { position: "asc" },
        take: imageLimit,
        select: { url: true, altText: true },
      },
    },
  });

    const products = records
      .filter(
        (record) =>
          matchesSearchTokens(record, tokens) &&
          matchesPriceIntent(record.pricePaise, intent),
      )
      .map((record) => toStoreProduct(record, settings.lowStockThreshold));
    if (search?.trim()) {
      products.sort(
        (left, right) =>
          scoreSearchText(search, [
            right.name,
            right.categoryName,
            right.description,
            ...(right.tags ?? []),
          ]) -
          scoreSearchText(search, [
            left.name,
            left.categoryName,
            left.description,
            ...(left.tags ?? []),
          ]),
      );
    }
    return limit ? products.slice(0, limit) : products;
  } catch {
    const settings = await getStoreSettings().catch(() => null);
    const fallbackProducts = sampleProducts
      .filter((product) => {
        if (settings?.showOutOfStockProducts === false && product.stock <= 0) {
          return false;
        }
        if (categorySlug && product.categorySlug !== categorySlug) return false;
        if (featured !== undefined && product.featured !== featured) return false;
        return !search?.trim() || matchesProduct(product);
      })
      .sort((left, right) => {
        if (sort === "price-low") return left.pricePaise - right.pricePaise;
        if (sort === "price-high") return right.pricePaise - left.pricePaise;
        if (sort === "name") return left.name.localeCompare(right.name);
        if (sort === "newest") return 0;
        return Number(right.featured) - Number(left.featured);
      });
    if (search?.trim()) {
      fallbackProducts.sort(
        (left, right) =>
          scoreSearchText(search, [
            right.name,
            right.categoryName,
            right.description,
            ...(right.tags ?? []),
          ]) -
          scoreSearchText(search, [
            left.name,
            left.categoryName,
            left.description,
            ...(left.tags ?? []),
          ]),
      );
    }
    const formatted = fallbackProducts.map((product) => ({
      ...product,
      categoryName: formatCategoryDisplayName(product.categoryName),
    }));
    return limit === undefined ? formatted : formatted.slice(0, limit);
  }
}

export async function getStoreCategoryBySlug(
  slug: string,
): Promise<StoreCategory | undefined> {
  if (!hasDatabaseEnvironment()) {
    const category = getSampleCategoryBySlug(slug);
    return category
      ? { ...category, name: formatCategoryDisplayName(category.name) }
      : undefined;
  }

  try {
    const category = await prisma.category.findFirst({
    where: {
      slug,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      imageUrl: true,
      showOnHome: true,
      _count: { select: { productCategories: { where: { product: { isActive: true } } } } },
    },
  });

    return category
      ? {
        id: category.id,
        name: formatCategoryDisplayName(category.name),
        slug: category.slug,
        description: category.description,
        image: category.imageUrl ?? categoryPlaceholder(category.slug),
        productCount: category._count.productCategories,
        showOnHome: category.showOnHome,
      }
      : undefined;
  } catch {
    const fallback = getSampleCategoryBySlug(slug);
    return fallback
      ? { ...fallback, name: formatCategoryDisplayName(fallback.name) }
      : undefined;
  }
}

export async function getStoreProductBySlug(
  slug: string,
): Promise<StoreProduct | undefined> {
  if (!hasDatabaseEnvironment()) {
    const product = getSampleProductBySlug(slug);
    return product
      ? { ...product, categoryName: formatCategoryDisplayName(product.categoryName) }
      : undefined;
  }

  try {
    const settings = await getStoreSettings();
    const product = await prisma.product.findFirst({
      where: {
        slug,
        isActive: true,
        productCategories: { some: { category: { isActive: true } } },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        shortDescription: true,
        description: true,
        weight: true,
        dimensions: true,
        countryOfOrigin: true,
        metaTitle: true,
        metaDescription: true,
        tags: true,
        pricePaise: true,
        compareAtPricePaise: true,
        stock: true,
        featured: true,
        category: { select: { name: true, slug: true } },
        images: {
          orderBy: { position: "asc" },
          select: { url: true, altText: true },
        },
      },
    });

    return product ? toStoreProduct(product, settings.lowStockThreshold) : undefined;
  } catch (error) {
    console.error("Product slug lookup error; retrying with core fields.", error);
    try {
      const product = await prisma.product.findFirst({
        where: {
          slug,
          isActive: true,
          productCategories: { some: { category: { isActive: true } } },
        },
        select: {
          id: true,
          name: true,
          slug: true,
          sku: true,
          description: true,
          tags: true,
          pricePaise: true,
          compareAtPricePaise: true,
          stock: true,
          featured: true,
          category: { select: { name: true, slug: true } },
          images: {
            orderBy: { position: "asc" },
            select: { url: true, altText: true },
          },
        },
      });
      if (product) return toStoreProduct(product);
      return undefined;
    } catch (fallbackError) {
      console.error("Core product slug lookup failed.", fallbackError);
      const fallback = getSampleProductBySlug(slug);
      return fallback
        ? { ...fallback, categoryName: formatCategoryDisplayName(fallback.categoryName) }
        : undefined;
    }
  }
}

export async function getStoreProductBySku(
  sku: string,
): Promise<StoreProduct | undefined> {
  if (!hasDatabaseEnvironment()) {
    const product = getSampleProductBySku(sku);
    return product
      ? { ...product, categoryName: formatCategoryDisplayName(product.categoryName) }
      : undefined;
  }

  try {
    const settings = await getStoreSettings();
    const product = await prisma.product.findFirst({
      where: {
        sku,
        isActive: true,
        productCategories: { some: { category: { isActive: true } } },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        shortDescription: true,
        description: true,
        weight: true,
        dimensions: true,
        countryOfOrigin: true,
        metaTitle: true,
        metaDescription: true,
        tags: true,
        pricePaise: true,
        compareAtPricePaise: true,
        stock: true,
        featured: true,
        category: { select: { name: true, slug: true } },
        images: {
          orderBy: { position: "asc" },
          select: { url: true, altText: true },
        },
      },
    });

    return product ? toStoreProduct(product, settings.lowStockThreshold) : undefined;
  } catch (error) {
    console.error("Product SKU lookup error; retrying with core fields.", error);
    try {
      const product = await prisma.product.findFirst({
        where: {
          sku,
          isActive: true,
          productCategories: { some: { category: { isActive: true } } },
        },
        select: {
          id: true,
          name: true,
          slug: true,
          sku: true,
          description: true,
          tags: true,
          pricePaise: true,
          compareAtPricePaise: true,
          stock: true,
          featured: true,
          category: { select: { name: true, slug: true } },
          images: {
            orderBy: { position: "asc" },
            select: { url: true, altText: true },
          },
        },
      });
      if (product) return toStoreProduct(product);
      return undefined;
    } catch (fallbackError) {
      console.error("Core product SKU lookup failed.", fallbackError);
      const fallback = getSampleProductBySku(sku);
      return fallback
        ? { ...fallback, categoryName: formatCategoryDisplayName(fallback.categoryName) }
        : undefined;
    }
  }
}

export async function storeProductSlugExists(slug: string): Promise<boolean> {
  if (!hasDatabaseEnvironment()) return getSampleProductBySlug(slug) !== undefined;

  try {
    const product = await prisma.product.findFirst({
      where: {
        slug,
        isActive: true,
        productCategories: { some: { category: { isActive: true } } },
      },
      select: { id: true },
    });
    return product !== null;
  } catch (error) {
    console.error("Product slug existence check failed; using sample catalogue.", error);
    return getSampleProductBySlug(slug) !== undefined;
  }
}

export async function storeProductSkuExists(sku: string): Promise<boolean> {
  if (!hasDatabaseEnvironment()) return getSampleProductBySku(sku) !== undefined;

  try {
    const product = await prisma.product.findFirst({
      where: {
        sku,
        isActive: true,
        productCategories: { some: { category: { isActive: true } } },
      },
      select: { id: true },
    });
    return product !== null;
  } catch (error) {
    console.error("Product SKU existence check failed; using sample catalogue.", error);
    return getSampleProductBySku(sku) !== undefined;
  }
}

export async function storeCategorySlugExists(slug: string): Promise<boolean> {
  if (!hasDatabaseEnvironment()) {
    return getSampleCategoryBySlug(slug) !== undefined;
  }

  try {
    const category = await prisma.category.findFirst({
      where: { slug, isActive: true },
      select: { id: true },
    });
    return category !== null;
  } catch (error) {
    console.error("Category slug existence check failed; using sample catalogue.", error);
    return getSampleCategoryBySlug(slug) !== undefined;
  }
}
