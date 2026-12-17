import { NextResponse } from "next/server";
import { getRazorpayCheckoutConfig } from "@/lib/razorpay";
import { getStoreSettings } from "@/lib/store-settings";

export async function GET() {
  const config = getRazorpayCheckoutConfig();
  const settings = await getStoreSettings();
  const keyId = config?.keyId ?? null;
  return NextResponse.json(
    {
      configured: Boolean(config),
      mode: keyId?.startsWith("rzp_live_")
        ? "live"
        : keyId?.startsWith("rzp_test_")
          ? "test"
          : null,
      codEnabled: settings.codEnabled && (!settings.codAdvanceEnabled || Boolean(config)),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
