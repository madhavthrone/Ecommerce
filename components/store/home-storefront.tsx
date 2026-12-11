import Link from "next/link";
import { Suspense } from "react";
import { CountingRing } from "@/components/store/counting-ring";
import { BeadRing3D } from "@/components/store/bead-ring-3d";
import { CountUpNumber } from "@/components/store/count-up-number";
import { BottomBagPill } from "@/components/store/bottom-bag-pill";
import { BreathBeads } from "@/components/store/breath-beads";
import { HomeCategoriesBand } from "@/components/store/home-categories-band";
import { ScrollReveal } from "@/components/store/scroll-reveal";
import { ScatteredProductWall } from "@/components/store/scattered-product-wall";
import { StatusPanel } from "@/components/store/status-panel";
import type { StoreCategory, StoreProduct } from "@/lib/store-data";
import { listStoreProducts } from "@/lib/catalog";

export function HomeStorefront({
  categories,
}: {
  categories: StoreCategory[];
}) {
  return (
    <main id="main-content">
      <div id="home" className="sr-only" aria-hidden="true" />
      <Suspense fallback={null}>
        <HomepageProductWall />
      </Suspense>

      <HomeCategoriesBand categories={categories} />

      <Suspense fallback={null}>
        <HomeProductCollections categories={categories} />
      </Suspense>

      <ScrollReveal className="home-community page-shell">
        <section
          aria-labelledby="home-community-title"
          className="home-community__panel"
        >
          <BeadRing3D variant="gold" />
          <div className="home-community__content">
            <p className="section-kicker">A moment of your own,</p>
            <h2 id="home-community-title">Make space for your own rhythm.</h2>
            <p>
              Some things are chosen for how they fit into the day. Take a
              moment, explore the collection, and find what feels right to you.
            </p>
            <Link className="home-community__link" href="/search">
              Find your piece <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </section>
      </ScrollReveal>

      <ScrollReveal className="editorial-grid-band">
        <section className="page-shell py-10 md:py-16">
          <div className="store-trust-marquee" aria-label="Store collections">
            <div>
              <span>Devotional Decor</span>
              <span>✦</span>
              <span>Earrings</span>
              <span>✦</span>
              <span>Malas &amp; Bead Necklaces</span>
              <span>✦</span>
              <span>Wall Hangings</span>
              <span>✦</span>
              <span>Wrist Beads</span>
            </div>
          </div>
          <div className="home-notes">
            <div>
              <CountUpNumber value={1} />
              <p className="section-kicker">Take your time</p>
              <p>Browse a focused catalogue at your own pace.</p>
            </div>
            <div>
              <CountUpNumber value={2} />
              <p className="section-kicker">Look closer</p>
              <p>Explore product imagery and details before choosing.</p>
            </div>
            <div>
              <CountUpNumber value={3} />
              <p className="section-kicker">Keep it simple</p>
              <p>Save favourites or add an item to your bag when ready.</p>
            </div>
          </div>
        </section>
      </ScrollReveal>
      <BottomBagPill />

      <ScrollReveal className="breath-ending">
        <section
          className="page-shell breath-ending__panel"
          aria-label="A quiet moment"
        >
          <div>
            <p className="section-kicker">Before you go</p>
            <h2>Take a breath.</h2>
          </div>
          <BreathBeads />
        </section>
      </ScrollReveal>
    </main>
  );
}

async function HomepageProductWall() {
  const products = await listStoreProducts();
  return <ScatteredProductWall products={products} />;
}

async function HomeProductCollections({
  categories,
}: {
  categories: StoreCategory[];
}) {
  const products: StoreProduct[] = await listStoreProducts();
  const collections = categories.map((category) => ({
    category,
    products: products.filter(
      (product) => product.categorySlug === category.slug,
    ),
  }));
  if (!collections.length) {
    return (
      <section className="page-shell bg-white py-12 md:py-16">
        <StatusPanel
          action={{ href: "/search", label: "Explore the catalogue" }}
          description="Published products will appear here as the catalogue is prepared."
          kicker="Catalogue"
          title="Products are on their way"
        />
      </section>
    );
  }

  return <CountingRing collections={collections} />;
}
