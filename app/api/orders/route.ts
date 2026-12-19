import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { formatZodFieldErrors } from "@/lib/admin-validation";
import { scheduleOrderConfirmationEmail } from "@/lib/order-confirmation-email";
import { expirePendingPaymentOrder } from "@/lib/order-lifecycle";
import { createOrderSchema } from "@/lib/order-validation";
import { prisma } from "@/lib/prisma";
import { paymentPlan } from "@/lib/payment-terms";
import { getStoreSettings } from "@/lib/store-settings";
import {
  calculateShippingPaise,
  MAX_ORDER_TOTAL_PAISE,
  ORDER_RESERVATION_MINUTES,
} from "@/lib/shipping";
import { consumeRateLimit } from "@/lib/rate-limit";
import { calculateCouponDiscountPaise } from "@/lib/coupons";
import {
  allocateDiscountPaise,
  calculateInclusiveGst,
} from "@/lib/product-tax";
import {
  getRazorpayCheckoutConfig,
  RAZORPAY_MIN_AMOUNT_PAISE,
} from "@/lib/razorpay";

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
  gstRatePercent: number;
  hsnCode: string;
  pricePaise: number;
  stock: number;
  imageUrl: string;
};

type OrderLineSnapshot = Omit<ProductSnapshot, "id"> & { id: string | null; quantity: number; lineTotalPaise: number };

class OrderConflictError extends Error {}

