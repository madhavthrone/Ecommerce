import { useId } from "react";
import Link from "next/link";

export function StatusPanel({
  kicker,
  title,
  description,
  action,
  secondaryAction,
  className = "",
  headingLevel = "h2",
}: {
  kicker?: string;
  title: string;
  description: string;
  action?: { href: string; label: string };
  secondaryAction?: { href: string; label: string };
  className?: string;
  headingLevel?: "h1" | "h2";
}) {
  const titleId = useId();
  const Heading = headingLevel;

  return (
    <section
      aria-labelledby={titleId}
      className={`status-panel ${className}`.trim()}
    >
      {kicker ? <p className="section-kicker">{kicker}</p> : null}
      <Heading id={titleId}>{title}</Heading>
      <p>{description}</p>
      {action || secondaryAction ? (
        <div className="status-panel__actions">
          {action ? (
            <Link className="status-panel__action" href={action.href}>
              {action.label}
            </Link>
          ) : null}
          {secondaryAction ? (
            <Link
              className="status-panel__action is-secondary"
              href={secondaryAction.href}
            >
              {secondaryAction.label}
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
