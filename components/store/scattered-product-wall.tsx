"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { BeadRing3D } from "@/components/store/bead-ring-3d";
import { StoreImage } from "@/components/store/store-image";
import { useCart } from "@/components/store/cart-provider";
import type { StoreCategory, StoreProduct } from "@/lib/store-data";
import {
  formatCategoryDisplayName,
  formatHomepageCategoryName,
} from "@/lib/store-data";
import {
  formatPrice,
  getProductHref,
  LOW_STOCK_THRESHOLD,
} from "@/lib/store-data";

const wallClasses = {
  scrollSection: "morrowWallScrollSection",
  scene: "morrowWallScene",
  dragSurface: "morrowWallDragSurface",
  world: "morrowWallWorld",
  card: "morrowWallCard",
  cardImage: "morrowWallCardImage",
  cardCaption: "morrowWallCardCaption",
  cardName: "morrowWallCardName",
  cardCategory: "morrowWallCardCategory",
  actions: "morrowWallActions",
  productLink: "morrowWallProductLink",
  addButton: "morrowWallAddButton",
  stock: "morrowWallStock",
  vignette: "morrowWallVignette",
  headline: "morrowWallHeadline",
  kicker: "morrowWallKicker",
  skipLink: "morrowWallSkipLink",
  scrollIntro: "morrowWallScrollIntro",
  exploreLink: "morrowWallExploreLink",
  ringArt: "morrowWallRingArt",
  noScript: "morrowWallNoScript",
} as const;

const WALL_POSITIONS = [
  [18, 36],
  [34, 32],
  [50, 36],
  [66, 32],
  [82, 36],
  [18, 63],
  [34, 60],
  [50, 63],
  [66, 60],
  [82, 63],
] as const;

const WALL_SIZES = ["small", "medium", "large"] as const;
const INTRO_INTERACTION_PROGRESS = 0.3;

type WallItem = {
  product: StoreProduct;
  x: number;
  y: number;
  rotation: number;
  depth: number;
  size: (typeof WALL_SIZES)[number];
  delay: number;
};

function stableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mixByCategory(products: StoreProduct[]) {
  const grouped = new Map<string, StoreProduct[]>();
  for (const product of products) {
    const group = grouped.get(product.categorySlug) ?? [];
    group.push(product);
    grouped.set(product.categorySlug, group);
  }

  const groups = [...grouped.values()].map((group) =>
    [...group].sort((a, b) => stableHash(a.slug) - stableHash(b.slug)),
  );
  const mixed: StoreProduct[] = [];
  for (
    let round = 0;
    round < Math.max(0, ...groups.map((group) => group.length));
    round += 1
  ) {
    for (const group of groups) {
      if (group[round]) mixed.push(group[round]);
    }
  }
  return mixed.slice(0, 10);
}

function createWallItems(products: StoreProduct[]): WallItem[] {
  const items = mixByCategory(products).map((product, index) => {
    const hash = stableHash(product.slug);
    const [slotX, slotY] = WALL_POSITIONS[index % WALL_POSITIONS.length];
    const jitterX = (((hash >>> 2) % 701) / 700) * 5 - 2.5;
    const jitterY = (((hash >>> 11) % 701) / 700) * 5 - 2.5;
    return {
      product,
      x: slotX + jitterX,
      y: slotY + jitterY,
      rotation: (hash % 1801) / 100 - 9,
      depth: 0.6 + ((hash >>> 5) % 81) / 100,
      size: WALL_SIZES[(hash >>> 13) % WALL_SIZES.length],
      delay: ((hash >>> 9) % 18) * 0.045,
    };
  });

  for (let pass = 0; pass < 12; pass += 1) {
    for (let leftIndex = 0; leftIndex < items.length; leftIndex += 1) {
      for (
        let rightIndex = leftIndex + 1;
        rightIndex < items.length;
        rightIndex += 1
      ) {
        const left = items[leftIndex];
        const right = items[rightIndex];
        const dx = right.x - left.x;
        const dy = right.y - left.y;
        const distanceX = Math.abs(dx);
        const distanceY = Math.abs(dy);
        if (distanceX < 10.5 && distanceY < 16) {
          const pushX = ((11 - distanceX) / 2) * (dx >= 0 ? 1 : -1);
          const pushY = ((17 - distanceY) / 2) * (dy >= 0 ? 1 : -1);
          left.x -= pushX;
          right.x += pushX;
          left.y -= pushY;
          right.y += pushY;
        }
      }
    }

    for (const item of items) {
      item.x = Math.max(12, Math.min(88, item.x));
      item.y = Math.max(28, Math.min(70, item.y));
    }
  }

  return items;
}

