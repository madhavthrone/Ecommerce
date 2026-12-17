import assert from "node:assert/strict";
import test from "node:test";
import { createOrderConfirmationEmailMessage } from "../lib/order-confirmation-email-template.ts";

const order = {
  publicReference: "order-reference",
  customerName: "A & <Customer>",
  paymentProvider: "cash_on_delivery",
  paymentStatus: "cod_due",
  status: "confirmed",
  subtotalPaise: 129900,
  shippingPaise: 0,
  totalPaise: 129900,
  addressLine1: "12 Example Road",
  addressLine2: "",
  city: "Jaipur",
  region: "Rajasthan",
  postalCode: "302001",
  country: "India",
  items: [
    {
      productName: "Tulsi Mala <special>",
      quantity: 1,
      lineTotalPaise: 129900,
    },
  ],
};

test("order confirmation email is themed and escapes customer-provided content", () => {
  const message = createOrderConfirmationEmailMessage(
    order,
    "https://tulsimalas.in",
  );

  assert.match(message.subject, /Tulsimalas/);
  assert.match(message.html, /background-color:#203d34/);
  assert.match(message.html, /A &amp; &lt;Customer&gt;/);
  assert.match(message.html, /Tulsi Mala &lt;special&gt;/);
  assert.doesNotMatch(message.html, /<special>/);
  assert.match(message.html, /Cash on delivery/);
  assert.match(message.html, /7–10 working days/);
  assert.match(
    message.html,
    /https:\/\/tulsimalas\.in\/orders\/order-reference/,
  );
  assert.match(message.text, /Delivery: Free/);
});

test("COD confirmation credits the advance towards the total in both email formats", () => {
  const message = createOrderConfirmationEmailMessage(
    { ...order, codAdvancePaise: 7000 },
    "https://tulsimalas.in",
  );
  for (const body of [message.text, message.html]) {
    assert.match(body, /Paid online ₹70 · Due on delivery ₹1,229/);
  }
});

test("online order email distinguishes verified payments from payment review", () => {
  const message = createOrderConfirmationEmailMessage(
    {
      ...order,
      paymentProvider: "razorpay",
      paymentStatus: "paid",
      status: "payment_review",
    },
    "https://tulsimalas.in",
  );

  assert.match(message.text, /Payment confirmed/);
  assert.match(message.text, /reviewing the order status/);
});
