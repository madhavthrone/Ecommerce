import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";

type OrderRequestRow = {
  id: string;
  orderId: string;
  publicReference: string;
  customerName: string;
  customerEmail: string;
  kind: string;
  status: string;
  reason: string;
  message: string;
  createdAt: Date;
};

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  try {
    const requests = await prisma.$queryRaw<OrderRequestRow[]>`
      SELECT r."id", r."orderId", o."publicReference", o."customerName",
        o."customerEmail", r."kind", r."status", r."reason", r."message",
        r."createdAt"
      FROM "OrderServiceRequest" r
      JOIN "Order" o ON o."id" = r."orderId"
      WHERE r."status" = 'pending'
      ORDER BY r."createdAt" ASC
      LIMIT 100
    `;
    return NextResponse.json({ requests });
  } catch (error) {
    console.error("Admin order request fetch error:", error);
    return NextResponse.json(
      { message: "Could not load customer order requests." },
      { status: 500 },
    );
  }
}
