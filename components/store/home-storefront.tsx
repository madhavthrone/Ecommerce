import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { CountingRing } from "@/components/store/counting-ring";
import { BeadRing3D } from "@/components/store/bead-ring-3d";
import { CountUpNumber } from "@/components/store/count-up-number";
import { BottomBagPill } from "@/components/store/bottom-bag-pill";
import { HomeCategoriesBand } from "@/components/store/home-categories-band";
import { ScrollReveal } from "@/components/store/scroll-reveal";
import { ScatteredCategoryWall } from "@/components/store/scattered-product-wall";
import { StatusPanel } from "@/components/store/status-panel";
import type { StoreCategory, StoreProduct } from "@/lib/store-data";
import { listStoreProducts } from "@/lib/catalog";
import {
  ReelsCylinder,
  ReelsSkeleton,
  type StoreReel,
} from "@/components/store/reels-cylinder";
import { getActiveStoreReels } from "@/lib/reels";
import { listPublicReviews } from "@/lib/public-reviews";
import { HomeReviewCarousel } from "@/components/store/home-review-carousel";
import { JsonLdScript } from "@/components/store/json-ld-script";
import { WebMcpRegistration } from "@/components/store/webmcp-registration";
import { getSiteOrigin } from "@/lib/site-url";
import { createProductStructuredData } from "@/lib/structured-data";
import {
  instagramProfileUrl,
  storePhoneNumber,
} from "@/lib/store-social-links";

const ownedBrands = [
  {
    name: "Vrajwasi",
    url: "https://vrajwasi.in",
    logo: "/brand-logos/vrajwasi.png",
  },
  {
    name: "Japa Counters",
    url: "https://japacounters.in",
    logo: "/brand-logos/japacounters.png",
  },
  {
    name: "Tulsimalas",
    url: "https://tulsimalastore.in",
    logo: "/brand/tulsimalas-logo.svg",
  },
  { name: "Japamalas", url: "https://japamalas.in" },
  { name: "Krsnin", url: "https://krsnin.in" },
] as const;

export async function HomeStorefront({
  categories,
}: {
  categories: StoreCategory[];
}) {
  const publicReviews = await listPublicReviews(8);
  const siteOrigin = getSiteOrigin();

  return (
    <main id="main-content">
      <WebMcpRegistration />
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": `${siteOrigin}/#organization`,
              telephone: storePhoneNumber,
              contactPoint: {
                "@type": "ContactPoint",
                telephone: storePhoneNumber,
                contactType: "customer support",
              },
            },
          ],
        }}
      />
      <div id="home" className="sr-only" aria-hidden="true" />
      <Suspense fallback={null}>
        <ScatteredCategoryWall
          categories={categories.filter((category) => category.showOnHome)}
        />
      </Suspense>

      <HomeCategoriesBand categories={categories} />

      <Suspense fallback={<ReelsSkeleton />}>
        <HomeReels />
      </Suspense>

      <Suspense fallback={null}>
        <HomeProductCollections categories={categories} />
      </Suspense>

      <HomeReviewCarousel reviews={publicReviews} />

      <ScrollReveal className="home-community page-shell">
        <section
          aria-labelledby="home-community-title"
          className="home-community__panel"
        >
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
          {categories.length ? (
            <nav className="store-trust-marquee" aria-label="Shop categories">
              <div>
                {categories.map((category, index) => (
                  <span
                    className="store-trust-marquee__item"
                    key={category.slug}
                  >
                    <Link
                      href={`/category/${encodeURIComponent(category.slug)}`}
                    >
                      {category.name}
                    </Link>
                    {index < categories.length - 1 ? (
                      <span aria-hidden="true">✦</span>
                    ) : null}
                  </span>
                ))}
              </div>
            </nav>
          ) : null}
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

      <div className="brand-showcase">
        <ScrollReveal>
          <section
            className="page-shell brand-family"
            aria-labelledby="brand-family-title"
          >
            <header className="brand-family__header">
              <p className="section-kicker">Our portfolio</p>
              <h2 id="brand-family-title">Brands we own.</h2>
            </header>
            <ul className="brand-family__grid" aria-label="Our brands">
              {ownedBrands.map((brand) => (
                <li className="brand-family__item" key={brand.name}>
                  <a
                    aria-label={`${brand.name} website`}
                    className="brand-family__link"
                    href={brand.url}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {"logo" in brand ? (
                      <Image
                        alt={`${brand.name} logo`}
                        height={70}
                        src={brand.logo}
                        width={250}
                      />
                    ) : (
                      <span className="brand-family__wordmark">
                        {brand.name}
                      </span>
                    )}
                    <span className="brand-family__domain">
                      {brand.url.replace("https://", "")}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </ScrollReveal>
      </div>

      <ScrollReveal className="page-shell py-8">
        <p className="text-sm text-store-muted">
          Questions about the catalogue?{" "}
          <a
            className="font-medium text-store-ink underline underline-offset-4"
            href={`tel:${storePhoneNumber}`}
          >
            Call {storePhoneNumber}
          </a>
        </p>
      </ScrollReveal>

      <ScrollReveal className="instagram-profile page-shell">
        <section
          aria-labelledby="instagram-profile-title"
          className="instagram-profile__panel"
        >
          <span aria-hidden="true" className="instagram-profile__icon">
            <Image
              alt=""
              className="instagram-profile__icon-image"
              height={803}
              sizes="52px"
              src="/social/instagram.png"
              width={768}
            />
          </span>
          <p className="section-kicker">Follow along</p>
          <h2 id="instagram-profile-title">Find us on Instagram.</h2>
          <p className="instagram-profile__copy">
            Visit our Instagram profile for more from Tulsimalas.
          </p>
          <a
            className="instagram-profile__link"
            href={instagramProfileUrl}
            rel="noreferrer"
            target="_blank"
          >
            Visit vrajwasi.in <span aria-hidden="true">↗</span>
          </a>
        </section>
      </ScrollReveal>
    </main>
  );
}

async function HomeReels() {
  const reels: StoreReel[] = await getActiveStoreReels();
  return reels.length ? <ReelsCylinder reels={reels} /> : null;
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
  const siteOrigin = getSiteOrigin();
  const productStructuredData = {
    "@context": "https://schema.org",
    "@graph": products
      .slice(0, 24)
      .map((product) => createProductStructuredData(product, siteOrigin)),
  };
  const content = collections.length ? (
    <CountingRing collections={collections} />
  ) : (
    <section className="page-shell bg-white py-12 md:py-16">
      <StatusPanel
        action={{ href: "/search", label: "Explore the catalogue" }}
        description="There are no collections available right now. Browse the catalogue to see current listings."
        kicker="Catalogue"
        title="No collections available"
      />
    </section>
  );

  return (
    <>
      <JsonLdScript data={productStructuredData} />
      {content}
    </>
  );
}
