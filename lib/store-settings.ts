import { prisma } from "@/lib/prisma";
import { SAMPLE_SHIPPING_POLICY } from "@/lib/shipping";

export const DEFAULT_RETURN_WINDOW_DAYS = 7;
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

type StoreSettingRow = { key: string; value: unknown };

export async function getStoreSettings() {
  let rows: StoreSettingRow[] = [];

  try {
    rows = await prisma.storeSetting.findMany({
      where: {
        key: {
          in: [
            "codEnabled",
            "returnWindowDays",
            "lowStockThreshold",
            "showOutOfStockProducts",
            "deliveryChargePaise",
            "freeShippingThresholdPaise",
          ],
        },
      },
      select: { key: true, value: true },
    });
  } catch {
    // Public pages and sample catalogue fallback to the existing demo defaults
    // while database connectivity is unavailable.
  }
  const settings = new Map(rows.map(({ key, value }) => [key, value]));
  const returnDays = settings.get("returnWindowDays");
  const lowStockThreshold = settings.get("lowStockThreshold");
  const deliveryChargePaise = settings.get("deliveryChargePaise");
  const freeShippingThresholdPaise = settings.get("freeShippingThresholdPaise");

  return {
    codEnabled: settings.get("codEnabled") === true,
    returnWindowDays:
      typeof returnDays === "number" &&
      Number.isInteger(returnDays) &&
      returnDays >= 1 &&
      returnDays <= 30
        ? returnDays
        : DEFAULT_RETURN_WINDOW_DAYS,
    lowStockThreshold:
      typeof lowStockThreshold === "number" && Number.isInteger(lowStockThreshold) && lowStockThreshold >= 1 && lowStockThreshold <= 100
        ? lowStockThreshold
        : DEFAULT_LOW_STOCK_THRESHOLD,
    showOutOfStockProducts: settings.get("showOutOfStockProducts") !== false,
    deliveryChargePaise:
      typeof deliveryChargePaise === "number" && Number.isInteger(deliveryChargePaise) && deliveryChargePaise >= 0 && deliveryChargePaise <= 100_000_000
        ? deliveryChargePaise
        : SAMPLE_SHIPPING_POLICY.deliveryChargePaise,
    freeShippingThresholdPaise:
      typeof freeShippingThresholdPaise === "number" && Number.isInteger(freeShippingThresholdPaise) && freeShippingThresholdPaise >= 0 && freeShippingThresholdPaise <= 100_000_000
        ? freeShippingThresholdPaise
        : SAMPLE_SHIPPING_POLICY.freeShippingThresholdPaise,
  };
}

export async function getCodEnabled() {
  return (await getStoreSettings()).codEnabled;
}
