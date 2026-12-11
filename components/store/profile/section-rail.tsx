"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { prefersReducedMotion } from "@/components/store/motion-config";
import {
  profileSections,
  type ProfileSectionId,
} from "@/components/store/profile/sections";

export function SectionRail({
  active,
  onSelect,
}: {
  active: ProfileSectionId;
  onSelect: (section: ProfileSectionId) => void;
}) {
  const railRef = useRef<HTMLElement>(null);
  const beadRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const rail = railRef.current;
    const bead = beadRef.current;
    if (!rail || !bead) return;

    const button = rail.querySelector<HTMLElement>(`[data-section="${active}"]`);
    if (!button) return;

    const railBox = rail.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    const desktop = window.matchMedia("(min-width: 900px)").matches;
    const target = desktop
      ? {
          x: 0,
          y: box.top - railBox.top + rail.scrollTop + box.height / 2 - 5,
        }
      : {
          x: box.left - railBox.left + rail.scrollLeft + 14,
          y: box.height - 10,
        };

    if (prefersReducedMotion()) {
      gsap.set(bead, target);
      return;
    }

    gsap.to(bead, { ...target, duration: 0.4, ease: "power2.out", overwrite: true });
  }, [active]);

  return (
    <nav
      aria-label="Account sections"
      className="altar-rail"
      ref={railRef}
    >
      <span aria-hidden="true" className="altar-rail__bead" ref={beadRef} />
      {profileSections.map((section) => {
        const selected = section.id === active;
        return (
          <button
            aria-current={selected ? "true" : undefined}
            className={`altar-rail__chip${selected ? " is-active" : ""}`}
            data-section={section.id}
            key={section.id}
            onClick={() => onSelect(section.id)}
            type="button"
          >
            {section.label}
          </button>
        );
      })}
    </nav>
  );
}
