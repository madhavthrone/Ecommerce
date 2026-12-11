"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/store/cart-provider";
import { StoreIcon } from "@/components/store/icons";

export function BottomBagPill() {
  const { itemCount, openDrawer } = useCart();
  const [visible, setVisible] = useState(false);
  const [hiddenByScroll, setHiddenByScroll] = useState(false);
  const lastScrollY = useRef(0);
  const scrollFrame = useRef<number | null>(null);

  useEffect(() => {
    lastScrollY.current = window.scrollY;
    const update = () => {
      const currentY = Math.max(0, window.scrollY);
      const heroThreshold = Math.min(window.innerHeight * 0.8, 620);
      setVisible(currentY > heroThreshold && itemCount > 0);
      setHiddenByScroll(currentY > lastScrollY.current + 12);
      lastScrollY.current = currentY;
      scrollFrame.current = null;
    };

    const handleScroll = () => {
      if (scrollFrame.current !== null) return;
      scrollFrame.current = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (scrollFrame.current !== null) {
        window.cancelAnimationFrame(scrollFrame.current);
      }
    };
  }, [itemCount]);

  if (!visible) return null;

  return (
    <button
      aria-label={`Open bag with ${itemCount} items`}
      className={`bottom-bag-pill${hiddenByScroll ? " is-hidden" : ""}`}
      onClick={openDrawer}
      type="button"
    >
      <StoreIcon name="bag" size={18} />
      <span>Bag</span>
      <strong aria-label={`${itemCount} items`}>{itemCount}</strong>
    </button>
  );
}
