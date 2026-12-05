import { StatusPanel } from "@/components/store/status-panel";

export default function AdminNotFound() {
  return (
    <div className="admin-page">
      <StatusPanel
        action={{ href: "/admin", label: "Back to overview" }}
        description="The admin page may have moved, or the address may be incorrect."
        headingLevel="h1"
        kicker="404 · Store management"
        title="This admin page isn’t here"
      />
    </div>
  );
}
