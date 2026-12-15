import { CouponManager } from "@/components/admin/coupon-manager";

export const metadata = {
  title: "Coupons",
  robots: { index: false, follow: false },
};

export default function CouponsPage() {
  return <CouponManager />;
}
