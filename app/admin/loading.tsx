export default function AdminLoading() {
  return (
    <div aria-busy="true" className="admin-page">
      <p className="sr-only">Loading store management</p>
      <div aria-hidden="true" className="route-skeleton admin-route-skeleton">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
