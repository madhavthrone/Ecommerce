"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { StoreIcon } from "@/components/store/icons";
import { StoreImage } from "@/components/store/store-image";
import type { StoreCategory } from "@/lib/store-data";

export function HomeCategoriesBand({
  categories,
}: {
  categories: StoreCategory[];
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLElementTagNameMap["nav"]>(null);
  const additionalCategories = categories.filter(
    (category) => !category.showOnHome,
  );

  function moveCategories(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({
      left: direction * track.clientWidth * 0.85,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section || additionalCategories.length === 0) return;

    gsap.registerPlugin(ScrollTrigger);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    const context = gsap.context(() => {
      const surface = section.querySelector<HTMLElement>(
        ".home-categories-band__surface",
      );
      const header = section.querySelector<HTMLElement>(
        ".home-categories-band__header",
      );
      const cards = Array.from(
        section.querySelectorAll<HTMLElement>(".home-categories-band__card"),
      );
      if (!surface || !header) return;

      gsap.set(surface, {
        clipPath: "ellipse(32% 10% at 50% 100%)",
      });
      gsap.set(header, { opacity: 0, y: -28 });
      cards.forEach((card, index) => {
        gsap.set(card, {
          opacity: 0,
          y: -170 - (index % 3) * 34,
          rotation: index % 2 === 0 ? -7 : 7,
          scale: 0.88,
        });
      });

      gsap
        .timeline({
          scrollTrigger: {
            trigger: section,
            start: "top 86%",
            end: "center 34%",
            scrub: 0.65,
            invalidateOnRefresh: true,
          },
        })
        .to(
          surface,
          {
            clipPath: "ellipse(150% 135% at 50% 100%)",
            duration: 0.75,
            ease: "power2.out",
          },
          0,
        )
        .to(header, { opacity: 1, y: 0, duration: 0.4 }, 0.16)
        .to(
          cards,
          {
            opacity: 1,
            y: 0,
            rotation: 0,
            scale: 1,
            stagger: 0.08,
            duration: 0.65,
            ease: "back.out(1.25)",
          },
          0.22,
        );
    }, section);

    return () => context.revert();
  }, [additionalCategories.length]);

  if (additionalCategories.length === 0) return null;

  return (
    <section
      aria-labelledby="home-categories-title"
      className="home-categories-band"
      id="home-categories"
      ref={sectionRef}
    >
      <div className="home-categories-band__surface">
        <div className="home-categories-band__stage page-shell">
          <div className="home-categories-band__header">
            <div>
              <p className="section-kicker">Browse by category</p>
              <h2 id="home-categories-title">All collections</h2>
            </div>
            <div className="home-categories-band__header-actions">
              <div
                className="home-categories-band__controls"
                aria-label="Category carousel controls"
              >
                <button
                  type="button"
                  aria-label="Previous categories"
                  onClick={() => moveCategories(-1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label="Next categories"
                  onClick={() => moveCategories(1)}
                >
                  →
                </button>
              </div>
              <Link className="home-categories-band__all" href="/categories">
                View all categories <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </div>
          <nav
            aria-label="All categories"
            className="home-categories-band__track"
            ref={trackRef}
          >
            {additionalCategories.map((category, index) => (
              <Link
                className="home-categories-band__card"
                href={`/category/${category.slug}`}
                key={category.slug}
              >
                <span className="home-categories-band__image">
                  <StoreImage
                    alt={category.name}
                    fill
                    sizes="(max-width: 767px) 46vw, (max-width: 1023px) 30vw, 15vw"
                    src={category.image}
                  />
                </span>
                <span className="home-categories-band__meta">
                  <span className="home-categories-band__index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="home-categories-band__name">
                    {category.name}
                  </span>
                  {category.productCount !== undefined ? (
                    <span className="home-categories-band__count">
                      {category.productCount}{" "}
                      {category.productCount === 1 ? "piece" : "pieces"}
                    </span>
                  ) : null}
                </span>
                <span
                  aria-hidden="true"
                  className="home-categories-band__arrow"
                >
                  <StoreIcon name="arrow" size={16} />
                </span>
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
