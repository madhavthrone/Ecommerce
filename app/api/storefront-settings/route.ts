import { NextResponse } from "next/server";
import { getStoreSettings } from "@/lib/store-settings";

export async function GET() {
  const settings = await getStoreSettings();
  return NextResponse.json({
    shipping: {
      deliveryChargePaise: settings.deliveryChargePaise,
      freeShippingThresholdPaise: settings.freeShippingThresholdPaise,
    },
  }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60" } });
}
