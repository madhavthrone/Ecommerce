export const adminAttentionOrderWhere = {
  status: { in: ["paid", "confirmed", "processing", "payment_review"] },
};

export const adminPendingReviewWhere = { status: "pending" };

export const adminPendingServiceRequestWhere = { status: "pending" };
