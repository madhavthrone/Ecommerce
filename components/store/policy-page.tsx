export type PolicySection = {
  heading: string;
  paragraphs?: string[];
  items?: string[];
};

export function PolicyPage({
  title,
  description,
  sections,
}: {
  title: string;
  description: string;
  sections: PolicySection[];
}) {
  return (
    <main className="page-shell min-h-[60vh] py-12 md:py-20">
      <header className="mx-auto max-w-3xl border-b border-store-line pb-8 md:pb-10">
        <p className="section-kicker">Store information</p>
        <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-store-muted md:text-base">
          {description}
        </p>
        <p
          className="mt-6 border-l-2 border-store-accent bg-store-surface p-4 text-sm leading-6 text-store-muted"
          role="note"
        >
          Draft for the Morrow concept storefront. Business identity, jurisdiction,
          contact details, and final operating policies must be confirmed before
          this page is used as a live customer policy.
        </p>
      </header>
      <div className="mx-auto grid max-w-3xl gap-9 py-9 md:gap-10 md:py-12">
        {sections.map((section) => (
          <section className="grid gap-3" key={section.heading}>
            <h2 className="text-xl font-medium tracking-[-0.035em] md:text-2xl">
              {section.heading}
            </h2>
            {section.paragraphs?.map((paragraph, index) => (
              <p
                className="text-sm leading-7 text-store-muted md:text-base"
                key={`${section.heading}-paragraph-${index}`}
              >
                {paragraph}
              </p>
            ))}
            {section.items ? (
              <ul className="grid list-disc gap-2 pl-5 text-sm leading-7 text-store-muted md:text-base">
                {section.items.map((item, index) => (
                  <li key={`${section.heading}-item-${index}`}>{item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </main>
  );
}
