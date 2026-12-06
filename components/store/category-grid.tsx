import Link from "next/link";
import type { StoreCategory } from "@/lib/store-data";
import { StoreIcon } from "@/components/store/icons";
import { StatusPanel } from "@/components/store/status-panel";
import { StoreImage } from "@/components/store/store-image";

export function CategoryGrid({ categories }: { categories: StoreCategory[] }) {
  if (categories.length === 0) {
    return (
      <StatusPanel
        description="New collections will appear here once they are added to the catalogue."
        kicker="Collections"
        title="The collections are taking shape"
      />
    );
  }

  return (
    <nav aria-label="Collections" className="category-strip">
      {categories.map((category, index) => (
        <Link
          href={`/category/${category.slug}`}
          className="category-strip__card"
          data-stagger-index={Math.min(index, 8)}
          key={category.slug}
        >
          <span className="category-strip__image">
            <StoreImage
              alt=""
              aria-hidden="true"
              fill
              sizes="76px"
              src={category.image}
            />
          </span>
          <span className="category-strip__details">
            <span className="category-strip__number">0{index + 1} / COLLECTION</span>
            <span className="category-strip__name">{category.name}</span>
            {category.productCount !== undefined ? (
              <span className="category-strip__count">{category.productCount} pieces</span>
            ) : null}
          </span>
          <span aria-hidden="true" className="category-strip__arrow">
            <StoreIcon name="arrow" size={16} />
          </span>
        </Link>
      ))}
    </nav>
  );
}
