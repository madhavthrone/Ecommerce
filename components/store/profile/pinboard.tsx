"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { Draggable } from "gsap/Draggable";
import { Flip } from "gsap/Flip";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { useCart } from "@/components/store/cart-provider";
import { prefersReducedMotion } from "@/components/store/motion-config";
import { StoreImage } from "@/components/store/store-image";
import { useWishlist } from "@/components/store/wishlist-provider";
import {
  LOW_STOCK_THRESHOLD,
  formatPrice,
  getProductHref,
  type StoreProduct,
} from "@/lib/store-data";

function tiltFor(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return (hash % 9) - 4;
}

export function Pinboard({ products }: { products: StoreProduct[] }) {
  const boardRef = useRef<HTMLDivElement>(null);
  const flipState = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const { addItem } = useCart();
  const { toggleProduct } = useWishlist();

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;

    gsap.registerPlugin(Flip, Draggable, InertiaPlugin);
    const cards = gsap.utils.toArray<HTMLElement>(".pin-card", board);
    const motion =
      !prefersReducedMotion() &&
      window.matchMedia("(min-width: 900px)").matches;
    const draggables: Draggable[] = [];

    cards.forEach((card) => {
      gsap.set(card, {
        rotation: motion ? Number(card.dataset.tilt ?? 0) : 0,
        x: 0,
        y: 0,
      });
    });

    const enableDrag = () => {
      if (!motion) return;
      draggables.push(
        ...Draggable.create(cards, {
          type: "x,y",
          bounds: board,
          inertia: true,
          zIndexBoost: true,
          edgeResistance: 0.65,
        }),
      );
    };

    const state = flipState.current;
    flipState.current = null;
    if (state) {
      Flip.from(state, {
        duration: motion ? 0.5 : 0.01,
        ease: "power2.out",
        prune: true,
        onComplete: enableDrag,
      });
    } else {
      enableDrag();
    }

    return () => {
      draggables.forEach((item) => item.kill());
    };
  }, [products]);

  async function removeCard(product: StoreProduct, card: HTMLElement) {
    const board = boardRef.current;
    if (!board) return;
    const others = [...board.querySelectorAll<HTMLElement>(".pin-card")].filter(
      (item) => item !== card,
    );
    flipState.current = Flip.getState(others);
    if (!prefersReducedMotion()) {
      await gsap.to(card, {
        y: -46,
        rotation: "+=16",
        autoAlpha: 0,
        duration: 0.42,
        ease: "power2.in",
      });
    }
    await toggleProduct(product);
  }

  return (
    <div className="pinboard" ref={boardRef}>
      <ul className="pinboard__board">
        {products.map((product) => {
          const outOfStock = product.stock < 1;
          return (
            <li
              className={`pin-card${outOfStock ? " is-muted" : ""}`}
              data-tilt={tiltFor(product.id)}
              key={product.id}
            >
              <div className="pin-card__sheet">
                <Link className="pin-card__photo" href={getProductHref(product)}>
                  <StoreImage
                    alt={product.imageAlt}
                    className="pin-card__image"
                    height={320}
                    src={product.image}
                    width={320}
                  />
                </Link>
                <div className="pin-card__caption">
                  <p className="pin-card__name">{product.name}</p>
                  <p className="pin-card__price">{formatPrice(product.pricePaise)}</p>
                  {outOfStock ? (
                    <p className="pin-card__stock">Out of stock</p>
                  ) : product.stock <= (product.lowStockThreshold ?? LOW_STOCK_THRESHOLD) ? (
                    <p className="pin-card__stock">
                      Only {product.stock} left in stock
                    </p>
                  ) : null}
                </div>
                <div className="pin-card__actions">
                  <button
                    className="pin-card__action"
                    disabled={outOfStock}
                    onClick={(event) => {
                      addItem(product, 1, { sourceElement: event.currentTarget });
                    }}
                    type="button"
                  >
                    {outOfStock ? "Out of stock" : "Add to bag"}
                  </button>
                  <button
                    className="pin-card__action pin-card__action--quiet"
                    onClick={(event) => {
                      const card = event.currentTarget.closest(".pin-card");
                      if (card instanceof HTMLElement) void removeCard(product, card);
                    }}
                    type="button"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
