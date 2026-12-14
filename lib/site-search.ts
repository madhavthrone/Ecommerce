import { listStoreCategories, listStoreProducts } from "@/lib/catalog";
import { parseSearchIntent, scoreSearchText } from "@/lib/search-intent";
import type {
  SearchSuggestion,
  SiteSearchResults,
} from "@/lib/site-search-types";
import type { StoreProduct } from "@/lib/store-data";

const SITE_PAGES: Extract<SearchSuggestion, { type: "page" }>[] = [
  {
    type: "page",
    kind: "Page",
    title: "Home",
    href: "/",
    description: "Return to the Tulsimalas home page.",
  },
  {
    type: "page",
    kind: "Page",
    title: "All categories",
    href: "/categories",
    description: "Browse all collections in the catalogue.",
  },
  {
    type: "page",
    kind: "Page",
    title: "About",
    href: "/about",
    description: "Learn about the Tulsimalas catalogue.",
  },
  {
    type: "page",
    kind: "Page",
    title: "Contact",
    href: "/contact",
    description: "Contact us about catalogue or order questions.",
  },
  {
    type: "page",
    kind: "Policy",
    title: "Shipping & delivery",
    href: "/shipping-policy",
    description: "Shipping coverage, charges, and delivery estimates.",
  },
  {
    type: "page",
    kind: "Policy",
    title: "Returns & refunds",
    href: "/returns-refunds",
    description: "Return, replacement, and refund terms.",
  },
  {
    type: "page",
    kind: "Policy",
    title: "Privacy policy",
    href: "/privacy-policy",
    description: "How customer information is handled.",
  },
  {
    type: "page",
    kind: "Policy",
    title: "Terms & conditions",
    href: "/terms-and-conditions",
    description: "Terms for using the online store.",
  },
  {
    type: "page",
    kind: "Page",
    title: "Order history",
    href: "/orders",
    description: "View your orders and their status.",
  },
  {
    type: "page",
    kind: "Page",
    title: "Shopping bag",
    href: "/cart",
    description: "Review items in your shopping bag.",
  },
  {
    type: "page",
    kind: "Page",
    title: "Wishlist",
    href: "/wishlist",
    description: "Open your saved items.",
  },
];

const PAGE_KEYWORDS: Record<string, string> = {
  "/": "storefront shop home start",
  "/categories": "category collection browse catalogue shop malas",
  "/about": "about company brand story who we are",
  "/contact": "contact help support whatsapp question reach us",
  "/shipping-policy": "shipping delivery dispatch tracking charges coverage estimate policy",
  "/returns-refunds": "return refund replacement exchange damaged defective policy",
  "/privacy-policy": "privacy personal data information account policy",
  "/terms-and-conditions": "terms conditions policy use order purchase",
  "/orders": "order status history track purchase",
  "/cart": "cart bag basket checkout purchase",
  "/wishlist": "wishlist saved favorites favourite",
};

function scoreProduct(query: string, product: StoreProduct) {
  return scoreSearchText(query, [
    product.name,
    product.categoryName,
    product.description,
    ...(product.tags ?? []),
  ]);
}

export async function searchSite(
  query: string,
  options: {
    productLimit?: number;
    imageLimit?: number;
    categoryLimit?: number;
    pageLimit?: number;
  } = {},
): Promise<SiteSearchResults> {
  const { productLimit, imageLimit, categoryLimit, pageLimit } = options;
  const intent = parseSearchIntent(query);
  const [allProducts, allCategories] = await Promise.all([
    listStoreProducts({ search: query, imageLimit }),
    listStoreCategories(),
  ]);

  const products =
    intent.tokens.length > 0 ||
    intent.minPricePaise !== undefined ||
    intent.maxPricePaise !== undefined
      ? allProducts.sort(
          (left, right) => scoreProduct(query, right) - scoreProduct(query, left),
        )
      : [];

  const categories = allCategories
    .map((category) => ({
      category,
      score: scoreSearchText(query, [category.name, category.description]),
    }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.category);

  const pages = SITE_PAGES.map((page) => ({
    page,
    score: scoreSearchText(query, [
      page.title,
      page.description,
      PAGE_KEYWORDS[page.href] ?? "",
    ]),
  }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.page);

  return {
    products: productLimit === undefined ? products : products.slice(0, productLimit),
    categories:
      categoryLimit === undefined ? categories : categories.slice(0, categoryLimit),
    pages: pageLimit === undefined ? pages : pages.slice(0, pageLimit),
  };
}
