"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({
      autoRaf: false,
      duration: 1.1,
      lerp: 0.075,
      smoothWheel: true,
      stopInertiaOnNavigate: true,
    });
    lenisRef.current = lenis;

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

    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("morrow:scroll-to", scrollTo);
      bodyObserver.disconnect();
      resizeObserver?.disconnect();
      gsap.ticker.remove(frame);
      lenis.destroy();
      lenisRef.current = null;
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    };
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (document.body.style.overflow !== "hidden") {
        lenisRef.current?.start();
      }
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  return <>{children}</>;
}