export async function GET(request: Request) {
  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const orders = await prisma.order.findMany({
    where: { userId: customer.userId, isDeleted: false },
    orderBy: { createdAt: "desc" },
  });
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
    ? await prisma.orderItem.findMany({
        where: { orderId: { in: orderIds } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          orderId: true,
          productName: true,
          productSlug: true,
          imageUrl: true,
          unitPricePaise: true,
          quantity: true,
          lineTotalPaise: true,
        },
      })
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
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: {
          userId_idempotencyKey: {
            userId: customer.userId,
            idempotencyKey: parsed.data.idempotencyKey,
          },
        },
      });
      if (existing) return { order: existing, reused: true, emailItems: [] };

      const settings = await getStoreSettings(tx);
      const plan = paymentPlan(parsed.data.paymentMethod, settings, parsed.data.expectedCodAdvancePaise);
      if (!plan) {
        throw new OrderConflictError("COD availability or payment terms changed. Review your payment options.");
      }
      if (plan.codAdvancePaise && !getRazorpayCheckoutConfig()) {
        throw new OrderConflictError("Online payment for the COD advance is unavailable.");
      }

      const now = new Date();
      const expiredOrders = await tx.order.findMany({
        where: {
          status: "pending_payment",
          paymentStatus: "pending",
          inventoryExpiresAt: { lte: now },
        },
        orderBy: { inventoryExpiresAt: "asc" },
        take: 100,
        select: { id: true },
      });
      for (const expired of expiredOrders) {
        const marked = await tx.order.updateMany({
          where: {
            id: expired.id,
            status: "pending_payment",
            paymentStatus: "pending",
            inventoryExpiresAt: { lte: now },
          },
          data: {
            status: "cancelled",
            paymentStatus: "expired",
            updatedAt: now,
          },
        });
        if (marked.count !== 1) continue;

        const expiredItems = await tx.orderItem.findMany({
          where: { orderId: expired.id, productId: { not: null } },
          select: { productId: true, quantity: true },
          orderBy: { productId: "asc" },
        });
        for (const item of expiredItems) {
          if (!item.productId) continue;
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity }, updatedAt: now },
          });
        }
      }

      const productRecords = await tx.product.findMany({
        where: {
          id: { in: productIds },
          isActive: true,
          productCategories: { some: { category: { isActive: true } } },
        },
        orderBy: { id: "asc" },
        select: {
          id: true,
          name: true,
          slug: true,
          sku: true,
          pricePaise: true,
          gstRatePercent: true,
          hsnCode: true,
          stock: true,
          images: {
            orderBy: { position: "asc" },
            take: 1,
            select: { url: true },
          },
        },
      });
      const products: ProductSnapshot[] = productRecords.map((product) => ({
        id: product.id,
        name: product.name,
        slug: product.slug,
        sku: product.sku,
        pricePaise: product.pricePaise,
        gstRatePercent: product.gstRatePercent,
        hsnCode: product.hsnCode,
        stock: product.stock,
        imageUrl: product.images[0]?.url ?? "",
      }));
      if (products.length !== productIds.length) {
        throw new OrderConflictError("One or more products are no longer available.");
      }

      const duplicateAfterLock = await tx.order.findUnique({
        where: {
          userId_idempotencyKey: {
            userId: customer.userId,
            idempotencyKey: parsed.data.idempotencyKey,
          },
        },
      });
      if (duplicateAfterLock) {
        return { order: duplicateAfterLock, reused: true, emailItems: [] };
      }

      let subtotalPaise = 0;
      const orderItems = products.map((product) => {
        const quantity = quantities.get(product.id)!;
        if (product.stock < quantity) {
          throw new OrderConflictError(
            `The selected quantity for ${product.name} is currently unavailable.`,
          );
        }
        const lineTotalPaise = product.pricePaise * quantity;
        subtotalPaise += lineTotalPaise;
        return { ...product, quantity, lineTotalPaise };
      });
      let couponCode: string | null = null;
      let couponPercent: number | null = null;
      let discountPaise = 0;
      let giftOrderItem: OrderLineSnapshot | null = null;
      if (parsed.data.couponCode) {
        const coupon = await tx.coupon.findUnique({
          where: { code: parsed.data.couponCode },
          select: {
            code: true,
            discountPercent: true,
            minimumSubtotalPaise: true,
            isActive: true,
            freeGiftName: true,
          },
        });
        if (!coupon || !coupon.isActive) {
          throw new OrderConflictError("This coupon is no longer available. Refresh your offers and try again.");
        }
        if (subtotalPaise < coupon.minimumSubtotalPaise) {
          throw new OrderConflictError("Your cart no longer meets this coupon's minimum spend.");
        }
        couponCode = coupon.code;
        couponPercent = coupon.discountPercent;
        discountPaise = calculateCouponDiscountPaise(subtotalPaise, coupon.discountPercent);
        if (coupon.freeGiftName) {
          giftOrderItem = {
            id: null,
            name: coupon.freeGiftName,
            slug: "",
            sku: "",
            pricePaise: 0,
            stock: 0,
            imageUrl: "",
            quantity: 1,
            lineTotalPaise: 0,
            gstRatePercent: 0,
            hsnCode: "",
          };
        }
      }
      const lineDiscounts = allocateDiscountPaise(
        orderItems.map((item) => item.lineTotalPaise),
        discountPaise,
      );
      const taxedOrderItems = orderItems.map((item, index) => {
        const lineDiscountPaise = lineDiscounts[index];
        const netLinePaise = item.lineTotalPaise - lineDiscountPaise;
        const { taxableValuePaise, gstPaise } = calculateInclusiveGst(
          netLinePaise,
          item.gstRatePercent,
        );
        return {
          ...item,
          lineDiscountPaise,
          taxableValuePaise,
          gstPaise,
        };
      });
      const allOrderItems = giftOrderItem
        ? [
            ...taxedOrderItems,
            {
              ...giftOrderItem,
              gstRatePercent: 0,
              lineDiscountPaise: 0,
              taxableValuePaise: 0,
              gstPaise: 0,
            },
          ]
        : taxedOrderItems;
      const shippingPaise = calculateShippingPaise(subtotalPaise, settings);
      const totalPaise = subtotalPaise - discountPaise + shippingPaise;
      if (
        parsed.data.paymentMethod === "razorpay" &&
        totalPaise < RAZORPAY_MIN_AMOUNT_PAISE
      ) {
        throw new OrderConflictError(
          "Razorpay requires a minimum order total of ₹1.00.",
        );
      }
      if (plan.codAdvancePaise && totalPaise <= plan.codAdvancePaise) {
        throw new OrderConflictError("Please pay online in full for bills of ₹70 or less.");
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
      let inserted;
      try {
        inserted = await tx.order.create({
          data: {
            id,
            publicReference,
            idempotencyKey: parsed.data.idempotencyKey,
            userId: customer.userId,
            ...plan,
            paymentProvider: parsed.data.paymentMethod,
            customerName: address.name,
            customerEmail: customer.email,
            customerPhone: address.phone.replace(/\D/g, ""),
            addressLine1: address.addressLine1,
            addressLine2: address.addressLine2,
            city: address.city,
            region: address.region,
            postalCode: address.postalCode,
            country: address.country,
            subtotalPaise,
            discountPaise,
            couponCode,
            couponPercent,
            shippingPaise,
            totalPaise,
            inventoryExpiresAt,
            createdAt: now,
            updatedAt: now,
          },
        });
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2002"
        ) {
          const duplicate = await tx.order.findUnique({
            where: {
              userId_idempotencyKey: {
                userId: customer.userId,
                idempotencyKey: parsed.data.idempotencyKey,
              },
            },
          });
          if (!duplicate) throw new Error("Could not retrieve the existing order.");
          return { order: duplicate, reused: true, emailItems: [] };
        }
        throw error;
      }

      for (const item of allOrderItems) {
        if (item.id) {
          const reserved = await tx.product.updateMany({
            where: {
              id: item.id,
              isActive: true,
              stock: { gte: item.quantity },
            },
            data: {
              stock: { decrement: item.quantity },
              updatedAt: now,
            },
          });
          if (reserved.count !== 1) {
            throw new OrderConflictError(
              `${item.name} just became unavailable. Review your cart and try again.`,
            );
          }
        }

        await tx.orderItem.create({
          data: {
            id: randomUUID(),
            orderId: id,
            productId: item.id,
            productName: item.name,
            productSku: item.sku,
            productSlug: item.slug,
            imageUrl: item.imageUrl,
            unitPricePaise: item.pricePaise,
            quantity: item.quantity,
            lineTotalPaise: item.lineTotalPaise,
            lineDiscountPaise: item.lineDiscountPaise,
            taxRatePercent: item.gstRatePercent,
            taxableValuePaise: item.taxableValuePaise,
            gstPaise: item.gstPaise,
            hsnCode: item.hsnCode,
            createdAt: now,
          },
        });
      }

      return {
        order: inserted,
        reused: false,
        emailItems: allOrderItems.map((item) => ({
          productName: item.name,
          quantity: item.quantity,
          lineTotalPaise: item.lineTotalPaise,
          isFreeGift: item === giftOrderItem,
        })),
      };

    });

    let emailNotification: "scheduled" | "not_sent" = "not_sent";
    if (
      !result.reused &&
      result.order.paymentProvider === "cash_on_delivery" &&
      result.order.status === "confirmed"
    ) {
      emailNotification = "scheduled";
      scheduleOrderConfirmationEmail(result.order.customerEmail, {
        publicReference: result.order.publicReference,
        customerName: result.order.customerName,
        paymentProvider: result.order.paymentProvider,
        paymentStatus: result.order.paymentStatus,
        status: result.order.status,
        subtotalPaise: result.order.subtotalPaise,
        discountPaise: result.order.discountPaise,
        couponCode: result.order.couponCode,
        couponPercent: result.order.couponPercent,
        shippingPaise: result.order.shippingPaise,
        totalPaise: result.order.totalPaise,
        addressLine1: result.order.addressLine1,
        addressLine2: result.order.addressLine2,
        city: result.order.city,
        region: result.order.region,
        postalCode: result.order.postalCode,
        country: result.order.country,
        items: result.emailItems,
      });
    }

    return NextResponse.json(
      {
        order: result.order,
        reused: result.reused,
        emailNotification,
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
