"use client";

import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/store/brand-logo";

export function Preloader() {
  const [count, setCount] = useState(1);
  const [visible, setVisible] = useState(false);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.sessionStorage.getItem("morrow-preloader-seen") === "1"
    ) {
      return;
    }

    const showFrame = window.requestAnimationFrame(() => setVisible(true));
    const start = performance.now();
    const duration = 1450;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      setCount(Math.max(1, Math.min(108, Math.ceil(progress * 108))));
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        window.sessionStorage.setItem("morrow-preloader-seen", "1");
        window.setTimeout(() => setVisible(false), 180);
      }
    };
    frameRef.current = requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(showFrame);
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  if (!visible) return null;

  return (
    <div aria-hidden="true" className="morrow-preloader">
      <div className="morrow-preloader__mark">
        <BrandLogo
          alt=""
          className="morrow-preloader__logo brand-logo--inverse"
        />
        <div className="morrow-preloader__track">
          <span style={{ transform: `scaleX(${count / 108})` }} />
        </div>
      </div>
      <span className="morrow-preloader__count">
        {count.toString().padStart(3, "0")} / 108
      </span>
    </div>
  );
}
