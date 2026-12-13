import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { addressSchema } from "@/lib/order-validation";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const MAX_SAVED_ADDRESSES = 3;

type SavedAddress = {
  id: string;
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
};

class SavedAddressLimitError extends Error {}

export async function GET(request: Request) {
  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const records = await prisma.address.findMany({
    where: { userId: customer.userId },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });
  const addresses: SavedAddress[] = records.map((address) => ({
    id: address.id,
    name: address.name,
    phone: address.phone,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2,
    city: address.city,
    region: address.region,
    postalCode: address.postalCode,
    country: address.country,
  }));

  return NextResponse.json(
    { addresses },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const rate = consumeRateLimit(`addresses:${customer.userId}`, 12, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid address request." },
      { status: 400 },
    );
  }

  const parsed = addressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "Please correct the delivery address.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const address = parsed.data;
  const id = randomUUID();
  try {
    await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.findUnique({
        where: { id: customer.userId },
        select: { id: true },
      });
      if (!user) throw new SavedAddressLimitError();

      const count = await transaction.address.count({
        where: { userId: customer.userId },
      });
      if (count >= MAX_SAVED_ADDRESSES) {
        throw new SavedAddressLimitError();
      }

      await transaction.address.create({
        data: {
          id,
          userId: customer.userId,
          ...address,
        },
      });
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (!(error instanceof SavedAddressLimitError)) throw error;
    return NextResponse.json(
      {
        message: `You can save up to ${MAX_SAVED_ADDRESSES} delivery addresses.`,
      },
      { status: 409 },
    );
  }

  return NextResponse.json(
    { address: { id, ...address } },
    { status: 201 },
  );
}
