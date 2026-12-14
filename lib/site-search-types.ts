import type { StoreCategory, StoreProduct } from "@/lib/store-data";

export type SearchSuggestion =
  | {
      type: "product";
      href: string;
      title: string;
      description: string;
      product: StoreProduct;
    }
  | {
      type: "category";
      href: string;
      title: string;
      description: string;
      category: StoreCategory;
    }
  | {
      type: "page";
      href: string;
      title: string;
      description: string;
      kind: "Page" | "Policy";
    };

export type SiteSearchResults = {
  products: StoreProduct[];
  categories: StoreCategory[];
  pages: Extract<SearchSuggestion, { type: "page" }>[];
};
