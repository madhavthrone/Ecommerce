import { NextResponse } from "next/server";
import { getRazorpayCheckoutConfig } from "@/lib/razorpay";
import { getStoreSettings } from "@/lib/store-settings";

export async function GET() {
  const config = getRazorpayCheckoutConfig();
  const settings = await getStoreSettings();
  return NextResponse.json(
    {
      configured: Boolean(config),
      codEnabled: settings.codEnabled,
      returnWindowDays: settings.returnWindowDays,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
