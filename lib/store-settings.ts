import { prisma } from "@/lib/prisma";
import { SAMPLE_SHIPPING_POLICY } from "@/lib/shipping";

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

type StoreSettingRow = { key: string; value: unknown };

export async function getStoreSettings(database?: Pick<typeof prisma, "storeSetting">) {
  let rows: StoreSettingRow[] = [];

  try {
    rows = await (database ?? prisma).storeSetting.findMany({
      where: {
        key: {
          in: [
            "codEnabled",
            "codAdvanceEnabled",
            "lowStockThreshold",
            "showOutOfStockProducts",
            "deliveryChargePaise",
            "freeShippingThresholdPaise",
          ],
        },
      },
      select: { key: true, value: true },
    });
  } catch (error) {
    if (database) throw error;
    // Public pages and sample catalogue fallback to the existing demo defaults
    // while database connectivity is unavailable.
  }
  const settings = new Map(rows.map(({ key, value }) => [key, value]));
  const lowStockThreshold = settings.get("lowStockThreshold");
  const deliveryChargePaise = settings.get("deliveryChargePaise");
  const freeShippingThresholdPaise = settings.get("freeShippingThresholdPaise");

  return {
    codAdvanceEnabled: settings.get("codAdvanceEnabled") !== false,
    codEnabled: settings.get("codEnabled") === true,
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
