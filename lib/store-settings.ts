import { prisma } from "@/lib/prisma";

export const DEFAULT_RETURN_WINDOW_DAYS = 7;

type StoreSettingRow = { key: string; value: unknown };

export async function getStoreSettings() {
  const rows = await prisma.$queryRaw<StoreSettingRow[]>`
    SELECT "key", "value"
    FROM "StoreSetting"
    WHERE "key" IN ('codEnabled', 'returnWindowDays')
  `;
  const settings = new Map(rows.map(({ key, value }) => [key, value]));
  const returnDays = settings.get("returnWindowDays");

  return {
    codEnabled: settings.get("codEnabled") === true,
    returnWindowDays:
      typeof returnDays === "number" &&
      Number.isInteger(returnDays) &&
      returnDays >= 1 &&
      returnDays <= 30
        ? returnDays
        : DEFAULT_RETURN_WINDOW_DAYS,
  };
}

export async function getCodEnabled() {
  return (await getStoreSettings()).codEnabled;
}
