"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { KeyboardEvent } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BeadThread } from "@/components/store/bead-thread";
import { CollectionStop } from "@/components/store/collection-stop";
import { ProductFan } from "@/components/store/product-fan";
import { ProductCarousel } from "@/components/store/product-carousel";
import { CountingRingScene } from "@/components/store/counting-ring-scene";
import { useStopProgress } from "@/components/store/use-stop-progress";
import { countingRingMotion } from "@/components/store/motion-config";
import type { StoreCategory, StoreProduct } from "@/lib/store-data";

type Collection = {
  category: StoreCategory;
  products: StoreProduct[];
};

const PINNED_COLLECTIONS_QUERY =
  "(min-width: 1101px) and (prefers-reduced-motion: no-preference)";

function subscribeToPinnedViewport(onChange: () => void) {
  const query = window.matchMedia(PINNED_COLLECTIONS_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getPinnedViewport() {
  return window.matchMedia(PINNED_COLLECTIONS_QUERY).matches;
}

export function CountingRing({ collections }: { collections: Collection[] }) {
  const [activeStop, setActiveStop] = useState(0);
  const [standardLayout, setStandardLayout] = useState(false);
  const [dragging, setDragging] = useState(false);
  const pinnedViewport = useSyncExternalStore(
    subscribeToPinnedViewport,
    getPinnedViewport,
    () => false,
  );
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<SVGGElement>(null);
  const threadRef = useRef<SVGPathElement>(null);
  const counterRef = useRef<HTMLOutputElement>(null);
  const panelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const copyRefs = useRef<Array<HTMLDivElement | null>>([]);
  const mobileStopRefs = useRef<Array<HTMLElement | null>>([]);
  const scrollTriggerRef = useRef<
    import("gsap/ScrollTrigger").ScrollTrigger | null
  >(null);
  const dragStart = useRef<{ x: number; progress: number } | null>(null);
  const categories = collections.map(({ category }) => category);
  const labels = categories.map(({ name }) => name);

  const updateActiveStop = useCallback((index: number) => {
    setActiveStop((current) => (current === index ? current : index));
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const counter = counterRef.current;
    if (!counter) return;
    gsap.fromTo(
      counter,
      { scale: 1.15 },
      {
        scale: 1,
        duration: countingRingMotion.transition.counterTick,
        ease: countingRingMotion.easing.counterTick,
        overwrite: true,
      },
    );
  }, [activeStop]);

  useStopProgress({
    stageRef,
    ringRef,
    threadRef,
    panelRefs,
    copyRefs,
    scrollTriggerRef,
    enabled: pinnedViewport && !standardLayout,
    stopCount: collections.length,
    onStopChange: updateActiveStop,
  });

  useEffect(() => {
    if (
      pinnedViewport ||
      standardLayout ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    const context = gsap.context(() => {
      mobileStopRefs.current.forEach((section, index) => {
        if (!section) return;
        section.dataset.mobileMotion = "ready";
        const heading = section.querySelector<HTMLElement>(
          ".counting-ring__mobile-heading",
        );
        const number = section.querySelector<HTMLElement>(
          ".counting-ring__mobile-number",
        );
        const ring = section.querySelector<HTMLElement>(
          ".counting-ring__mobile-ring",
        );
        gsap.set(heading, { y: 24 });
        gsap.set(number, { scale: 0.82, rotation: -8 });
        gsap.set(ring, { rotation: -32 });

        ScrollTrigger.create({
          trigger: section,
          start: "top 72%",
          end: "bottom 28%",
          scrub: 0.55,
          onEnter: () => updateActiveStop(index),
          onEnterBack: () => updateActiveStop(index),
          onUpdate: (trigger) => {
            if (trigger.progress >= 0.995) {
              gsap.set(heading, { clearProps: "transform" });
            }
          },
          animation: gsap
            .timeline({ defaults: { ease: "none" } })
            .to(heading, { y: 0, duration: 0.42 })
            .to(number, { scale: 1, rotation: 0, duration: 0.48 }, 0)
            .to(ring, { rotation: 72 + index * 12, duration: 0.58 }, 0),
        });
      });
    });

    return () => {
      mobileStopRefs.current.forEach((section) => {
        if (section) delete section.dataset.mobileMotion;
      });
      context.revert();
      ScrollTrigger.getAll().forEach((trigger) => {
        if (
          trigger.trigger instanceof Element &&
          trigger.trigger.closest(".counting-ring")
        ) {
          trigger.kill();
        }
      });
    };
  }, [collections.length, pinnedViewport, standardLayout, updateActiveStop]);

  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".site-header-glass");
    const updateHeights = () => {
      const headerHeight = header?.getBoundingClientRect().height ?? 56;
      document.documentElement.style.setProperty(
        "--header-h",
        `${headerHeight}px`,
      );
      document.documentElement.style.setProperty("--rail-h", "0px");
    };
    updateHeights();
    const observer = new ResizeObserver(updateHeights);
    if (header) observer.observe(header);
    window.addEventListener("resize", updateHeights);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateHeights);
    };
  }, []);

  useEffect(() => {
    if (!standardLayout && pinnedViewport) {
      return;
    }
    const stops = mobileStopRefs.current.filter(
      (element): element is HTMLElement => Boolean(element),
    );
    if (!stops.length) return;
    const headerHeight =
      document
        .querySelector<HTMLElement>(".site-header-glass")
        ?.getBoundingClientRect().height ?? 56;
    const railHeight = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (left, right) => right.intersectionRatio - left.intersectionRatio,
          )[0];
        const index = visible
          ? stops.indexOf(visible.target as HTMLElement)
          : -1;
        if (index >= 0) updateActiveStop(index);
      },
      {
        rootMargin: `-${headerHeight + railHeight}px 0px -60% 0px`,
        threshold: [0.01, 0.3, 0.6],
      },
    );
    stops.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [collections.length, pinnedViewport, standardLayout, updateActiveStop]);

  const seekStop = useCallback(
    (index: number) => {
      const trigger = scrollTriggerRef.current;
      if (trigger && !standardLayout) {
        const progress = index / Math.max(collections.length - 1, 1);
        window.dispatchEvent(
          new CustomEvent("morrow:scroll-to", {
            detail: {
              top: trigger.start + (trigger.end - trigger.start) * progress,
            },
          }),
        );
        return;
      }
      const chapter = mobileStopRefs.current[index];
      chapter?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
      window.setTimeout(() => {
        chapter
          ?.querySelector<HTMLElement>(".counting-ring__mobile-bead-pulse")
          ?.animate(
            [
              {
                transform: "scale(1)",
                boxShadow: "0 0 0 0 rgb(213 184 117 / 0)",
              },
              {
                transform: "scale(1.6)",
                boxShadow: "0 0 0 8px rgb(213 184 117 / 18%)",
              },
              {
                transform: "scale(1)",
                boxShadow: "0 0 0 0 rgb(213 184 117 / 0)",
              },
            ],
            { duration: 200, easing: "ease-out" },
          );
      }, 500);
    },
    [collections.length, standardLayout],
  );

  function updateDragProgress(clientX: number) {
    const initial = dragStart.current;
    const trigger = scrollTriggerRef.current;
    if (!initial || !trigger) return;
    const next = Math.max(
      0,
      Math.min(
        1,
        initial.progress + (clientX - initial.x) / (window.innerWidth * 0.72),
      ),
    );
    window.dispatchEvent(
      new CustomEvent("morrow:scroll-to", {
        detail: {
          top: trigger.start + (trigger.end - trigger.start) * next,
          duration: 0.08,
        },
      }),
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const target = event.target as HTMLElement;
    if (
      target.closest("button, a, input, textarea, select") &&
      !target.closest(".bead-thread__buttons")
    ) {
      return;
    }
    event.preventDefault();
    seekStop(
      Math.max(
        0,
        Math.min(
          collections.length - 1,
          activeStop + (event.key === "ArrowRight" ? 1 : -1),
        ),
      ),
    );
  }

  const renderedCollections = collections.map(({ category, products }) => ({
    category,
    products,
  }));

  if (!collections.length) return null;

  return (
    <section
      aria-label="Homepage product collections"
      className="counting-ring"
      data-standard-layout={standardLayout}
      onKeyDown={handleKeyDown}
      onPointerLeave={() => {
        cursorRef.current?.removeAttribute("data-visible");
      }}
      onPointerMove={(event) => {
        const cursor = cursorRef.current;
        if (!cursor || event.pointerType !== "mouse") return;
        const target = event.target;
        const label =
          target instanceof Element
            ? target.closest<HTMLElement>("[data-cursor-label]")?.dataset
                .cursorLabel
            : undefined;
        if (!label) {
          cursor.removeAttribute("data-visible");
          return;
        }
        cursor.dataset.label = label;
        cursor.dataset.visible = "true";
        cursor.style.setProperty("--cursor-x", `${event.clientX}px`);
        cursor.style.setProperty("--cursor-y", `${event.clientY}px`);
      }}
    >
      <span
        aria-hidden="true"
        className="counting-ring__cursor"
        ref={cursorRef}
      />
      <a
        className="counting-ring__skip"
        href="#counting-ring-mobile"
        onClick={(event) => {
          event.preventDefault();
          setStandardLayout(true);
          window.setTimeout(() => {
            document.getElementById("counting-ring-mobile")?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            });
          }, 0);
        }}
      >
        Skip animation, view all collections
      </a>

      <div
        aria-label="Pinned collection explorer"
        className="counting-ring__desktop"
        data-active-stop={activeStop}
        ref={stageRef}
        role="region"
        tabIndex={0}
      >
        <div
          aria-label="Drag to move between collections"
          className={`counting-ring__scene${dragging ? " is-dragging" : ""}`}
          data-cursor-label="Drag"
          onPointerCancel={() => {
            dragStart.current = null;
            setDragging(false);
          }}
          onPointerDown={(event) => {
            if (event.pointerType !== "mouse" || !scrollTriggerRef.current)
              return;
            dragStart.current = {
              x: event.clientX,
              progress: scrollTriggerRef.current.progress,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
            setDragging(true);
          }}
          onPointerMove={(event) => {
            if (dragStart.current) updateDragProgress(event.clientX);
            if (event.pointerType !== "mouse") return;
            const bounds = event.currentTarget.getBoundingClientRect();
            const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 4;
            const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * -4;
            event.currentTarget.style.setProperty("--ring-tilt-x", `${y}deg`);
            event.currentTarget.style.setProperty("--ring-tilt-y", `${x}deg`);
            const focusBounds = event.currentTarget
              .querySelector(".counting-ring__focus")
              ?.getBoundingClientRect();
            event.currentTarget.classList.toggle(
              "has-near-focus",
              Boolean(
                focusBounds &&
                Math.hypot(
                  event.clientX - (focusBounds.left + focusBounds.width / 2),
                  event.clientY - (focusBounds.top + focusBounds.height / 2),
                ) < 260,
              ),
            );
          }}
          onPointerUp={() => {
            dragStart.current = null;
            setDragging(false);
          }}
          onPointerLeave={(event) => {
            if (dragStart.current) return;
            event.currentTarget.style.removeProperty("--ring-tilt-x");
            event.currentTarget.style.removeProperty("--ring-tilt-y");
            event.currentTarget.classList.remove("has-near-focus");
          }}
          ref={sceneRef}
        >
          <CountingRingScene
            activeStop={activeStop}
            categories={categories}
            rotationRef={ringRef}
          />
          <span aria-hidden="true" className="counting-ring__focus" />
        </div>

        <div className="counting-ring__content">
          {renderedCollections.map(({ category }, index) => (
            <CollectionStop
              active={index === activeStop}
              category={category}
              index={index}
              key={category.slug}
              stopRef={(element) => {
                copyRefs.current[index] = element;
              }}
              total={collections.length}
            />
          ))}
          <div
            className="counting-ring__fans"
            aria-label="Selected collection products"
          >
            {renderedCollections.map(({ category, products }, index) => (
              <ProductFan
                active={index === activeStop}
                category={category}
                index={index}
                key={category.slug}
                panelRef={(element) => {
                  panelRefs.current[index] = element;
                }}
                products={products}
              />
            ))}
          </div>
        </div>

        <div className="counting-ring__readout">
          <output aria-label="Current collection" ref={counterRef}>
            {String(activeStop + 1).padStart(2, "0")} / {String(collections.length).padStart(2, "0")}
          </output>
        </div>
        <BeadThread
          activeStop={activeStop}
          labels={labels}
          onSelect={seekStop}
          pathRef={threadRef}
        />
        <p aria-live="polite" className="counting-ring__announcement">
          Collection {activeStop + 1} of {collections.length}:{" "}
          {labels[activeStop]}
        </p>
      </div>

      <div
        className={`counting-ring__mobile${standardLayout ? " is-standard" : ""}`}
        id="counting-ring-mobile"
      >
        {renderedCollections.map(({ category, products }, index) => (
          <section
            aria-labelledby={`counting-ring-mobile-title-${category.slug}`}
            className="counting-ring__mobile-stop"
            id={`chapter-${category.slug}`}
            key={category.slug}
            ref={(element) => {
              mobileStopRefs.current[index] = element;
            }}
          >
            <div className="counting-ring__mobile-heading">
              <span
                aria-hidden="true"
                className="counting-ring__mobile-bead-pulse"
              />
              <span className="counting-ring__mobile-number">
                {String(index + 1).padStart(2, "0")}
                <span className="counting-ring__mobile-ring" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
              </span>
              <div>
                <p className="section-kicker">
                  Collection {String(index + 1).padStart(2, "0")}
                </p>
                <h2 id={`counting-ring-mobile-title-${category.slug}`}>
                  {category.name}
                </h2>
                <a href={`/category/${category.slug}`}>
                  View all <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
            <ProductCarousel
              className={`home-mobile-product-rail${products.length === 2 ? " is-two-up" : ""}`}
              endHref={
                products.length >= 7 ? `/category/${category.slug}` : undefined
              }
              endLabel="View all"
              label={`${category.name} products`}
              products={products}
            />
          </section>
        ))}
      </div>
    </section>
  );
}
