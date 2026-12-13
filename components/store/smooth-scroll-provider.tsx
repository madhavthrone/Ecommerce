"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";

type ScrollTriggerApi = typeof import("gsap/ScrollTrigger").ScrollTrigger;

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);
  const scrollTriggerRef = useRef<ScrollTriggerApi | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let cleanup = () => {};

    void Promise.all([
      import("lenis"),
      import("gsap"),
      import("gsap/ScrollTrigger"),
    ])
      .then(([lenisModule, gsapModule, scrollTriggerModule]) => {
        if (cancelled) return;

        const Lenis = lenisModule.default;
        const { gsap } = gsapModule;
        const { ScrollTrigger } = scrollTriggerModule;
        gsap.registerPlugin(ScrollTrigger);

        const lenis = new Lenis({
          autoRaf: false,
          duration: 1.1,
          lerp: 0.075,
          smoothWheel: true,
          stopInertiaOnNavigate: true,
        });
        lenisRef.current = lenis;
        scrollTriggerRef.current = ScrollTrigger;

        lenis.on("scroll", ScrollTrigger.update);
        const scrollTo = (event: Event) => {
          const detail = (event as CustomEvent<{ top?: unknown; duration?: unknown }>).detail;
          const top = detail?.top;
          if (typeof top !== "number" || !Number.isFinite(top)) return;
          const duration =
            typeof detail.duration === "number" && Number.isFinite(detail.duration)
              ? Math.max(0, detail.duration)
              : 1.2;
          lenis.scrollTo(top, { duration });
        };
        window.addEventListener("morrow:scroll-to", scrollTo);

        const frame = (time: number) => {
          lenis.raf(time * 1000);
        };
        gsap.ticker.add(frame);
        gsap.ticker.lagSmoothing(0);

        const syncScrollLock = () => {
          if (document.body.style.overflow === "hidden") {
            lenis.stop();
          } else {
            lenis.start();
            lenis.resize();
          }
        };
        const bodyObserver = new MutationObserver(syncScrollLock);
        bodyObserver.observe(document.body, {
          attributes: true,
          attributeFilter: ["style"],
        });
        syncScrollLock();

        const resizeObserver =
          typeof ResizeObserver !== "undefined"
            ? new ResizeObserver(() => {
                lenis.resize();
              })
            : null;
        resizeObserver?.observe(document.body);

        const progress = document.querySelector<HTMLElement>(
          "[data-store-scroll-progress]",
        );
        const updateProgress = () => {
          if (!progress) return;
          const distance = document.documentElement.scrollHeight - window.innerHeight;
          const value = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
          progress.style.setProperty("--scroll-progress", String(value));
        };
        window.addEventListener("scroll", updateProgress, { passive: true });
        updateProgress();

        cleanup = () => {
          window.removeEventListener("scroll", updateProgress);
          window.removeEventListener("morrow:scroll-to", scrollTo);
          bodyObserver.disconnect();
          resizeObserver?.disconnect();
          gsap.ticker.remove(frame);
          lenis.destroy();
          lenisRef.current = null;
          ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
          scrollTriggerRef.current = null;
        };
        ScrollTrigger.refresh();
      })
      .catch((error: unknown) => {
        cleanup();
        if (!cancelled) {
          console.error("Could not initialize smooth scrolling.", {
            reason: error instanceof Error ? error.name : "unknown",
          });
        }
      });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (document.body.style.overflow !== "hidden") {
        lenisRef.current?.start();
      }
      lenisRef.current?.resize();
      scrollTriggerRef.current?.refresh();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  return <>{children}</>;
}
