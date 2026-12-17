import assert from "node:assert/strict";
import test from "node:test";
import { createHmac, randomBytes } from "node:crypto";
import { validRazorpaySignature } from "../lib/razorpay.ts";
import type { Prisma } from "@prisma/client";
import { canStartPayment, matchesCapture, onlineAmount, paymentPlan } from "../lib/payment-terms.ts";
import { recordCapture } from "../lib/payment-capture.ts";

test("Razorpay signatures bind the exact payload to its own secret", () => {
  const key = randomBytes(32).toString("hex");
  const payload = Buffer.from("order_1|pay_1");
  const signature = createHmac("sha256", key).update(payload).digest("hex");
  assert.ok(validRazorpaySignature(payload, key, signature));
  assert.equal(validRazorpaySignature("order_2|pay_1", key, signature), false);
  assert.equal(validRazorpaySignature(payload, key + "other", signature), false);
  assert.equal(validRazorpaySignature(payload, key, signature + "zz"), false);
  assert.equal(validRazorpaySignature(payload, key, ""), false);
});

const enabled = { codEnabled: true, codAdvanceEnabled: true };
const reservation = {
  ...paymentPlan("cash_on_delivery", enabled, 7000)!,
  id: "o1", publicReference: "ref", paymentProvider: "cash_on_delivery",
  totalPaise: 54999, inventoryExpiresAt: new Date(Date.now() + 900000),
  razorpayOrderId: "order_1", razorpayPaymentId: null,
};
const capture = { id: "pay_1", order_id: "order_1", currency: "INR", amount: 7000, status: "captured" };

test("COD terms are server-controlled and a stale or missing acknowledgement cannot bypass them", () => {
  for (const amount of [undefined, 0, 1, 6999, 7001]) {
    assert.equal(paymentPlan("cash_on_delivery", enabled, amount), null);
  }
  assert.equal(paymentPlan("cash_on_delivery", { ...enabled, codEnabled: false }, 7000), null);
  assert.deepEqual(paymentPlan("cash_on_delivery", { ...enabled, codAdvanceEnabled: false }),
    { status: "confirmed", paymentStatus: "cod_due", codAdvancePaise: 0 });
  assert.equal(reservation.status, "pending_payment");
  assert.equal(reservation.paymentStatus, "pending");
  assert.equal(onlineAmount(reservation), 7000);
  assert.equal(onlineAmount({ ...reservation, codAdvancePaise: 0 }), 0);
  for (const totalPaise of [0, 6999, 7000]) {
    assert.equal(canStartPayment({ ...reservation, totalPaise }), false);
  }
});

test("only an unexpired, unpaid reservation is retryable", () => {
  assert.ok(canStartPayment(reservation));
  assert.equal(canStartPayment(reservation, reservation.inventoryExpiresAt.getTime()), false);
  assert.equal(canStartPayment({ ...reservation, razorpayPaymentId: "paid" }), false);
  assert.equal(canStartPayment({ ...reservation, status: "cancelled" }), false);
  assert.equal(canStartPayment({ ...reservation, paymentStatus: "cod_due" }), false);
});

test("capture must match order, amount, currency and captured status", () => {
  assert.ok(matchesCapture(reservation, capture));
  for (const invalid of [
    { amount: 0 }, { amount: 6999 }, { amount: reservation.totalPaise }, { currency: "USD" },
    { id: "" }, { order_id: "other" }, { status: "authorized" }, { status: "failed" },
  ]) assert.equal(matchesCapture(reservation, { ...capture, ...invalid }), false);
});

// Exercise the guarded writes with a small in-memory transaction. A second
// callback can read the same pending row, but only one update may claim it.
function transaction(overrides: Record<string, unknown> = {}) {
  const row: Record<string, unknown> = { ...reservation, ...overrides };
  let released = 0;
  const tx = {
    order: {
      findUnique: async () => ({ ...row }),
      findUniqueOrThrow: async () => ({ ...row }),
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: object }) => {
        const matched = Object.entries(where).every(([key, expected]) => {
          if (expected && typeof expected === "object") {
            const filter = expected as { in?: unknown[]; gt?: Date; lte?: Date };
            if (filter.in) return filter.in.includes(row[key]);
            if (filter.gt) return (row[key] as Date) > filter.gt;
            if (filter.lte) return (row[key] as Date) <= filter.lte;
          }
          return expected === row[key];
        });
        if (matched) Object.assign(row, data);
        return { count: Number(matched) };
      },
    },
    orderItem: { findMany: async () => [{ productId: "p1", quantity: 2 }] },
    product: { update: async () => { released++; } },
  } as unknown as Prisma.TransactionClient;
  return { tx, row, releases: () => released };
}

test("concurrent webhook and verify confirm COD once, preserving the outstanding balance", async () => {
  const { tx, row, releases } = transaction();
  const results = await Promise.all([recordCapture(tx, capture), recordCapture(tx, capture)]);
  assert.equal(results.filter(result => result?.confirmationOrder).length, 1);
  assert.equal(row.status, "confirmed");
  assert.equal(row.paymentStatus, "cod_due");
  assert.equal(row.totalPaise, 54999);
  assert.equal(row.codAdvancePaise, 7000);
  assert.equal(await recordCapture(tx, { ...capture, id: "different" }), null);
  assert.equal(releases(), 0);
});

test("late captures go to review, releasing only still-reserved inventory once", async () => {
  for (const cancelled of [false, true]) {
    const { tx, releases } = transaction(cancelled
      ? { status: "cancelled", paymentStatus: "cancelled" }
      : { inventoryExpiresAt: new Date(0) });
    for (let i = 0; i < 2; i++) {
      const result = await recordCapture(tx, capture);
      assert.equal(result?.status, "payment_review");
      assert.equal(result?.paymentStatus, "advance_paid");
      assert.equal(result?.confirmationOrder, null);
    }
    assert.equal(releases(), cancelled ? 0 : 1);
  }
});

test("full online checkout still requires the entire bill", async () => {
  const { tx, row } = transaction({ paymentProvider: "razorpay", ...paymentPlan("razorpay", enabled) });
  assert.equal(await recordCapture(tx, capture), null);
  assert.equal(row.status, "pending_payment");
  const result = await recordCapture(tx, { ...capture, amount: reservation.totalPaise });
  assert.equal(result?.status, "paid");
  assert.equal(result?.paymentStatus, "paid");
});
