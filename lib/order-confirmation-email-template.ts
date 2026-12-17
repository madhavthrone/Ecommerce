export type OrderConfirmationEmailItem = {
  productName: string;
  quantity: number;
  lineTotalPaise: number;
  isFreeGift?: boolean;
};

export type OrderConfirmationEmailData = {
  publicReference: string;
  customerName: string;
  paymentProvider: string;
  codAdvancePaise?: number;
  paymentStatus: string;
  status: string;
  subtotalPaise: number;
  discountPaise?: number;
  couponCode?: string | null;
  couponPercent?: number | null;
  shippingPaise: number;
  totalPaise: number;
  addressLine1: string;
  addressLine2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  items: OrderConfirmationEmailItem[];
};

export type OrderConfirmationEmailMessage = {
  subject: string;
  html: string;
  text: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPrice(pricePaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(pricePaise / 100);
}

export function createOrderConfirmationEmailMessage(
  order: OrderConfirmationEmailData,
  siteOrigin: string,
): OrderConfirmationEmailMessage {
  const subject = `Order ${order.publicReference} — Tulsimalas`;
  const orderUrl = new URL(
    `/orders/${encodeURIComponent(order.publicReference)}`,
    siteOrigin,
  ).toString();
  const paymentNote =
    order.codAdvancePaise && order.paymentStatus === "cod_due"
      ? `Paid online ${formatPrice(order.codAdvancePaise)} · Due on delivery ${formatPrice(order.totalPaise - order.codAdvancePaise)}`
      : order.paymentStatus === "paid"
      ? "Payment confirmed"
      : order.paymentProvider === "cash_on_delivery"
        ? "Cash on delivery — payment is due when your order arrives."
        : "Online payment is awaiting confirmation.";
  const orderNote =
    order.status === "payment_review"
      ? "We received your payment and are reviewing the order status."
      : order.paymentProvider === "cash_on_delivery"
        ? "Your order is confirmed. Please pay the balance on delivery."
        : "Your payment is confirmed and your order has been placed.";
  const addressLines = [
    order.addressLine1,
    order.addressLine2,
    `${order.city}, ${order.region} ${order.postalCode}`,
    order.country,
  ].filter(Boolean);
  const textItems = order.items.map(
    (item) =>
      `${item.productName} × ${item.quantity}${item.isFreeGift ? " — Free gift" : ` — ${formatPrice(item.lineTotalPaise)}`}`,
  );
  const text = [
    "TULSIMALAS",
    "",
    `Hello ${order.customerName},`,
    orderNote,
    "",
    `Order reference: ${order.publicReference}`,
    `Payment: ${paymentNote}`,
    "Expected delivery: 7–10 working days.",
    "",
    "ORDER SUMMARY",
    ...textItems,
    `Subtotal: ${formatPrice(order.subtotalPaise)}`,
    ...(order.discountPaise && order.discountPaise > 0
      ? [`${order.couponCode ?? "Coupon"} discount: −${formatPrice(order.discountPaise)}`]
      : []),
    `Delivery: ${order.shippingPaise ? formatPrice(order.shippingPaise) : "Free"}`,
    `Total: ${formatPrice(order.totalPaise)}`,
    "",
    "DELIVERY ADDRESS",
    ...addressLines,
    "",
    `View your order: ${orderUrl}`,
    "",
    "Thank you for choosing Tulsimalas.",
  ].join("\n");
  const safeName = escapeHtml(order.customerName);
  const safeReference = escapeHtml(order.publicReference);
  const safePaymentNote = escapeHtml(paymentNote);
  const safeOrderNote = escapeHtml(orderNote);
  const safeAddress = addressLines
    .map(
      (line) =>
        `<tr><td style="padding:2px 0;color:#555a52;font-size:13px;line-height:1.6;">${escapeHtml(line)}</td></tr>`,
    )
    .join("");
  const itemRows = order.items
    .map(
      (item) => `<tr>
        <td style="padding:12px 0;border-bottom:1px solid #e7e8e1;color:#30352e;font-size:14px;line-height:1.5;">
          ${escapeHtml(item.productName)} <span style="color:#777a72;">× ${item.quantity}${item.isFreeGift ? " · Free gift" : ""}</span>
        </td>
        <td align="right" style="padding:12px 0;border-bottom:1px solid #e7e8e1;color:#30352e;font-size:14px;white-space:nowrap;">
          ${item.isFreeGift ? "Free" : formatPrice(item.lineTotalPaise)}
        </td>
      </tr>`,
    )
    .join("");

  return {
    subject,
    text,
    html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f2f1eb;font-family:Arial,Helvetica,sans-serif;color:#20231f;">
    <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%;background-color:#f2f1eb;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="600" border="0" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;border:1px solid #e3e4dc;background-color:#ffffff;">
            <tr>
              <td style="padding:22px 30px;background-color:#203d34;">
                <p style="margin:0;color:#ffffff;font-size:19px;font-weight:700;letter-spacing:0.14em;">TULSIMALAS<span style="color:#b8c5b3;">.</span></p>
              </td>
            </tr>
            <tr>
              <td style="padding:34px 30px 22px;">
                <p style="margin:0 0 12px;color:#687461;font-size:11px;font-weight:700;letter-spacing:0.16em;">ORDER UPDATE</p>
                <h1 style="margin:0 0 14px;color:#20231f;font-size:27px;font-weight:600;line-height:1.25;">Your order is placed.</h1>
                <p style="margin:0 0 18px;color:#555a52;font-size:15px;line-height:1.7;">Hello ${safeName}, ${safeOrderNote}</p>
                <p style="margin:0;color:#777a72;font-size:12px;line-height:1.6;">ORDER REFERENCE<br><strong style="color:#26382f;font-size:14px;letter-spacing:0.06em;">${safeReference}</strong></p>
              </td>
            </tr>
            <tr>
              <td style="padding:0 30px 22px;">
                <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%;border:1px solid #e2e7dd;background-color:#f4f6f1;">
                  <tr><td style="padding:14px 16px;color:#344b39;font-size:13px;line-height:1.6;"><strong>Payment</strong><br>${safePaymentNote}</td></tr>
                  <tr><td style="padding:0 16px 14px;color:#555a52;font-size:13px;line-height:1.6;">Expected delivery: 7–10 working days.</td></tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:4px 30px 26px;">
                <h2 style="margin:0 0 8px;color:#20231f;font-size:16px;font-weight:600;">Order summary</h2>
                <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%;">${itemRows}
                  <tr><td style="padding:12px 0 4px;color:#555a52;font-size:13px;">Subtotal</td><td align="right" style="padding:12px 0 4px;color:#555a52;font-size:13px;">${formatPrice(order.subtotalPaise)}</td></tr>
                  ${order.discountPaise && order.discountPaise > 0 ? `<tr><td style="padding:4px 0;color:#344b39;font-size:13px;">${escapeHtml(order.couponCode ?? "Coupon")} (${order.couponPercent ?? ""}% off)</td><td align="right" style="padding:4px 0;color:#344b39;font-size:13px;">−${formatPrice(order.discountPaise)}</td></tr>` : ""}
                  <tr><td style="padding:4px 0;color:#555a52;font-size:13px;">Delivery</td><td align="right" style="padding:4px 0;color:#555a52;font-size:13px;">${order.shippingPaise ? formatPrice(order.shippingPaise) : "Free"}</td></tr>
                  <tr><td style="padding:12px 0;border-top:1px solid #dfe2d9;color:#203d34;font-size:15px;font-weight:700;">Total</td><td align="right" style="padding:12px 0;border-top:1px solid #dfe2d9;color:#203d34;font-size:15px;font-weight:700;">${formatPrice(order.totalPaise)}</td></tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 30px;background-color:#fafaf7;border-top:1px solid #e7e8e1;">
                <h2 style="margin:0 0 8px;color:#20231f;font-size:15px;font-weight:600;">Delivering to</h2>
                <table role="presentation" border="0" cellspacing="0" cellpadding="0">${safeAddress}</table>
                <table role="presentation" border="0" cellspacing="0" cellpadding="0" style="margin-top:20px;">
                  <tr><td align="center" style="border-radius:4px;background-color:#203d34;">
                    <a href="${escapeHtml(orderUrl)}" style="display:inline-block;padding:13px 22px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">View order status</a>
                  </td></tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 30px;border-top:1px solid #e7e8e1;">
                <p style="margin:0;color:#777a72;font-size:12px;line-height:1.6;">Thank you for choosing Tulsimalas.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
}
