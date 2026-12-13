"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { StoreImage } from "@/components/store/store-image";
import { prefersReducedMotion } from "@/components/store/motion-config";
import {
  OrderStatusBeads,
  readableOrderStatus,
} from "@/components/store/order-status-beads";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";
import { formatPrice } from "@/lib/store-data";

type OrderItem = {
  productName: string;
  productSlug: string;
  imageUrl: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
};

type OrderSummary = {
  publicReference: string;
  status: string;
  paymentStatus: string;
  totalPaise: number;
  createdAt: string;
  items: OrderItem[];
};

function formatOrderDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function PriceCount({ paise }: { paise: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const formatted = formatPrice(paise);

  useEffect(() => {
    const element = ref.current;
    if (!element || prefersReducedMotion()) return;

    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const duration = 760;
        const tick = (now: number) => {
          const progress = Math.min((now - start) / duration, 1);
          const eased = 1 - (1 - progress) ** 3;
          element.textContent = formatPrice(Math.round(paise * eased));
          if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [paise]);

  return (
    <span aria-label={formatted} ref={ref}>
      {formatted}
    </span>
  );
}

function OrderCard({ order }: { order: OrderSummary }) {
  const [open, setOpen] = useState(false);
  const panelId = `order-items-${order.publicReference}`;
  const orderLabel = order.publicReference.slice(0, 8).toUpperCase();

  return (
    <li className={`order-thread__item${open ? " is-open" : ""}`}>
      <span aria-hidden="true" className="order-thread__bead" />
      <article className="order-thread__card">
        <button
          aria-controls={panelId}
          aria-expanded={open}
          className="order-thread__summary"
          onClick={() => setOpen((current) => !current)}
          type="button"
        >
          <span>
            <span className="order-thread__number">Order {orderLabel}</span>
            <span className="order-thread__meta">
              {formatOrderDate(order.createdAt)}
              {" · "}
              {readableOrderStatus(order.status)}
            </span>
          </span>
          <PriceCount paise={order.totalPaise} />
        </button>
        <OrderStatusBeads status={order.status} />
        <div className="order-thread__expand" id={panelId} inert={!open}>
          <div className="order-thread__expand-inner">
            {order.items.length ? (
              <ul className="order-thread__items">
                {order.items.map((item, index) => (
                  <li
                    className="order-line"
                    key={`${item.productSlug}-${item.productName}-${index}`}
                    style={{ animationDelay: `${index * 45}ms` }}
                  >
                    <StoreImage
                      alt={item.productName}
                      className="order-item-thumbnail"
                      height={64}
                      src={item.imageUrl || "/products/bead-object.svg"}
                      width={64}
                    />
                    <div className="order-line__detail">
                      <span className="order-line__name">
                        {item.productName}
                      </span>
                      {order.status === "fulfilled" &&
                      order.paymentStatus === "paid" ? (
                        <Link
                          className="order-line__review"
                          href={`/products/${encodeURIComponent(item.productSlug)}#product-reviews`}
                        >
                          Write a review
                        </Link>
                      ) : null}
                    </div>
                    <span className="order-line__qty">Qty {item.quantity}</span>
                    <span className="order-line__price">
                      {formatPrice(item.lineTotalPaise)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="order-thread__meta">
                No items were recorded for this order.
              </p>
            )}
            <Link
              className="account-secondary-link"
              href={`/orders/${encodeURIComponent(order.publicReference)}`}
            >
              View status
            </Link>
          </div>
        </div>
      </article>
    </li>
  );
}

export function OrderThread() {
  const rootRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<SVGLineElement>(null);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadOrders() {
      try {
        const response = await fetchWithRetry("/api/orders", {
          signal: controller.signal,
          cache: "no-store",
        });
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            extractErrorMessage(body, "Could not load your order history."),
          );
        }
        if (
          typeof body !== "object" ||
          body === null ||
          !("orders" in body) ||
          !Array.isArray(body.orders)
        ) {
          throw new Error("The order history response was not valid.");
        }
        setOrders(body.orders as OrderSummary[]);
        setError("");
      } catch (reason) {
        if (controller.signal.aborted) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load your order history.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadOrders();
    return () => controller.abort();
  }, [attempt]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const line = lineRef.current;
    if (!root || !line || orders.length === 0) return;

    const beads = [
      ...root.querySelectorAll<HTMLElement>(".order-thread__bead"),
    ];
    if (prefersReducedMotion()) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) entry.target.classList.add("is-lit");
          });
        },
        { threshold: 0.5 },
      );
      beads.forEach((bead) => observer.observe(bead));
      return () => observer.disconnect();
    }

    gsap.registerPlugin(ScrollTrigger);
    const context = gsap.context(() => {
      const height = Math.max(root.offsetHeight, 1);
      const svg = line.ownerSVGElement;
      svg?.setAttribute("viewBox", `0 0 16 ${height}`);
      svg?.setAttribute("height", String(height));
      line.setAttribute("y2", String(height));
      const length = line.getTotalLength();
      gsap.set(line, { strokeDasharray: length, strokeDashoffset: length });
      gsap.to(line, {
        strokeDashoffset: 0,
        ease: "none",
        scrollTrigger: {
          trigger: root,
          start: "top 75%",
          end: "bottom 65%",
          scrub: 0.55,
        },
      });
      beads.forEach((bead) => {
        const card = bead.closest(".order-thread__item");
        if (!card) return;
        ScrollTrigger.create({
          trigger: card,
          start: "top 80%",
          onEnter: () => bead.classList.add("is-lit"),
          onEnterBack: () => bead.classList.add("is-lit"),
          onLeaveBack: () => bead.classList.remove("is-lit"),
        });
      });
    }, root);

    return () => context.revert();
  }, [orders]);

  return (
    <section aria-labelledby="order-history-title" className="order-thread">
      <div className="order-history__heading">
        <div>
          <p className="section-kicker">Your purchases</p>
          <h2 id="order-history-title">Order history</h2>
        </div>
      </div>
      {loading ? (
        <p className="text-sm text-store-muted" role="status">
          Loading your orders…
        </p>
      ) : error ? (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <p className="account-message" role="alert">
            {error}
          </p>
          <button
            className="admin-text-link"
            onClick={() => {
              setLoading(true);
              setError("");
              setAttempt((current) => current + 1);
            }}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : orders.length ? (
        <div className="order-thread__track" ref={rootRef}>
          <svg
            aria-hidden="true"
            className="order-thread__line"
            preserveAspectRatio="none"
          >
            <line ref={lineRef} x1="8" x2="8" y1="0" y2="100" />
          </svg>
          <ol className="order-thread__list">
            {orders.map((order) => (
              <OrderCard key={order.publicReference} order={order} />
            ))}
          </ol>
        </div>
      ) : (
        <div className="order-thread__empty">
          <span aria-hidden="true" className="order-thread__ring" />
          <p>No orders have been placed from this account.</p>
          <Link className="account-primary-link" href="/">
            Start exploring
          </Link>
        </div>
      )}
      <p className="mt-4 text-xs leading-5 text-store-muted">
        Order status reflects the information currently recorded. Carrier
        tracking is not connected.
      </p>
    </section>
  );
}
