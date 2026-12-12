import type { Metadata } from "next";
import { WishlistPageView } from "@/components/store/wishlist-page-view";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Products saved to your Tulsimalas account.",
};

export default function WishlistPage() {
  return (
    <main className="page-shell min-h-[60vh] py-12 md:py-20">
      <p className="section-kicker">Your saved pieces</p>
      <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] md:text-5xl">
        Wishlist
      </h1>
      <div className="mt-8">
        <WishlistPageView />
      </div>
    </main>
  );
}
