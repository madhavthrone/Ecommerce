import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { formatZodFieldErrors } from "@/lib/admin-validation";
import { expirePendingPaymentOrder } from "@/lib/order-lifecycle";
import { createOrderSchema } from "@/lib/order-validation";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/store-settings";
import {
  calculateShippingPaise,
  MAX_ORDER_TOTAL_PAISE,
  ORDER_RESERVATION_MINUTES,
} from "@/lib/shipping";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  getRazorpayCheckoutConfig,
  RAZORPAY_MIN_AMOUNT_PAISE,
} from "@/lib/razorpay";

type OrderSummary = {
  publicReference: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string;
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  inventoryExpiresAt: Date;
};

type OrderListRow = {
  id: string;
  publicReference: string;
  status: string;
  paymentStatus: string;
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  createdAt: Date;
};

type OrderItemListRow = {
  orderId: string;
  productName: string;
  productSlug: string;
  imageUrl: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
};

type ProductSnapshot = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  pricePaise: number;
  stock: number;
  imageUrl: string;
};

class OrderConflictError extends Error {}

export async function GET(request: Request) {
  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const orders = await prisma.$queryRaw<OrderListRow[]>`
    SELECT "id", "publicReference", "status", "paymentStatus", "subtotalPaise",
      "shippingPaise", "totalPaise", "createdAt"
    FROM "Order"
    WHERE "userId" = ${customer.userId}
    ORDER BY "createdAt" DESC
  `;
  const pendingOrders = orders.filter(
    (order) => order.status === "pending_payment",
  );
  await Promise.all(
    pendingOrders.map(async (order) => {
      const current = await expirePendingPaymentOrder(
        order.publicReference,
        customer.userId,
      );
      if (!current) return;
      order.status = current.status;
      order.paymentStatus = current.paymentStatus;
    }),
  );
  const orderIds = orders.map((order) => order.id);
  const items = orderIds.length
    ? await prisma.$queryRaw<OrderItemListRow[]>`
        SELECT "orderId", "productName", "productSlug", "imageUrl",
          "unitPricePaise", "quantity", "lineTotalPaise"
        FROM "OrderItem"
        WHERE "orderId" IN (${Prisma.join(orderIds)})
        ORDER BY "createdAt" ASC, "id" ASC
      `
    : [];
  const itemsByOrderId = new Map<string, Omit<OrderItemListRow, "orderId">[]>();
  for (const { orderId, ...item } of items) {
    const orderItems = itemsByOrderId.get(orderId) ?? [];
    orderItems.push(item);
    itemsByOrderId.set(orderId, orderItems);
  }

  return NextResponse.json({
    orders: orders.map(({ id, ...order }) => ({
      ...order,
      items: itemsByOrderId.get(id) ?? [],
    })),
  });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;
  const rate = consumeRateLimit(`order-create:${customer.userId}`, 5, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { message: "Too many order attempts. Please wait a moment and retry." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid checkout request." },
      { status: 400 },
    );
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "Check your delivery details and cart quantities.",
        fieldErrors: formatZodFieldErrors(parsed.error),
      },
      { status: 400 },
    );
  }
  if (
    parsed.data.paymentMethod === "razorpay" &&
    !getRazorpayCheckoutConfig()
  ) {
    return NextResponse.json(
      { message: "Online payment is not currently configured." },
      { status: 503 },
    );
  }

  const quantities = new Map<string, number>();
  for (const item of parsed.data.items) {
    const quantity = (quantities.get(item.productId) ?? 0) + item.quantity;
    if (quantity > 10) {
      return NextResponse.json(
        { message: "Choose no more than 10 of each product." },
        { status: 400 },
      );
    }
    quantities.set(item.productId, quantity);
  }
  const productIds = [...quantities.keys()];

  try {
    const storeSettings = await getStoreSettings();
    const shippingPolicy = {
      deliveryChargePaise: storeSettings.deliveryChargePaise,
      freeShippingThresholdPaise: storeSettings.freeShippingThresholdPaise,
    };
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.$queryRaw<OrderSummary[]>`
        SELECT "publicReference", "status", "paymentStatus", "paymentProvider", "subtotalPaise",
          "shippingPaise", "totalPaise", "inventoryExpiresAt"
        FROM "Order"
        WHERE "userId" = ${customer.userId}
          AND "idempotencyKey" = ${parsed.data.idempotencyKey}
        LIMIT 1
      `;
      if (existing[0]) return { order: existing[0], reused: true };

      if (parsed.data.paymentMethod === "cash_on_delivery") {
        const codSettings = await tx.$queryRaw<Array<{ value: unknown }>>`
          SELECT "value" FROM "StoreSetting" WHERE "key" = 'codEnabled' LIMIT 1
        `;
        if (codSettings[0]?.value !== true) {
          throw new OrderConflictError("Cash on delivery is currently unavailable.");
        }
      }

      const expiredOrders = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "Order"
        WHERE "status" = 'pending_payment'
          AND "paymentProvider" = 'razorpay'
          AND "inventoryExpiresAt" <= NOW()
        ORDER BY "inventoryExpiresAt"
        LIMIT 100
        FOR UPDATE SKIP LOCKED
      `;
      for (const expired of expiredOrders) {
        const marked = await tx.$queryRaw<Array<{ id: string }>>`
          UPDATE "Order"
          SET "status" = 'cancelled', "paymentStatus" = 'expired', "updatedAt" = NOW()
          WHERE "id" = ${expired.id}
            AND "status" = 'pending_payment'
            AND "paymentProvider" = 'razorpay'
            AND "inventoryExpiresAt" <= NOW()
          RETURNING "id"
        `;
        if (!marked.length) continue;

        const expiredItems = await tx.$queryRaw<Array<{ productId: string; quantity: number }>>`
          SELECT "productId", "quantity"
          FROM "OrderItem"
          WHERE "orderId" = ${expired.id} AND "productId" IS NOT NULL
          ORDER BY "productId" ASC
        `;
        for (const item of expiredItems) {
          await tx.$executeRaw`
            UPDATE "Product" SET "stock" = "stock" + ${item.quantity}
            WHERE "id" = ${item.productId}
          `;
        }
      }

      const products = await tx.$queryRaw<ProductSnapshot[]>`
        SELECT p."id", p."name", p."slug", p."sku", p."pricePaise", p."stock",
          COALESCE((
            SELECT pi."url" FROM "ProductImage" pi
            WHERE pi."productId" = p."id"
            ORDER BY pi."position" ASC
            LIMIT 1
          ), '') AS "imageUrl"
        FROM "Product" p
        INNER JOIN "Category" c ON c."id" = p."categoryId" AND c."isActive" = true
        WHERE p."id" IN (${Prisma.join(productIds)})
          AND p."isActive" = true
        ORDER BY p."id"
        FOR UPDATE OF p
      `;
      if (products.length !== productIds.length) {
        throw new OrderConflictError("One or more products are no longer available.");
      }

      const duplicateAfterLock = await tx.$queryRaw<OrderSummary[]>`
        SELECT "publicReference", "status", "paymentStatus", "paymentProvider", "subtotalPaise",
          "shippingPaise", "totalPaise", "inventoryExpiresAt"
        FROM "Order"
        WHERE "userId" = ${customer.userId}
          AND "idempotencyKey" = ${parsed.data.idempotencyKey}
        LIMIT 1
      `;
      if (duplicateAfterLock[0]) {
        return { order: duplicateAfterLock[0], reused: true };
      }

      let subtotalPaise = 0;
      const orderItems = products.map((product) => {
        const quantity = quantities.get(product.id)!;
        if (product.stock < quantity) {
          throw new OrderConflictError(
            `${product.name} does not have enough stock for this quantity.`,
          );
        }
        const lineTotalPaise = product.pricePaise * quantity;
        subtotalPaise += lineTotalPaise;
        return { ...product, quantity, lineTotalPaise };
      });
      const shippingPaise = calculateShippingPaise(subtotalPaise, shippingPolicy);
      const totalPaise = subtotalPaise + shippingPaise;
      if (
        parsed.data.paymentMethod === "razorpay" &&
        totalPaise < RAZORPAY_MIN_AMOUNT_PAISE
      ) {
        throw new OrderConflictError(
          "Razorpay requires a minimum order total of ₹1.00.",
        );
      }
      if (totalPaise > MAX_ORDER_TOTAL_PAISE) {
        throw new OrderConflictError("This cart exceeds the maximum order value.");
      }
      const id = randomUUID();
      const publicReference = randomUUID();
      const inventoryExpiresAt = new Date(
        Date.now() + ORDER_RESERVATION_MINUTES * 60 * 1000,
      );
      const address = parsed.data.address;
      const initialStatus =
        parsed.data.paymentMethod === "cash_on_delivery"
          ? "confirmed"
          : "pending_payment";
      const initialPaymentStatus =
        parsed.data.paymentMethod === "cash_on_delivery" ? "cod_due" : "pending";

      const inserted = await tx.$queryRaw<OrderSummary[]>`
        INSERT INTO "Order" (
          "id", "publicReference", "idempotencyKey", "userId",
          "status", "paymentStatus", "paymentProvider",
          "customerName", "customerEmail", "customerPhone",
          "addressLine1", "addressLine2", "city", "region", "postalCode", "country",
          "subtotalPaise", "shippingPaise", "totalPaise", "inventoryExpiresAt",
          "createdAt", "updatedAt"
        ) VALUES (
          ${id}, ${publicReference}, ${parsed.data.idempotencyKey}, ${customer.userId},
          ${initialStatus}, ${initialPaymentStatus},
          ${parsed.data.paymentMethod},
          ${address.name}, ${customer.email}, ${address.phone.replace(/\D/g, "")},
          ${address.addressLine1}, ${address.addressLine2}, ${address.city},
          ${address.region}, ${address.postalCode}, ${address.country},
          ${subtotalPaise}, ${shippingPaise}, ${totalPaise}, ${inventoryExpiresAt},
          NOW(), NOW()
        )
        ON CONFLICT ("userId", "idempotencyKey") DO NOTHING
        RETURNING "publicReference", "status", "paymentStatus", "paymentProvider", "subtotalPaise",
          "shippingPaise", "totalPaise", "inventoryExpiresAt"
      `;
      if (!inserted[0]) {
        const duplicate = await tx.$queryRaw<OrderSummary[]>`
          SELECT "publicReference", "status", "paymentStatus", "paymentProvider", "subtotalPaise",
            "shippingPaise", "totalPaise", "inventoryExpiresAt"
          FROM "Order"
          WHERE "userId" = ${customer.userId}
            AND "idempotencyKey" = ${parsed.data.idempotencyKey}
          LIMIT 1
        `;
        if (!duplicate[0]) throw new Error("Could not retrieve the existing order.");
        return { order: duplicate[0], reused: true };
      }

      for (const item of orderItems) {
        const reserved = await tx.$queryRaw<Array<{ id: string }>>`
          UPDATE "Product"
          SET "stock" = "stock" - ${item.quantity}, "updatedAt" = NOW()
          WHERE "id" = ${item.id}
            AND "isActive" = true
            AND "stock" >= ${item.quantity}
          RETURNING "id"
        `;
        if (!reserved.length) {
          throw new OrderConflictError(
            `${item.name} just became unavailable. Review your cart and try again.`,
          );
        }

        await tx.$executeRaw`
          INSERT INTO "OrderItem" (
            "id", "orderId", "productId", "productName", "productSku",
            "productSlug", "imageUrl", "unitPricePaise", "quantity",
            "lineTotalPaise", "createdAt"
          ) VALUES (
            ${randomUUID()}, ${id}, ${item.id}, ${item.name}, ${item.sku},
            ${item.slug}, ${item.imageUrl}, ${item.pricePaise}, ${item.quantity},
            ${item.lineTotalPaise}, NOW()
          )
        `;
      }

      return { order: inserted[0], reused: false };
    });

    return NextResponse.json(
      {
        order: result.order,
        reused: result.reused,
        shippingPolicy: {
          isSample: true,
          reminder: "Replace sample delivery charges before launch.",
          ...shippingPolicy,
        },
        inventoryReservationMinutes: ORDER_RESERVATION_MINUTES,
      },
      { status: result.reused ? 200 : 201 },
    );
  } catch (error) {
    if (error instanceof OrderConflictError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    console.error("Order creation error:", error);
    return NextResponse.json(
      { message: "Could not create your order right now. Please try again." },
      { status: 500 },
    );
  }
}
