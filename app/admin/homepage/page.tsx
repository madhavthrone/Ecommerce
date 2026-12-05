import { connection } from "next/server";
import { HomepageManager } from "@/components/admin/homepage-manager";
import { getAdminHomepageContent } from "@/lib/homepage-content";

export const metadata = {
  title: "Homepage content",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function AdminHomepagePage() {
  await connection();
  const { slides } = await getAdminHomepageContent();
  return <HomepageManager initialSlides={slides} />;
}
