"use client";

import Link from "next/link";
import { Pinboard } from "@/components/store/profile/pinboard";
import { useWishlist } from "@/components/store/wishlist-provider";

export function WishlistPageView() {
  const { products, status } = useWishlist();

  if (status === "loading") {
    return <p className="text-sm text-store-muted" role="status">Loading wishlist…</p>;
  }
  if (status === "unavailable") {
    return (
      <p className="account-message" role="alert">
        Your account wishlist is unavailable right now. Please try again later.
      </p>
    );
  }
  if (!products.length) {
    return (
      <section className="empty-state">
        <h2 className="text-2xl font-medium">Nothing saved just yet</h2>
        <p className="mt-3 text-sm text-store-muted">
          Use the heart on a product to keep it here. Guest saves stay in this
          browser; sign in to sync them to your account.
        </p>
        <Link className="account-primary-link mt-6" href="/">
          Explore the collection
        </Link>
      </section>
    );
  }

  return <Pinboard products={products} />;
}