function WallCard({
  item,
  index,
  active,
  added,
  onExpand,
  onEnter,
  onLeave,
  onAdd,
  cardRef,
}: {
  item: WallItem;
  index: number;
  active: boolean;
  added: boolean;
  onExpand: (product: StoreProduct) => void;
  onEnter: (product: StoreProduct) => void;
  onLeave: () => void;
  onAdd: (product: StoreProduct, button: HTMLButtonElement) => void;
  cardRef: (element: HTMLElement | null) => void;
}) {
  const product = item.product;
  return (
    <article
      aria-label={`${product.name}, ${product.categoryName}, ${formatPrice(product.pricePaise)}`}
      className={wallClasses.card}
      data-depth={item.depth.toFixed(2)}
      data-expanded={active}
      data-product-id={product.id}
      data-size={item.size}
      onBlurCapture={(event: ReactFocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          onLeave();
        }
      }}
      onFocusCapture={(event) => {
        if (
          event.target instanceof HTMLElement &&
          event.target.matches(":focus-visible")
        ) {
          onExpand(product);
        }
      }}
      onMouseEnter={() => onEnter(product)}
      onMouseLeave={onLeave}
      ref={cardRef}
      role="group"
      style={
        {
          "--card-x": `${item.x}%`,
          "--card-y": `${item.y}%`,
          "--card-rotation": `${item.rotation.toFixed(2)}deg`,
          "--card-depth": item.depth.toFixed(2),
          "--card-delay": `${item.delay.toFixed(3)}s`,
          zIndex: active ? 50 : Math.round(item.depth * 10),
        } as CSSProperties
      }
    >
      <Link
        aria-label={`View ${product.name} product`}
        className={wallClasses.cardImage}
        href={getProductHref(product)}
        onClick={(event) => {
          if (!active && window.matchMedia("(pointer: coarse)").matches) {
            event.preventDefault();
            onExpand(product);
          }
        }}
      >
        <StoreImage
          alt=""
          fill
          loading={index < 3 ? "eager" : "lazy"}
          sizes="(max-width: 767px) 62vw, (max-width: 1199px) 24vw, 340px"
          src={product.image}
        />
      </Link>
      <span className={wallClasses.cardCaption}>
        <span className={wallClasses.cardName}>{product.name}</span>
        <span className={wallClasses.cardCategory}>{product.categoryName}</span>
      </span>
      {product.stock > 0 && product.stock <= (product.lowStockThreshold ?? LOW_STOCK_THRESHOLD) ? (
        <span className={wallClasses.stock}>
          Limited availability
        </span>
      ) : null}
      <div
        aria-hidden={!active}
        className={wallClasses.actions}
        inert={!active}
      >
        <Link
          className={wallClasses.productLink}
          href={getProductHref(product)}
        >
          View product
        </Link>
        <button
          className={wallClasses.addButton}
          disabled={product.stock < 1}
          onClick={(event: ReactMouseEvent<HTMLButtonElement>) =>
            onAdd(product, event.currentTarget)
          }
          type="button"
        >
          {product.stock < 1
            ? "Unavailable"
            : added
              ? "Added to bag"
              : "Add to bag"}
        </button>
      </div>
    </article>
  );
}

