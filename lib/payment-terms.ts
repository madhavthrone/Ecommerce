export const COD_ADVANCE_PAISE = 7000;

export function paymentPlan(
  method: "cash_on_delivery" | "razorpay",
  settings: { codEnabled: boolean; codAdvanceEnabled: boolean },
  expectedAdvance: number = 0,
) {
  const isCod = method === "cash_on_delivery";
  if (isCod && !settings.codEnabled) return null;
  const codAdvancePaise = isCod && settings.codAdvanceEnabled ? COD_ADVANCE_PAISE : 0;
  // The client can acknowledge the current terms but cannot choose the amount.
  if (isCod && expectedAdvance !== codAdvancePaise) return null;
  const immediate = isCod && !codAdvancePaise;
  return {
    codAdvancePaise,
    status: immediate ? "confirmed" : "pending_payment",
    paymentStatus: immediate ? "cod_due" : "pending",
  };
}

type Terms = {
  paymentProvider: string;
  totalPaise: number;
  codAdvancePaise: number;
};

export function onlineAmount(order: Terms) {
  if (order.paymentProvider === "razorpay" && order.codAdvancePaise === 0) {
    return order.totalPaise;
  }
  if (
    order.paymentProvider === "cash_on_delivery" &&
    order.codAdvancePaise === COD_ADVANCE_PAISE &&
    order.totalPaise > COD_ADVANCE_PAISE
  ) return COD_ADVANCE_PAISE;
  return 0;
}

export function canStartPayment(order: Terms & {
  status: string;
  paymentStatus: string;
  inventoryExpiresAt: Date;
  razorpayPaymentId: string | null;
}, now = Date.now()) {
  return order.status === "pending_payment" && order.paymentStatus === "pending" &&
    !order.razorpayPaymentId && order.inventoryExpiresAt.getTime() > now && onlineAmount(order) > 0;
}

export function matchesCapture(order: Terms & { razorpayOrderId: string | null }, payment: {
  order_id: string;
  id: string;
  currency: string;
  status: string;
  amount: number;
}) {
  return Boolean(payment.id && payment.order_id) && payment.order_id === order.razorpayOrderId &&
    payment.status === "captured" && payment.currency === "INR" &&
    payment.amount > 0 && payment.amount === onlineAmount(order);
}
