import { NextResponse } from "next/server";
import { requireAdmin, requireSameOrigin, isUniqueConstraintError } from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import { couponInputSchema } from "@/lib/coupon-validation";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;
  const rate = consumeRateLimit(`admin-coupons:${admin.userId}`, 30, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const { id } = await params;
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ message: "Invalid coupon update." }, { status: 400 });
  }
  const parsed = couponInputSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Enter a valid code, discount, and minimum spend." }, { status: 400 });
  try {
    if (parsed.data.benefitType === "free_gift") {
      const gift = await prisma.product.findFirst({ where: { id: parsed.data.giftProductId!, isActive: true, category: { isActive: true } }, select: { id: true } });
      if (!gift) return NextResponse.json({ message: "Choose a product in an active category for the free gift." }, { status: 400 });
    }
    const coupon = await prisma.coupon.update({ where: { id }, data: parsed.data, include: { giftProduct: { select: { id: true, name: true, pricePaise: true } } } });
    recordAdminAudit({ adminUserId: admin.userId, action: "update_coupon", resourceType: "coupon", resourceId: coupon.id, metadata: { code: coupon.code, discountPercent: coupon.discountPercent, minimumSubtotalPaise: coupon.minimumSubtotalPaise, isActive: coupon.isActive } });
    return NextResponse.json({ coupon });
  } catch (error) {
    if (isUniqueConstraintError(error)) return NextResponse.json({ message: "That coupon code already exists." }, { status: 409 });
    console.error("Admin update coupon error:", error);
    return NextResponse.json({ message: "Could not update coupon right now." }, { status: 500 });
  }
}
