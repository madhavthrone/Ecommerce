export const SAMPLE_SHIPPING_POLICY = {
  deliveryChargePaise: 9900,
  freeShippingThresholdPaise: 99900,
} as const;

export const ORDER_RESERVATION_MINUTES = 15;
export const MAX_ORDER_TOTAL_PAISE = 2_000_000_000;

export function calculateShippingPaise(
  subtotalPaise: number,
  policy: { deliveryChargePaise: number; freeShippingThresholdPaise: number } = SAMPLE_SHIPPING_POLICY,
) {
  return subtotalPaise >= policy.freeShippingThresholdPaise
    ? 0
    : policy.deliveryChargePaise;
}