export function ScatteredProductWall({
  products,
}: {
  products: StoreProduct[];
}) {
  const items = useMemo(() => createWallItems(products), [products]);
  const sectionRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const rafRef = useRef<number | null>(null);
  const requestFrameRef = useRef<() => void>(() => {});
  const hoverTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const idleTimeRef = useRef(0);
  const selectedRef = useRef<StoreProduct | null>(null);
  const reducedMotionRef = useRef(false);
  const scrollProgressRef = useRef(0);
  const isInViewRef = useRef(false);
  const pointerInsideRef = useRef(false);
  const pointer = useRef({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    clientX: -100,
    clientY: -100,
    overCard: false,
  });
  const drag = useRef({
    active: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(
    null,
  );
  const [addedProductId, setAddedProductId] = useState("");
  const { addItem } = useCart();

  const closeExpanded = useCallback(() => {
    selectedRef.current = null;
    setSelectedProduct(null);
  }, []);

  const openExpanded = useCallback((product: StoreProduct) => {
    if (
      !reducedMotionRef.current &&
      scrollProgressRef.current >= INTRO_INTERACTION_PROGRESS
    ) {
      return;
    }
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    selectedRef.current = product;
    setSelectedProduct(product);
  }, []);

  const scheduleHover = useCallback(
    (product: StoreProduct) => {
      if (
        !window.matchMedia("(hover: hover) and (pointer: fine)").matches ||
        (!reducedMotionRef.current &&
          scrollProgressRef.current >= INTRO_INTERACTION_PROGRESS)
      ) {
        return;
      }
      if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      hoverTimer.current = window.setTimeout(() => {
        openExpanded(product);
      }, 80);
    },
    [openExpanded],
  );

  const cancelHover = useCallback(() => {
    if (hoverTimer.current !== null) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    if (hoverTimer.current !== null) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      const activeCard = cardRefs.current.find(
        (card) => card?.dataset.productId === selectedRef.current?.id,
      );
      if (
        selectedRef.current &&
        !activeCard?.contains(document.activeElement)
      ) {
        closeExpanded();
      }
    }, 220);
  }, [closeExpanded]);

  const requestFrame = useCallback(() => {
    if (rafRef.current !== null || !isInViewRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const section = sectionRef.current;
      const scene = sceneRef.current;
      const world = worldRef.current;
      if (!section || !scene || !world) return;
      scene.dataset.interacting = String(
        pointer.current.overCard ||
          drag.current.active ||
          Math.abs(pointer.current.x) > 0.02 ||
          Math.abs(pointer.current.y) > 0.02,
      );

      const scrollRange = Math.max(
        1,
        section.offsetHeight - window.innerHeight,
      );
      const progress = reducedMotionRef.current
        ? 0
        : Math.max(
            0,
            Math.min(1, -section.getBoundingClientRect().top / scrollRange),
          );
      scrollProgressRef.current = progress;
      const cardsActive =
        reducedMotionRef.current || progress < INTRO_INTERACTION_PROGRESS;
      scene.dataset.cardsActive = String(cardsActive);
      world.inert = !cardsActive;
      world.setAttribute("aria-hidden", String(!cardsActive));
      if (!cardsActive) {
        cancelHover();
        if (selectedRef.current) closeExpanded();
      }

      if (reducedMotionRef.current || progress > 0.02) {
        pointer.current.targetX = 0;
        pointer.current.targetY = 0;
      }
      const activePointer =
        reducedMotionRef.current || progress > 0.02
          ? { x: 0, y: 0 }
          : pointer.current;
      const pointerTargetX =
        activePointer === pointer.current ? pointer.current.targetX : 0;
      const pointerTargetY =
        activePointer === pointer.current ? pointer.current.targetY : 0;
      pointer.current.x += (pointerTargetX - pointer.current.x) * 0.12;
      pointer.current.y += (pointerTargetY - pointer.current.y) * 0.12;

      const maxPan = Math.min(window.innerWidth * 0.035, 48);
      world.style.setProperty(
        "--world-pan-x",
        `${-pointer.current.x * maxPan + drag.current.originX}px`,
      );
      world.style.setProperty(
        "--world-pan-y",
        `${-pointer.current.y * maxPan + drag.current.originY}px`,
      );
      world.style.setProperty(
        "--world-scale",
        (1 - progress * 0.18).toFixed(3),
      );
      world.style.setProperty(
        "--world-opacity",
        (1 - progress * 0.84).toFixed(3),
      );
      world.style.setProperty(
        "--world-blur",
        `${(progress * 2.5).toFixed(2)}px`,
      );
      const headlineProgress = Math.min(1, progress / 0.6);
      const introProgress = Math.min(1, Math.max(0, (progress - 0.18) / 0.48));
      scene.style.setProperty(
        "--headline-opacity",
        (1 - headlineProgress).toFixed(3),
      );
      scene.style.setProperty("--headline-rise", `${-headlineProgress * 86}px`);
      scene.style.setProperty(
        "--headline-scale",
        (1 - headlineProgress * 0.12).toFixed(3),
      );
      scene.style.setProperty("--intro-opacity", introProgress.toFixed(3));
      scene.style.setProperty("--intro-rise", `${(1 - introProgress) * 72}px`);
      scene.style.setProperty(
        "--intro-scale",
        (0.98 + introProgress * 0.02).toFixed(3),
      );

      idleTimeRef.current += reducedMotionRef.current ? 0 : 1 / 60;
      for (let index = 0; index < cardRefs.current.length; index += 1) {
        const card = cardRefs.current[index];
        const item = items[index];
        if (!card || !item) continue;
        const depth = item.depth;
        const drift = progress * depth * 26;
        const idleX = reducedMotionRef.current
          ? 0
          : Math.sin(idleTimeRef.current * 0.38 + index * 1.27) *
            (2.5 + depth * 2);
        const idleY = reducedMotionRef.current
          ? 0
          : Math.cos(idleTimeRef.current * 0.31 + index * 0.93) *
            (2 + depth * 1.6);
        card.style.setProperty(
          "--card-pan-x",
          `${pointer.current.x * depth * 12 + (index % 2 ? drift : -drift) + idleX}px`,
        );
        card.style.setProperty(
          "--card-pan-y",
          `${pointer.current.y * depth * 10 - drift * 0.35 + idleY}px`,
        );
        card.style.setProperty(
          "--card-tilt",
          `${(pointer.current.x * depth * 0.8).toFixed(2)}deg`,
        );
      }

      const pointerSettled =
        Math.abs(pointerTargetX - pointer.current.x) < 0.25 &&
        Math.abs(pointerTargetY - pointer.current.y) < 0.25;
      if (
        !pointerSettled ||
        drag.current.active ||
        (!reducedMotionRef.current && progress < 0.02 && isInViewRef.current)
      ) {
        requestFrameRef.current();
      }
    });
  }, [cancelHover, closeExpanded, items]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    requestFrameRef.current = requestFrame;

    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    reducedMotionRef.current = motionPreference.matches;
    const updateMotion = (event: MediaQueryListEvent) => {
      reducedMotionRef.current = event.matches;
      requestFrame();
    };
    motionPreference.addEventListener("change", updateMotion);

    const observer = new IntersectionObserver(
      ([entry]) => {
        isInViewRef.current = entry.isIntersecting;
        sceneRef.current?.setAttribute(
          "data-in-view",
          String(entry.isIntersecting),
        );
        if (entry.isIntersecting) requestFrame();
        else if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      },
      { rootMargin: "100px" },
    );
    observer.observe(section);

    const handleScroll = () => requestFrame();
    const handleWindowPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const scene = sceneRef.current;
      if (!scene) return;
      const bounds = scene.getBoundingClientRect();
      const inside =
        event.clientX >= bounds.left &&
        event.clientX <= bounds.right &&
        event.clientY >= bounds.top &&
        event.clientY <= bounds.bottom;
      if (!inside) {
        if (pointerInsideRef.current) scheduleClose();
        pointerInsideRef.current = false;
        pointer.current.targetX = 0;
        pointer.current.targetY = 0;
        pointer.current.overCard = false;
        requestFrame();
        return;
      }

      pointerInsideRef.current = true;
      const canOpenCards =
        reducedMotionRef.current ||
        scrollProgressRef.current < INTRO_INTERACTION_PROGRESS;
      const target = document.elementFromPoint(event.clientX, event.clientY);
      pointer.current.overCard =
        canOpenCards && Boolean(target?.closest(`.${wallClasses.card}`));
      pointer.current.clientX = event.clientX;
      pointer.current.clientY = event.clientY;
      if (!reducedMotionRef.current && scrollProgressRef.current < 0.02) {
        pointer.current.targetX =
          ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
        pointer.current.targetY =
          ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
      }
      requestFrame();
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("pointermove", handleWindowPointerMove, {
      passive: true,
    });

    return () => {
      observer.disconnect();
      motionPreference.removeEventListener("change", updateMotion);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("pointermove", handleWindowPointerMove);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    };
  }, [requestFrame, scheduleClose]);

  useEffect(() => {
    requestFrame();
    if (!selectedProduct) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeExpanded();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [closeExpanded, requestFrame, selectedProduct]);

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current.active) {
      const deltaX = event.clientX - drag.current.startX;
      const deltaY = event.clientY - drag.current.startY;
      const mobile = window.matchMedia("(max-width: 767px)").matches;
      const maxDragX = window.innerWidth * (mobile ? 0.12 : 0.1);
      const maxDragY = window.innerHeight * (mobile ? 0.05 : 0.1);
      const horizontalGesture = Math.abs(deltaX) > Math.abs(deltaY) + 4;
      if (mobile && !horizontalGesture) return;
      drag.current.moved ||= Math.abs(deltaX) + Math.abs(deltaY) > 8;
      drag.current.originX = Math.max(
        -maxDragX,
        Math.min(maxDragX, drag.current.originX + deltaX),
      );
      if (!mobile) {
        drag.current.originY = Math.max(
          -maxDragY,
          Math.min(maxDragY, drag.current.originY + deltaY),
        );
      }
      drag.current.startX = event.clientX;
      drag.current.startY = event.clientY;
      requestFrame();
    }
  }

  function scrollToSection(
    event: ReactMouseEvent<HTMLAnchorElement>,
    targetId: string,
  ) {
    const target =
      document.getElementById(targetId) ??
      document.getElementById("home-collections");
    if (!target) return;
    event.preventDefault();
    const top = Math.max(
      0,
      target.getBoundingClientRect().top + window.scrollY - 84,
    );
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.scrollTo({ top, behavior: "auto" });
      return;
    }
    window.dispatchEvent(
      new CustomEvent("morrow:scroll-to", { detail: { top, duration: 1.0 } }),
    );
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (
      !reducedMotionRef.current &&
      scrollProgressRef.current >= INTRO_INTERACTION_PROGRESS
    ) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(`.${wallClasses.card}, a, button`)) return;
    drag.current.active = true;
    drag.current.moved = false;
    drag.current.startX = event.clientX;
    drag.current.startY = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!drag.current.active) return;
    drag.current.active = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleAddToBag(
    product: StoreProduct,
    sourceElement: HTMLButtonElement,
  ) {
    const added = addItem(product, 1, {
      openDrawer: false,
      sourceElement,
    });
    if (added) {
      setAddedProductId(product.id);
      window.setTimeout(() => setAddedProductId(""), 1100);
    }
  }

  return (
    <>
      <section
        aria-label="Discover products"
        className={wallClasses.scrollSection}
        ref={sectionRef}
      >
        <div
          className={wallClasses.scene}
          data-cards-active="true"
          data-expanded={Boolean(selectedProduct)}
          data-in-view="false"
          onPointerCancel={handlePointerUp}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          ref={sceneRef}
        >
          <div aria-hidden="true" className={wallClasses.dragSurface} />
          <div aria-hidden="false" className={wallClasses.world} ref={worldRef}>
            {items.map((item, index) => (
              <WallCard
                cardRef={(element) => {
                  cardRefs.current[index] = element;
                }}
                active={selectedProduct?.id === item.product.id}
                added={addedProductId === item.product.id}
                index={index}
                item={item}
                key={item.product.id}
                onAdd={handleAddToBag}
                onEnter={scheduleHover}
                onExpand={openExpanded}
                onLeave={scheduleClose}
              />
            ))}
          </div>
          <div aria-hidden="true" className={wallClasses.vignette} />
          <div className={wallClasses.headline}>
            <p className={wallClasses.kicker}>
              Objects for a little space in your day
            </p>
            <h1>Find a rhythm that feels like yours.</h1>
            <a
              className={wallClasses.skipLink}
              href="#home-categories"
              onClick={(event) => scrollToSection(event, "home-categories")}
            >
              Skip to collections <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className={wallClasses.scrollIntro}>
            <div>
              <p className={wallClasses.kicker}>A little space in a full day</p>
              <h2>Find what feels like yours.</h2>
              <p>
                Explore a considered collection of malas and everyday objects
                for moments of pause.
              </p>
              <a
                className={wallClasses.exploreLink}
                href="#home-categories"
                onClick={(event) => scrollToSection(event, "home-categories")}
              >
                Explore the collection <span aria-hidden="true">↗</span>
              </a>
            </div>
            <BeadRing3D className={wallClasses.ringArt} />
          </div>
        </div>
      </section>
      <noscript>
        <p className={wallClasses.noScript}>
          Explore the collection below to browse products.
        </p>
      </noscript>
    </>
  );
}

