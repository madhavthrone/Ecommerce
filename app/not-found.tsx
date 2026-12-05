import { StatusPanel } from "@/components/store/status-panel";

export default function NotFound() {
  return (
    <main className="page-shell route-state-page">
      <StatusPanel
        action={{ href: "/", label: "Go to storefront" }}
        className="not-found-panel"
        description="The link may be out of date, or the page may have moved. Browse the storefront or search for a product instead."
        headingLevel="h1"
        kicker="404 · Page not found"
        secondaryAction={{ href: "/search", label: "Search catalogue" }}
        title="This page isn’t here"
      />
    </main>
  );
}
