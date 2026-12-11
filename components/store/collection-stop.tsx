"use client";

import Link from "next/link";
import type { StoreCategory } from "@/lib/store-data";

export function CollectionStop({
  active,
  category,
  index,
  total,
  stopRef,
}: {
  active: boolean;
  category: StoreCategory;
  index: number;
  total: number;
  stopRef: (element: HTMLDivElement | null) => void;
}) {
  return (
    <div
      aria-hidden={!active}
      className={`collection-stop${active ? " is-active" : ""}`}
      data-stop-index={index}
      ref={stopRef}
    >
      <span className="collection-stop__number">
        {String(index + 1).padStart(2, "0")}
      </span>
      <div className="collection-stop__content">
        <p className="section-kicker">Collection {String(index + 1).padStart(2, "0")}</p>
        <div className="collection-stop__title-mask">
          <h2 className="collection-stop__title">{category.name}</h2>
        </div>
        <Link className="home-category__view-all" href={`/category/${category.slug}`}>
          View all <span aria-hidden="true">↗</span>
        </Link>
        <span className="collection-stop__counter">
          {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
}
