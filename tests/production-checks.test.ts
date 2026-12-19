import assert from "node:assert/strict";
import test from "node:test";
import {
  categoryInputSchema,
  createCopySku,
  createSlug,
  findUnapprovedProductImageIndexes,
  formatZodFieldErrors,
  productInputSchema,
  productUpdateSchema,
} from "../lib/admin-validation.ts";
import {
  extractErrorMessage,
  fetchWithRetry,
  fetchWithTimeout,
  FetchTimeoutError,
} from "../lib/fetch-client.ts";
import {
  readVersionedStorage,
  writeVersionedStorage,
} from "../lib/browser-storage.ts";
import {
  addressSchema,
  createOrderSchema,
  orderItemsSchema,
  orderReferenceSchema,
} from "../lib/order-validation.ts";
import { getAccountDeletionMode } from "../lib/account-deletion.ts";
import { calculateShippingPaise, SAMPLE_SHIPPING_POLICY } from "../lib/shipping.ts";
import {
  allocateDiscountPaise,
  calculateInclusiveGst,
} from "../lib/product-tax.ts";
import {
  productReviewSchema,
  reviewModerationSchema,
} from "../lib/review-validation.ts";
import {
  getRazorpayErrorCode,
  getRazorpayOrderFailureMessage,
  getRazorpayCheckoutConfig,
  getRazorpayConfig,
} from "../lib/razorpay.ts";
import { hasVerifiedAdminAccess } from "../lib/admin-header-access.ts";
import {
  homepageCarouselUpdateSchema,
  homepageImagePathSchema,
} from "../lib/homepage-content-schema.ts";

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

test("admin header access requires an email-verified admin session", () => {
  assert.equal(
    hasVerifiedAdminAccess({ role: "admin", emailVerified: true }),
    true,
  );
  assert.equal(
    hasVerifiedAdminAccess({ role: "admin", emailVerified: false }),
    false,
  );
  assert.equal(
    hasVerifiedAdminAccess({ role: "customer", emailVerified: true }),
    false,
  );
  assert.equal(hasVerifiedAdminAccess(null), false);
});

test("productInputSchema rejects whitespace-only names, invalid SKU, missing images, and MRP < price", () => {
  const invalid = productInputSchema.safeParse({
    name: "   ",
    sku: "-bad-sku",
    description: "Test",
    pricePaise: 50000,
    compareAtPricePaise: 40000,
    stock: 3,
    categoryId: "cat_1",
    images: [],
  });
  assert.equal(invalid.success, false);
  const errors = formatZodFieldErrors(invalid.error);
  assert.ok(errors.name);
  assert.ok(errors.sku);
  assert.ok(errors.images);
  assert.ok(errors.compareAtPricePaise);
});