/** The homepage hero uses category discovery cards; product shopping controls stay in the collection sections. */
export function ScatteredCategoryWall({ categories }: { categories: StoreCategory[] }) {
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const desktopRows = Math.ceil(categories.length / 3);
  const mobileRows = Math.ceil(categories.length / 2);
  const desktopHeight = 560 + Math.max(0, desktopRows - 1) * 420;
  const mobileHeight = 350 + mobileRows * 290;

  return (
    <section
      aria-label="Shop by category"
      className="morrowWallScrollSection morrowCategoryWallScroll"
      style={
        {
          "--category-wall-desktop-height": `${desktopHeight}px`,
          "--category-wall-mobile-height": `${mobileHeight}px`,
        } as CSSProperties
      }
    >
      <div className="morrowWallScene morrowCategoryWallScene" data-cards-active="true" data-expanded={Boolean(activeSlug)} data-in-view="true">
        <div aria-hidden="true" className="morrowWallDragSurface" />
        <div className="morrowWallWorld morrowCategoryWallWorld" aria-label="Store categories">
          {categories.map((category, index) => {
            const hash = stableHash(category.slug);
            const row = Math.floor(index / 3);
            const column = index % 3;
            const rowLength = Math.min(3, categories.length - row * 3);
            const desktopBaseX =
              rowLength === 1
                ? 50
                : rowLength === 2
                  ? column === 0
                    ? 31
                    : 69
                  : column === 0
                    ? 18
                    : column === 1
                      ? 50
                      : 82;
            const desktopX =
              desktopBaseX + (((hash >>> 7) % 25) / 10 - 1.2);
            const desktopY = 350 + row * 420 + ((hash >>> 12) % 13) - 6;
            const mobileRow = Math.floor(index / 2);
            const mobileX =
              (index === categories.length - 1 && categories.length % 2 === 1
                ? 50
                : index % 2 === 0
                  ? 28
                  : 72) +
              (((hash >>> 15) % 11) / 10 - 0.5);
            const mobileY = 290 + mobileRow * 290 + ((hash >>> 18) % 13) - 6;
            const rotation = (hash % 401) / 100 - 2;

            return (
              <article
                className="morrowWallCard"
                data-expanded={activeSlug === category.slug}
                key={category.slug}
                style={
                  {
                    "--card-x": `${desktopX}%`,
                    "--card-y": `${desktopY}px`,
                    "--card-mobile-x": `${mobileX}%`,
                    "--card-mobile-y": `${mobileY}px`,
                    "--card-rotation": `${rotation.toFixed(2)}deg`,
                    "--card-float-duration": `${7 + ((hash >>> 17) % 40) / 10}s`,
                    "--card-float-x": `${((hash >>> 19) % 9) - 4}px`,
                    "--card-float-y": `${5 + ((hash >>> 23) % 6)}px`,
                    "--card-delay": `${(((hash >>> 9) % 12) * 0.05).toFixed(2)}s`,
                  } as CSSProperties
                }
                onMouseEnter={() => setActiveSlug(category.slug)}
                onMouseLeave={(event) => {
                  if (!event.currentTarget.contains(document.activeElement)) {
                    setActiveSlug(null);
                  }
                }}
                onFocusCapture={() => setActiveSlug(category.slug)}
                onBlurCapture={(event) => {
                  if (
                    !event.currentTarget.contains(event.relatedTarget as Node | null) &&
                    !event.currentTarget.matches(":hover")
                  ) {
                    setActiveSlug(null);
                  }
                }}
              >
                <Link
                  className="morrowWallCardImage"
                  href={`/category/${encodeURIComponent(category.slug)}`}
                  aria-label={`Explore ${formatCategoryDisplayName(category.name)}`}
                >
                  <StoreImage
                    alt=""
                    fill
                    sizes="(max-width: 767px) 40vw, (max-width: 1199px) 24vw, 220px"
                    src={category.image}
                  />
                </Link>
                <span className="morrowWallCardCaption">
                  <span className="morrowWallCardName">
                    {formatHomepageCategoryName(category.homepageName ?? category.name)}
                  </span>
                  <span className="morrowWallCardCategory">
                    {category.productCount === 1
                      ? "1 item"
                      : category.productCount
                        ? `${category.productCount} items`
                        : "Collection"}
                  </span>
                </span>
                <div className="morrowWallActions">
                  <Link
                    className="morrowWallProductLink"
                    href={`/category/${encodeURIComponent(category.slug)}`}
                  >
                    View category
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
        <div aria-hidden="true" className="morrowWallVignette" />
        <div className="morrowWallHeadline">
          <p className="morrowWallKicker">Grown in Vrindavan, made in Vrindavan</p>
          <h1>Pure Vrindavan Tulsi Malas</h1>
          <p className="morrowCategoryWallHeadline__note">
            Made from pure Tulsi, lovingly handcrafted in the land of Shri
            Radha Krishna.
            <strong>From Vrindavan to the world, with love and bhakti.</strong>
          </p>
          <a className="morrowWallSkipLink" href="#home-categories">Skip to categories <span aria-hidden="true">↓</span></a>
        </div>
      </div>
    </section>
  );
}
