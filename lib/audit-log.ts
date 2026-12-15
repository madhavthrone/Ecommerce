export type AdminAuditEntry = {
  adminUserId: string;
  action: string;
  resourceType:
    | "product"
    | "category"
    | "order"
    | "order_service_request"
    | "upload"
    | "product_review"
    | "user"
    | "store_setting"
    | "homepage_carousel"
    | "coupon";
  resourceId: string;
  metadata?: Record<string, string | number | boolean | null>;
};

/**
 * Emits structured JSON audit records for admin mutations without logging PII or secrets.
 */
export function recordAdminAudit(entry: AdminAuditEntry) {
  try {
    console.info(
      JSON.stringify({
        type: "admin_audit",
        timestamp: new Date().toISOString(),
        ...entry,
      }),
    );
  } catch {
    // Audit logging must not break primary mutation handling.
  }
}
