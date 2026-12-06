import Link from "next/link";
import { Suspense } from "react";
import { CategoryGrid } from "@/components/store/category-grid";
import { BeadRing3D } from "@/components/store/bead-ring-3d";
import { CountUpNumber } from "@/components/store/count-up-number";
import { CustomCursor } from "@/components/store/custom-cursor";
import { HeroCarousel } from "@/components/store/hero-carousel";
import { ProductCarousel } from "@/components/store/product-carousel";
import { ScrollReveal } from "@/components/store/scroll-reveal";
import { StatusPanel } from "@/components/store/status-panel";
import type { StoreCategory, StoreProduct } from "@/lib/store-data";
import { listStoreProducts } from "@/lib/catalog";
import {
  getPublicHomepageCarouselSlides,
} from "@/lib/homepage-content";

export function HomeStorefront({
  categories,
}: {
  categories: StoreCategory[];
}) {
  return (
    <main>
      <Suspense fallback={null}>
        <HomepageImageCarousel />
      </Suspense>

      <ScrollReveal className="home-intro page-shell">
        <div className="home-intro__copy">
          <p className="section-kicker">A little space in a full day</p>
          <h1 aria-label="Find a rhythm that feels like yours.">
            <span className="home-intro__line-mask">
              <span>Find a rhythm</span>
            </span>
            <span className="home-intro__line-mask">
              <span>that feels like yours.</span>
            </span>
          </h1>
          <p>
            Explore a considered collection of malas and everyday objects for
            moments of pause.
          </p>
          <Link className="home-intro__link" href="/categories">
            Explore the collection <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <BeadRing3D />
      </ScrollReveal>

      <ScrollReveal className="home-categories page-shell">
        <section className="py-8 md:py-11">
          <div className="mb-4 flex items-end justify-between gap-4 md:mb-5">
            <div>
              <p className="section-kicker">Japa mala collection</p>
              <h2 className="mt-2 text-2xl font-medium tracking-[-0.055em] md:text-3xl">
                Explore japa malas.
              </h2>
            </div>
            <span className="hidden pb-1 text-xs text-store-muted sm:block">One focused collection</span>
          </div>
          <CategoryGrid categories={categories} />
        </section>
      </ScrollReveal>

      <Suspense fallback={null}>
        <HomeProductCollections categories={categories} />
      </Suspense>

      <ScrollReveal className="home-community page-shell">
        <section aria-labelledby="home-community-title" className="home-community__panel">
          <BeadRing3D variant="gold" />
          <div className="home-community__content">
            <p className="section-kicker">A moment of your own</p>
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
      <CustomCursor />
    </main>
  );
}

async function HomepageImageCarousel() {
  const slides = await getPublicHomepageCarouselSlides();
  return <HeroCarousel slides={slides} />;
}

async function HomeProductCollections({
  categories,
}: {
  categories: StoreCategory[];
}) {
  const products: StoreProduct[] = await listStoreProducts();
  const collections = categories
    .map((category) => ({
      category,
      products: products.filter(
        (product) => product.categorySlug === category.slug,
      ),
    }))
    .filter((collection) => collection.products.length > 0);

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

  return (
    <div className="bg-white py-9 md:py-14">
      {collections.map(({ category, products: categoryProducts }, index) => (
        <ScrollReveal
          className="home-category page-shell"
          delay={index * 70}
          key={category.slug}
        >
          <section aria-labelledby={`home-category-${category.slug}`}>
            <div className="home-category__heading">
              <div>
                <p className="section-kicker">Explore the collection</p>
                <h2 id={`home-category-${category.slug}`}>{category.name}</h2>
              </div>
              <Link href={`/category/${category.slug}`}>
                View all <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <ProductCarousel
              label={`${category.name} products`}
              products={categoryProducts}
            />
          </section>
        </ScrollReveal>
      ))}
    </div>
  );
}
