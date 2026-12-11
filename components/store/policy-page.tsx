import Link from "next/link";
import { BackToTop, PolicyMotion } from "@/components/store/policy-motion";
import { PolicyChips } from "@/components/store/policy-chips";
import { PolicyTOC } from "@/components/store/policy-toc";

export type PolicySection = {
  heading: string;
  paragraphs?: string[];
  items?: string[];
};

const POLICY_PAGES = [
  { href: "/privacy-policy", title: "Privacy policy" },
  { href: "/shipping-policy", title: "Shipping & delivery" },
  { href: "/returns-refunds", title: "Returns & refunds" },
  { href: "/terms-and-conditions", title: "Terms & conditions" },
];

function headingId(heading: string) {
  return heading
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function PolicyLayout({
  title,
  description,
  sections,
  currentPath,
  lastUpdated,
}: {
  title: string;
  description: string;
  sections: PolicySection[];
  currentPath: string;
  lastUpdated?: string;
}) {
  const headingItems = sections.map((section) => ({
    id: headingId(section.heading),
    title: section.heading,
  }));

  return (
    <main className="policy-page page-shell" id="main-content">
      <header className="policy-hero">
        <p className="policy-kicker">Policies</p>
        <h1 className="policy-title">
          <span>{title}</span>
        </h1>
        {lastUpdated ? (
          <p className="policy-updated">Last updated {lastUpdated}</p>
        ) : null}
        <p className="policy-description">{description}</p>
        <p className="policy-draft-note" role="note">
          Draft for the Morrow concept storefront. Business identity,
          jurisdiction, contact details, and final operating policies must be
          confirmed before this page is used as a live customer policy.
        </p>
        <PolicyChips currentPath={currentPath} />
      </header>

      <div className="policy-reading-layout">
        <PolicyTOC articleId="policy-content" items={headingItems} />
        <article className="policy-article" id="policy-content">
          {sections.map((section) => (
            <PolicySectionView key={section.heading} section={section} />
          ))}
        </article>
      </div>
      <PolicyPager currentPath={currentPath} />
      <PolicyMotion />
      <BackToTop />
    </main>
  );
}

function PolicySectionView({ section }: { section: PolicySection }) {
  const id = headingId(section.heading);

  return (
    <section
      aria-labelledby={id}
      className="policy-section"
      data-policy-reveal
      id={`${id}-section`}
    >
      <h2 className="policy-section__heading" id={id}>
        <span aria-hidden="true" className="policy-section__bead" />
        <span>{section.heading}</span>
        <a
          aria-label={`Link to ${section.heading}`}
          className="policy-section__anchor"
          href={`#${id}`}
        >
          #
        </a>
      </h2>
      {section.paragraphs?.map((paragraph, index) => (
        <p key={`${section.heading}-paragraph-${index}`}>{paragraph}</p>
      ))}
      {section.items ? (
        <ul>
          {section.items.map((item, index) => (
            <li key={`${section.heading}-item-${index}`}>{item}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function PolicyPager({ currentPath }: { currentPath: string }) {
  const currentIndex = POLICY_PAGES.findIndex(
    (policy) => policy.href === currentPath,
  );
  const previous = currentIndex > 0 ? POLICY_PAGES[currentIndex - 1] : null;
  const next = POLICY_PAGES[currentIndex + 1] ?? null;

  return (
    <nav aria-label="Previous and next policies" className="policy-pager">
      {previous ? (
        <Link className="policy-pager__card is-previous" href={previous.href}>
          <span>Previous policy</span>
          <strong>{previous.title}</strong>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link className="policy-pager__card is-next" href={next.href}>
          <span>Next policy</span>
          <strong>{next.title}</strong>
        </Link>
      ) : null}
    </nav>
  );
}
