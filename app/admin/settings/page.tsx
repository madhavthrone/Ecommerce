import { StoreSettings } from "@/components/admin/store-settings";

export const metadata = {
  title: "Store settings",
  robots: { index: false, follow: false },
};

export default function StoreSettingsPage() {
  return <StoreSettings />;
}
