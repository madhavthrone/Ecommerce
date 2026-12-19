export const PRODUCT_GST_RATES = [0, 3, 5, 18] as const;

export type ProductGstRate = (typeof PRODUCT_GST_RATES)[number];

export function isProductGstRate(value: number): value is ProductGstRate {
  return PRODUCT_GST_RATES.some((rate) => rate === value);
}

export function calculateInclusiveGst(
  grossPaise: number,
  ratePercent: number,
) {
  if (!Number.isSafeInteger(grossPaise) || grossPaise < 0) {
    throw new RangeError("Gross amount must be a non-negative whole number of paise.");
  }
  if (!isProductGstRate(ratePercent)) {
    throw new RangeError("GST rate is not supported.");
  }
  const gstPaise =
    ratePercent === 0
      ? 0
      : Math.round((grossPaise * ratePercent) / (100 + ratePercent));

  return {
    taxableValuePaise: grossPaise - gstPaise,
    gstPaise,
  };
}

export function allocateDiscountPaise(
  lineTotalsPaise: number[],
  discountPaise: number,
) {
  const subtotalPaise = lineTotalsPaise.reduce((total, value) => total + value, 0);
  if (discountPaise <= 0 || subtotalPaise === 0) {
    return lineTotalsPaise.map(() => 0);
  }
  if (discountPaise > subtotalPaise) {
    throw new RangeError("Discount cannot exceed the item subtotal.");
  }

  const shares = lineTotalsPaise.map((lineTotalPaise, index) => {
    const numerator = discountPaise * lineTotalPaise;
    return {
      index,
      paise: Math.floor(numerator / subtotalPaise),
      remainder: numerator % subtotalPaise,
    };
  });
  let unallocated = discountPaise - shares.reduce((total, share) => total + share.paise, 0);

  for (const share of [...shares].sort(
    (left, right) => right.remainder - left.remainder || left.index - right.index,
  )) {
    if (unallocated === 0) break;
    shares[share.index].paise += 1;
    unallocated -= 1;
  }

  return shares.map((share) => share.paise);
}
