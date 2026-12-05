import { ProductCard } from "@/components/store/product-card";
import { ScrollReveal } from "@/components/store/scroll-reveal";
import { StatusPanel } from "@/components/store/status-panel";
import type { StoreProduct } from "@/lib/store-data";

type ProductGridEmptyState = {
  kicker?: string;
  title: string;
  description: string;
  action?: { href: string; label: string };
};

export function ProductGrid({
  items,
  emptyState = {
    kicker: "Catalogue",
    title: "No products available yet",
    description: "Published products will appear here when the catalogue is ready.",
    action: { href: "/", label: "Back to the storefront" },
  },
}: {
  items: StoreProduct[];
  emptyState?: ProductGridEmptyState;
}) {
  if (items.length === 0) {
    return <StatusPanel {...emptyState} />;
  }

  return (
    <div className="product-grid grid grid-cols-1 gap-x-4 gap-y-10 min-[640px]:grid-cols-2 min-[640px]:gap-x-5 min-[900px]:grid-cols-3 min-[900px]:gap-y-12 min-[1200px]:grid-cols-4 min-[1200px]:gap-x-6 min-[1400px]:grid-cols-5">
      {items.map((product, index) => (
        <ScrollReveal delay={(index % 8) * 35} key={product.id}>
          <ProductCard product={product} />
        </ScrollReveal>
      ))}
    </div>
  );
}