test("productInputSchema and productUpdateSchema accept valid rupees-to-paise product data", () => {
  const valid = productInputSchema.safeParse({
    name: "Tulsi Bead Mala",
    sku: "TULSI-001",
    description: "Hand-strung sample listing.",
    pricePaise: 49900,
    compareAtPricePaise: 69900,
    stock: 12,
    categoryId: "cat_1",
    tags: " Tulsi, meditation, tulsi ,, hand-knotted ",
    images: [{ url: "/uploads/00000000-0000-0000-0000-000000000001.jpg", altText: "Tulsi mala" }],
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.deepEqual(valid.data.tags, ["tulsi", "meditation", "hand-knotted"]);
  }

  const clearTags = productUpdateSchema.safeParse({ tags: "" });
  assert.equal(clearTags.success, true);
  if (clearTags.success) assert.deepEqual(clearTags.data.tags, []);

  assert.equal(
    productUpdateSchema.safeParse({
      tags: Array.from({ length: 21 }, (_, index) => `tag${index}`).join(","),
    }).success,
    false,
  );

  const patchInvalidMrp = productUpdateSchema.safeParse({
    pricePaise: 70000,
    compareAtPricePaise: 50000,
  });
  assert.equal(patchInvalidMrp.success, false);
});

test("copied product SKUs use an available numeric suffix in parentheses", () => {
  assert.equal(
    createCopySku("TULSI-001", ["TULSI-001", "tulsi-001(1)"]),
    "TULSI-001(2)",
  );
  assert.equal(
    productUpdateSchema.safeParse({ sku: "TULSI-001(1)" }).success,
    true,
  );
  assert.equal(
    productUpdateSchema.safeParse({ sku: "TULSI-001(copy)" }).success,
    false,
  );
});

test("product GST rates are limited to the configured inclusive-rate choices", () => {
  const valid = productInputSchema.safeParse({
    name: "Tulsi Bead Mala",
    sku: "TULSI-002",
    slug: "tulsi-bead-mala",
    description: "Long description.",
    shortDescription: "A short snippet.",
    pricePaise: 49900,
    gstRatePercent: 5,
    metaTitle: "Tulsi Bead Mala",
    metaDescription: "A search snippet.",
    stock: 1,
    categoryId: "cat_1",
    images: [{ url: "/uploads/00000000-0000-0000-0000-000000000001.jpg", altText: "" }],
  });
  assert.equal(valid.success, true);
  assert.equal(
    productUpdateSchema.safeParse({ gstRatePercent: 12 }).success,
    false,
  );
  assert.equal(
    productUpdateSchema.safeParse({ slug: "Not-A-Permalink" }).success,
    false,
  );
  assert.equal(
    productUpdateSchema.safeParse({ metaDescription: "x".repeat(161) }).success,
    false,
  );
});

test("inclusive GST extracts 5% from ₹499 and allocates coupons across bill lines", () => {
  assert.deepEqual(calculateInclusiveGst(49900, 5), {
    taxableValuePaise: 47524,
    gstPaise: 2376,
  });
  const allocated = allocateDiscountPaise([49900, 10000, 2500], 7240);
  assert.equal(allocated.reduce((total, value) => total + value, 0), 7240);
  assert.deepEqual(
    [49900, 10000, 2500].map((gross, index) => gross - allocated[index]),
    [44110, 8840, 2210],
  );
});

test("product images can only be reused from the copied or edited product", () => {
  const sourceImage = "https://images.example.test/source-product.webp";
  assert.deepEqual(
    findUnapprovedProductImageIndexes(
      [
        { url: "/uploads/00000000-0000-0000-0000-000000000001.jpg" },
        { url: sourceImage },
        { url: "/uploads/not-a-valid-image.gif" },
      ],
      [sourceImage],
    ),
    [2],
  );
  assert.deepEqual(
    findUnapprovedProductImageIndexes([{ url: sourceImage }]),
    [0],
  );
});

test("categoryInputSchema enforces valid upload path and slug generation", () => {
  assert.equal(createSlug("  Tulsi & Brass Malas! "), "tulsi-brass-malas");
  const badPath = categoryInputSchema.safeParse({
    name: "Malas",
    description: "",
    imageUrl: "/products/evil.svg",
  });
  assert.equal(badPath.success, false);
});

test("product review validation bounds ratings and rejects empty review content", () => {
  assert.equal(
    productReviewSchema.safeParse({ rating: 5, body: "A useful review." }).success,
    true,
  );
  assert.equal(
    productReviewSchema.safeParse({ rating: 0, body: "A useful review." }).success,
    false,
  );
  assert.equal(
    productReviewSchema.safeParse({ rating: 4, body: "    " }).success,
    false,
  );
  assert.equal(
    productReviewSchema.safeParse({ rating: 4, body: "short" }).success,
    false,
  );
  assert.equal(reviewModerationSchema.safeParse({}).success, false);
  assert.equal(
    reviewModerationSchema.safeParse({ status: "approved" }).success,
    true,
  );
  assert.equal(
    reviewModerationSchema.safeParse({ status: "approved", isTest: true }).success,
    false,
  );
});

test("homepage carousel validates image-only slide updates and rejects feature edits", () => {
  assert.equal(
    homepageImagePathSchema.safeParse("/uploads/../private.webp").success,
    false,
  );

  const validSlide = {
    imageUrl: "/uploads/banner.webp",
    altText: "A product collection",
    isActive: true,
  };
  assert.equal(
    homepageCarouselUpdateSchema.safeParse({
      slides: Array.from({ length: 8 }, () => validSlide),
    }).success,
    true,
  );
  assert.equal(
    homepageCarouselUpdateSchema.safeParse({
      slides: Array.from({ length: 9 }, () => validSlide),
    }).success,
    false,
  );
  const missingAltText = homepageCarouselUpdateSchema.safeParse({
    slides: [{ ...validSlide, altText: " " }],
  });
  assert.equal(missingAltText.success, false);
  if (!missingAltText.success) {
    assert.ok(
      missingAltText.error.issues.some((issue) =>
        issue.message.includes("image description"),
      ),
    );
  }
  assert.equal(
    homepageCarouselUpdateSchema.safeParse({
      feature: { enabled: true },
      slides: [validSlide],
    }).success,
    false,
  );
});

test("order validation enforces address, phone, postal code, quantity bounds, and UUIDs", () => {
  const badAddress = addressSchema.safeParse({
    name: "   ",
    phone: "123",
    addressLine1: "ab",
    city: "Delhi",
    region: "DL",
    postalCode: "!!",
    country: "India",
  });
  assert.equal(badAddress.success, false);
  assert.equal(addressSchema.shape.phone.safeParse("9876543210").success, true);
  assert.equal(addressSchema.shape.phone.safeParse("+91 98765 43210").success, false);
  assert.equal(addressSchema.shape.phone.safeParse("987654321").success, false);
  assert.equal(addressSchema.shape.postalCode.safeParse("302001").success, true);
  assert.equal(addressSchema.shape.postalCode.safeParse("30200").success, false);
  assert.equal(addressSchema.shape.postalCode.safeParse("30200A").success, false);

  const zeroQty = orderItemsSchema.safeParse([{ productId: "p1", quantity: 0 }]);
  assert.equal(zeroQty.success, false);

  const overLimitQty = orderItemsSchema.safeParse([{ productId: "p1", quantity: 11 }]);
  assert.equal(overLimitQty.success, false);

  assert.equal(orderReferenceSchema.safeParse("not-a-uuid").success, false);
  const validOrder = createOrderSchema.safeParse({
    idempotencyKey: "11111111-1111-4111-8111-111111111111",
    items: [{ productId: "prod_1", quantity: 2 }],
    paymentMethod: "cash_on_delivery",
    address: {
      name: "Asha Sharma",
      phone: "9876543210",
      addressLine1: "42 Park Street",
      addressLine2: "",
      city: "Jaipur",
      region: "Rajasthan",
      postalCode: "302001",
      country: "India",
    },
  });
  assert.equal(validOrder.success, true);
  assert.equal(
    createOrderSchema.safeParse({
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      items: [{ productId: "prod_1", quantity: 2 }],
      paymentMethod: "cash",
      address: {
        name: "Asha Sharma",
        phone: "9876543210",
        addressLine1: "42 Park Street",
        addressLine2: "",
        city: "Jaipur",
        region: "Rajasthan",
        postalCode: "302001",
        country: "India",
      },
    }).success,
    false,
  );
});

test("calculateShippingPaise applies sample shipping charge below threshold and free above", () => {
  assert.equal(
    calculateShippingPaise(SAMPLE_SHIPPING_POLICY.freeShippingThresholdPaise - 1),
    SAMPLE_SHIPPING_POLICY.deliveryChargePaise,
  );
  assert.equal(
    calculateShippingPaise(SAMPLE_SHIPPING_POLICY.freeShippingThresholdPaise),
    0,
  );
});

test("account deletion preserves order history by anonymizing accounts with orders", () => {
  assert.equal(getAccountDeletionMode(0), "deleted");
  assert.equal(getAccountDeletionMode(1), "anonymized");
  assert.equal(getAccountDeletionMode(25), "anonymized");
  assert.throws(() => getAccountDeletionMode(-1));
  assert.throws(() => getAccountDeletionMode(1.5));
});

test("Razorpay configuration accepts test and live key IDs with matching server secrets", () => {
  const previous = {
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
  };
  try {
    process.env.RAZORPAY_KEY_ID = "rzp_test_valid123";
    process.env.RAZORPAY_KEY_SECRET = "test-secret";
    process.env.RAZORPAY_WEBHOOK_SECRET = "test-webhook-secret";
    assert.equal(getRazorpayCheckoutConfig()?.keyId, "rzp_test_valid123");
    assert.equal(getRazorpayConfig()?.keyId, "rzp_test_valid123");

    process.env.RAZORPAY_KEY_ID = "rzp_live_valid123";
    assert.equal(getRazorpayCheckoutConfig()?.keyId, "rzp_live_valid123");
    assert.equal(getRazorpayConfig()?.keyId, "rzp_live_valid123");
  } finally {
    if (previous.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = previous.keyId;
    if (previous.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = previous.keySecret;
    if (previous.webhookSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = previous.webhookSecret;
  }
});

test("Razorpay failures expose only a validated provider code and safe retry guidance", () => {
  assert.equal(
    getRazorpayErrorCode({
      error: {
        code: "AUTHENTICATION_ERROR",
        description: "Never expose this provider response.",
      },
    }),
    "AUTHENTICATION_ERROR",
  );
  assert.equal(
    getRazorpayErrorCode({ error: { code: "invalid code" } }),
    null,
  );
  assert.equal(getRazorpayErrorCode(null), null);

  const message = getRazorpayOrderFailureMessage("AUTHENTICATION_ERROR");
  assert.match(message, /key ID and secret belong to the same Razorpay account/);
  assert.match(message, /order remains unpaid/);
  assert.doesNotMatch(message, /Never expose this provider response/);
  assert.equal(
    getRazorpayOrderFailureMessage(null),
    "Razorpay could not prepare payment. Your order remains unpaid.",
  );
});

test("browser-storage handles versioning, corrupted JSON, expiration, and legacy migration", () => {
  const storage = new MemoryStorage();
  const validateList = (v: unknown): v is string[] =>
    Array.isArray(v) && v.every((x) => typeof x === "string");

  // Corrupted JSON is cleaned up safely
  storage.setItem("k", "{not-json");
  assert.equal(
    readVersionedStorage(storage, "k", { version: 1, validate: validateList }),
    null,
  );
  assert.equal(storage.getItem("k"), null);

  // Legacy array migrates cleanly
  storage.setItem("cart", JSON.stringify(["a", "b"]));
  const migrated = readVersionedStorage(storage, "cart", {
    version: 1,
    validate: validateList,
    migrateLegacy: (legacy) => (validateList(legacy) ? legacy : null),
  });
  assert.deepEqual(migrated, ["a", "b"]);

  // Version mismatch invalidates stale schema
  assert.equal(
    readVersionedStorage(storage, "cart", { version: 2, validate: validateList }),
    null,
  );

  // Expired TTL invalidates data
  writeVersionedStorage(storage, "ttl", 1, ["x"]);
  const raw = JSON.parse(storage.getItem("ttl")!);
  raw.updatedAt = Date.now() - 10_000;
  storage.setItem("ttl", JSON.stringify(raw));
  assert.equal(
    readVersionedStorage(storage, "ttl", {
      version: 1,
      ttlMs: 5_000,
      validate: validateList,
    }),
    null,
  );
});

test("fetchWithRetry retries transient 503 responses and preserves error messages", async () => {
  const originalFetch = globalThis.fetch;
  let attempts = 0;
  globalThis.fetch = (async () => {
    attempts += 1;
    if (attempts < 3) {
      return new Response(JSON.stringify({ message: "Busy" }), { status: 503 });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;

  try {
    const response = await fetchWithRetry("/api/test", {}, { retries: 2, baseDelayMs: 5 });
    assert.equal(response.status, 200);
    assert.equal(attempts, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(extractErrorMessage({ message: "Custom error" }, "Fallback"), "Custom error");
  assert.equal(extractErrorMessage(null, "Fallback"), "Fallback");
});

test("fetchWithTimeout aborts slow requests with FetchTimeoutError", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(init.signal?.reason ?? new Error("Aborted"));
      });
    })) as typeof fetch;

  try {
    await assert.rejects(
      () => fetchWithTimeout("/api/slow", {}, 20),
      (error: unknown) => error instanceof FetchTimeoutError,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
