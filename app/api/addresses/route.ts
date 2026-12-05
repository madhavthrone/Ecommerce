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

  const addresses = await prisma.$queryRaw<SavedAddress[]>`
    SELECT "id", "name", "phone", "addressLine1", "addressLine2",
      "city", "region", "postalCode", "country"
    FROM "Address"
    WHERE "userId" = ${customer.userId}
    ORDER BY "createdAt" DESC, "id" ASC
  `;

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
      await transaction.$queryRaw`
        SELECT "id" FROM "user" WHERE "id" = ${customer.userId} FOR UPDATE
      `;
      const count = await transaction.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(*) AS "count"
        FROM "Address"
        WHERE "userId" = ${customer.userId}
      `;
      if (Number(count[0]?.count ?? 0) >= MAX_SAVED_ADDRESSES) {
        throw new SavedAddressLimitError();
      }

      await transaction.$executeRaw`
        INSERT INTO "Address" (
          "id", "userId", "name", "phone", "addressLine1", "addressLine2",
          "city", "region", "postalCode", "country", "createdAt", "updatedAt"
        ) VALUES (
          ${id}, ${customer.userId}, ${address.name}, ${address.phone},
          ${address.addressLine1}, ${address.addressLine2}, ${address.city},
          ${address.region}, ${address.postalCode}, ${address.country}, NOW(), NOW()
        )
      `;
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
