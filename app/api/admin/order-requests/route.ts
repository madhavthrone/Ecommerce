import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  try {
    const requests = await prisma.orderServiceRequest.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: {
        id: true,
        orderId: true,
        kind: true,
        status: true,
        reason: true,
        message: true,
        createdAt: true,
        order: {
          select: {
            publicReference: true,
            customerName: true,
            customerEmail: true,
          },
        },
      },
    });
    const mapped = requests.map((request) => ({
      id: request.id,
      orderId: request.orderId,
      publicReference: request.order.publicReference,
      customerName: request.order.customerName,
      customerEmail: request.order.customerEmail,
      kind: request.kind,
      status: request.status,
      reason: request.reason,
      message: request.message,
      createdAt: request.createdAt,
    }));
    return NextResponse.json({ requests: mapped });
  } catch (error) {
    console.error("Admin order request fetch error:", error);
    return NextResponse.json(
      { message: "Could not load customer order requests." },
      { status: 500 },
    );
  }
}
