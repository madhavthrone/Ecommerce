"use client";

const progressSteps = [
  { id: "placed", label: "Placed" },
  { id: "processing", label: "Processing" },
  { id: "fulfilled", label: "Fulfilled" },
] as const;

export function readableOrderStatus(value: string) {
  return value.replaceAll("_", " ");
}

function progressIndex(status: string) {
  if (status === "fulfilled") return progressSteps.length;
  if (status === "processing") return 1;
  if (
    status === "paid" ||
    status === "confirmed" ||
    status === "payment_review"
  ) {
    return 0;
  }
  return -1;
}

export function OrderStatusBeads({ status }: { status: string }) {
  const active = progressIndex(status);
  const offPath = active < 0;

  return (
    <ol
      aria-label={`Order progress: ${readableOrderStatus(status)}`}
      className={`order-thread__progress${offPath ? " is-muted" : ""}`}
    >
      {progressSteps.map((step, index) => {
        const state = offPath
          ? "upcoming"
          : index < active
            ? "done"
            : index === active
              ? "current"
              : "upcoming";
        return (
          <li className={`order-thread__step is-${state}`} key={step.id}>
            <span aria-hidden="true" className="order-thread__step-bead" />
            <span>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
