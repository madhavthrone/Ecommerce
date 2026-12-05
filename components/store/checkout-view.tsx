"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useCart } from "@/components/store/cart-provider";
import {
  CheckoutProgress,
  type CheckoutStep,
} from "@/components/store/checkout-progress";
import { StoreImage } from "@/components/store/store-image";
import { formatZodFieldErrors } from "@/lib/admin-validation";
import {
  getSafeSessionStorage,
  removeStorageItem,
} from "@/lib/browser-storage";
import {
  extractErrorMessage,
  extractFieldErrors,
  fetchWithRetry,
  fetchWithTimeout,
} from "@/lib/fetch-client";
import { addressSchema } from "@/lib/order-validation";
import { loadRazorpay } from "@/lib/razorpay-client";
import { formatPrice } from "@/lib/store-data";

type Quote = {
  items: {
    id: string;
    name: string;
    slug: string;
    image: string;
    imageAlt: string;
    unitPricePaise: number;
    quantity: number;
    lineTotalPaise: number;
    inStock: boolean;
  }[];
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  allInStock: boolean;
  shippingPolicy: {
    isSample: boolean;
    reminder: string;
    deliveryChargePaise: number;
    freeShippingThresholdPaise: number;
  };
};

type PaymentMethod = "razorpay" | "cash_on_delivery";

const MIN_CONFIRMATION_SCREEN_MS = 1500;
const SUCCESS_SCREEN_TIMEOUT_MS = 3 * 60 * 1000;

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

export function CheckoutView({
  customer,
}: {
  customer: { name: string; email: string };
}) {
  const router = useRouter();
  const { items, clearCart } = useCart();
  const [quoteState, setQuoteState] = useState<{
    key: string;
    quote: Quote | null;
    error: string;
  }>({ key: "", quote: null, error: "" });
  const [quoteRefreshTick, setQuoteRefreshTick] = useState(0);
  const [paymentConfigured, setPaymentConfigured] = useState<boolean | null>(
    null,
  );
  const [codEnabled, setCodEnabled] = useState(false);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("razorpay");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressesError, setAddressesError] = useState("");
  const [addressesRefreshTick, setAddressesRefreshTick] = useState(0);
  const [addressBusy, setAddressBusy] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<Exclude<CheckoutStep, "cart">>(
    "address",
  );
  const [confirmedAddress, setConfirmedAddress] = useState<
    ReturnType<typeof addressSchema.parse> | null
  >(null);
  const [isDirty, setIsDirty] = useState(false);
  const [pendingReference, setPendingReference] = useState("");
  const [orderStage, setOrderStage] = useState<
    "idle" | "confirming" | "success"
  >("idle");
  const [completedOrder, setCompletedOrder] = useState<{
    reference: string;
    paymentMethod: PaymentMethod;
  } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const idempotencyKey = useRef("");
  const submittingRef = useRef(false);
  const confirmationStartedAt = useRef<number | null>(null);
  const previousTotalRef = useRef<number | null>(null);
  const itemsKey = JSON.stringify(
    items.map(({ productId, quantity }) => [productId, quantity]),
  );
  const idempotencyStorageKey = `morrow-order-idempotency:${itemsKey}`;
  const idempotencyStorageKeyRef = useRef(idempotencyStorageKey);
  idempotencyStorageKeyRef.current = idempotencyStorageKey;

  useEffect(() => {
    const controller = new AbortController();
    fetchWithRetry("/api/addresses", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            extractErrorMessage(body, "Could not load saved addresses."),
          );
        }
        if (
          typeof body !== "object" ||
          body === null ||
          !("addresses" in body) ||
          !Array.isArray(body.addresses)
        ) {
          throw new Error("The saved-address response was not valid.");
        }
        return body.addresses as SavedAddress[];
      })
      .then((addresses) => {
        if (controller.signal.aborted) return;
        setSavedAddresses(addresses);
        setAddressesError("");
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setAddressesError(
          reason instanceof Error
            ? reason.message
            : "Could not load saved addresses.",
        );
      });
    return () => controller.abort();
  }, [addressesRefreshTick]);

  useEffect(() => {
    let active = true;
    fetchWithRetry("/api/payments/razorpay/config", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not check payment setup.");
        return (await response.json()) as {
          configured: boolean;
          codEnabled: boolean;
        };
      })
      .then(({ configured, codEnabled: isCodEnabled }) => {
        if (!active) return;
        setPaymentConfigured(configured);
        setCodEnabled(isCodEnabled);
        if (!configured && isCodEnabled) {
          setPaymentMethod("cash_on_delivery");
        }
      })
      .catch(() => {
        if (active) {
          setPaymentConfigured(false);
          setCodEnabled(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const refreshQuote = () => setQuoteRefreshTick((tick) => tick + 1);
    window.addEventListener("focus", refreshQuote);
    window.addEventListener("online", refreshQuote);
    return () => {
      window.removeEventListener("focus", refreshQuote);
      window.removeEventListener("online", refreshQuote);
    };
  }, []);

  useEffect(() => {
    if (!isDirty || isBusy || items.length === 0) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isBusy, isDirty, items.length]);

  useEffect(() => {
    if (!completedOrder) return;
    const timeout = window.setTimeout(() => {
      router.replace(
        `/orders/${encodeURIComponent(completedOrder.reference)}`,
      );
    }, SUCCESS_SCREEN_TIMEOUT_MS);
    return () => window.clearTimeout(timeout);
  }, [completedOrder, router]);

  useEffect(() => {
    if (!items.length) return;

    const controller = new AbortController();
    const requestItems = items.map(({ productId, quantity }) => ({
      productId,
      quantity,
    }));

    fetchWithRetry("/api/orders/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: requestItems }),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            extractErrorMessage(body, "Could not calculate your order."),
          );
        }
        return body as Quote;
      })
      .then((result) => {
        if (controller.signal.aborted) return;
        if (
          previousTotalRef.current !== null &&
          previousTotalRef.current !== result.totalPaise
        ) {
          setNotice(
            "Prices or availability changed since you opened checkout. Review your updated summary below.",
          );
          idempotencyKey.current = "";
          removeStorageItem(
            getSafeSessionStorage(),
            idempotencyStorageKeyRef.current,
          );
        }
        previousTotalRef.current = result.totalPaise;
        setQuoteState({ key: itemsKey, quote: result, error: "" });
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setQuoteState({
          key: itemsKey,
          quote: null,
          error:
            reason instanceof Error
              ? reason.message
              : "Could not calculate your order.",
        });
      });

    return () => controller.abort();
  }, [items, itemsKey, quoteRefreshTick]);

  const quoteIsCurrent = quoteState.key === itemsKey;
  const quote = items.length ? quoteState.quote : null;
  const quoteError =
    items.length && quoteIsCurrent ? quoteState.error : "";

  function startOrderConfirmation() {
    confirmationStartedAt.current = Date.now();
    setOrderStage("confirming");
  }

  async function finishOrder(reference: string, method: PaymentMethod) {
    const startedAt = confirmationStartedAt.current;
    const remainingMs =
      startedAt === null
        ? 0
        : Math.max(
            0,
            MIN_CONFIRMATION_SCREEN_MS - (Date.now() - startedAt),
          );
    if (remainingMs > 0) {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, remainingMs);
      });
    }

    confirmationStartedAt.current = null;
    setIsDirty(false);
    removeStorageItem(getSafeSessionStorage(), idempotencyStorageKey);
    clearCart();
    setOrderStage("success");
    setCompletedOrder({ reference, paymentMethod: method });
  }

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    setError("");
    setFieldErrors({});
    setNotice("");

    const formData = new FormData(event.currentTarget);
    const rawAddress = {
      name: String(formData.get("name") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      addressLine1: String(formData.get("addressLine1") ?? ""),
      addressLine2: String(formData.get("addressLine2") ?? ""),
      city: String(formData.get("city") ?? ""),
      region: String(formData.get("region") ?? ""),
      postalCode: String(formData.get("postalCode") ?? ""),
      country: String(formData.get("country") ?? ""),
    };

    const parsedAddress = addressSchema.safeParse(rawAddress);
    if (!parsedAddress.success) {
      setFieldErrors(formatZodFieldErrors(parsedAddress.error));
      setError("Please check the highlighted delivery fields.");
      return;
    }

    if (
      (paymentMethod === "razorpay" && !paymentConfigured) ||
      (paymentMethod === "cash_on_delivery" && !codEnabled)
    ) {
      setError("That payment method is currently unavailable. No order was created.");
      return;
    }
    if (!quote || !quoteIsCurrent || !quote.allInStock) {
      setError("Refresh your cart and check availability before continuing.");
      return;
    }

    submittingRef.current = true;
    setIsBusy(true);
    startOrderConfirmation();

    if (!idempotencyKey.current) {
      const sessionStore = getSafeSessionStorage();
      idempotencyKey.current =
        sessionStore?.getItem(idempotencyStorageKey) ?? crypto.randomUUID();
      try {
        sessionStore?.setItem(idempotencyStorageKey, idempotencyKey.current);
      } catch {
        // Continue with in-memory idempotency key in restricted storage.
      }
    }

    try {
      const orderResponse = await fetchWithTimeout("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey.current,
          paymentMethod,
          items: items.map(({ productId, quantity }) => ({ productId, quantity })),
          address: parsedAddress.data,
        }),
      });
      const orderBody: unknown = await orderResponse.json().catch(() => null);
      if (!orderResponse.ok) {
        const serverFields = extractFieldErrors(orderBody);
        if (serverFields) setFieldErrors(serverFields);
        if (orderResponse.status === 409) {
          setQuoteRefreshTick((tick) => tick + 1);
        }
        throw new Error(
          extractErrorMessage(orderBody, "Could not create your order."),
        );
      }

      const { order, inventoryReservationMinutes } = orderBody as {
        order: {
          publicReference: string;
          status: string;
          paymentProvider: string;
        };
        inventoryReservationMinutes: number;
      };
      setPendingReference(order.publicReference);
      const orderPaymentMethod: PaymentMethod =
        order.paymentProvider === "cash_on_delivery"
          ? "cash_on_delivery"
          : "razorpay";
      setPaymentMethod(orderPaymentMethod);

      if (orderPaymentMethod === "cash_on_delivery") {
        await finishOrder(order.publicReference, orderPaymentMethod);
        return;
      }

      const paymentResponse = await fetchWithTimeout(
        `/api/orders/${encodeURIComponent(order.publicReference)}/payment`,
        { method: "POST" },
      );
      const paymentBody: unknown = await paymentResponse.json().catch(() => null);
      if (!paymentResponse.ok) {
        if (paymentResponse.status === 409) {
          idempotencyKey.current = "";
          removeStorageItem(getSafeSessionStorage(), idempotencyStorageKey);
        }
        throw new Error(
          `${extractErrorMessage(paymentBody, "Could not start payment.")} Order ${order.publicReference} remains unpaid.`,
        );
      }

      const payment = paymentBody as {
        keyId: string;
        providerOrderId: string;
        amountPaise: number;
        currency: string;
      };
      const Razorpay = await loadRazorpay();
      const checkout = new Razorpay({
        key: payment.keyId,
        amount: payment.amountPaise,
        currency: payment.currency,
        name: "Morrow",
        description: `Order ${order.publicReference}`,
        order_id: payment.providerOrderId,
        prefill: {
          name: parsedAddress.data.name,
          email: customer.email,
          contact: parsedAddress.data.phone,
        },
        handler: async (result) => {
          startOrderConfirmation();
          try {
            const verification = await fetchWithTimeout(
              `/api/orders/${encodeURIComponent(order.publicReference)}/verify`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(result),
              },
            );
            const verificationBody: unknown = await verification
              .json()
              .catch(() => null);
            if (!verification.ok) {
              throw new Error(
                extractErrorMessage(
                  verificationBody,
                  "Payment could not be verified.",
                ),
              );
            }
            const status = verificationBody as {
              paymentStatus?: string;
              status?: string;
            };
            if (status.paymentStatus !== "paid") {
              confirmationStartedAt.current = null;
              setOrderStage("idle");
              setNotice(
                "Payment is not confirmed yet. Your order is not marked paid.",
              );
              return;
            }
            await finishOrder(order.publicReference, "razorpay");
          } catch (reason) {
            confirmationStartedAt.current = null;
            setOrderStage("idle");
            setError(
              reason instanceof Error
                ? reason.message
                : "Payment could not be verified. Your order is not marked paid.",
            );
          }
        },
        modal: {
          ondismiss: () => {
            setError("");
            setNotice(
              `Payment was not completed. Order ${order.publicReference} remains unpaid and is reserved for ${inventoryReservationMinutes} minutes.`,
            );
          },
        },
      });
      checkout.on("payment.failed", (response) => {
        confirmationStartedAt.current = null;
        setOrderStage("idle");
        const detail =
          response.error?.description?.trim() ||
          response.error?.reason?.trim() ||
          "Razorpay could not complete the payment.";
        setNotice("");
        setError(`${detail} Order ${order.publicReference} remains unpaid.`);
      });
      confirmationStartedAt.current = null;
      setOrderStage("idle");
      checkout.open();
    } catch (reason) {
      confirmationStartedAt.current = null;
      setOrderStage("idle");
      setError(
        reason instanceof Error ? reason.message : "Could not place your order.",
      );
    } finally {
      submittingRef.current = false;
      setIsBusy(false);
    }
  }

  function applySavedAddress(addressId: string) {
    setSelectedAddressId(addressId);
    const address = savedAddresses.find((item) => item.id === addressId);
    if (!address || !formRef.current) return;

    for (const field of [
      "name",
      "phone",
      "addressLine1",
      "addressLine2",
      "city",
      "region",
      "postalCode",
      "country",
    ] as const) {
      const input = formRef.current.elements.namedItem(field);
      if (input instanceof HTMLInputElement) input.value = address[field];
      clearFieldError(field);
    }
    setNotice("Saved delivery address applied.");
  }

  async function saveCurrentAddress() {
    if (!formRef.current || addressBusy) return;
    setError("");
    setFieldErrors({});

    const formData = new FormData(formRef.current);
    const parsedAddress = addressSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      addressLine1: String(formData.get("addressLine1") ?? ""),
      addressLine2: String(formData.get("addressLine2") ?? ""),
      city: String(formData.get("city") ?? ""),
      region: String(formData.get("region") ?? ""),
      postalCode: String(formData.get("postalCode") ?? ""),
      country: String(formData.get("country") ?? ""),
    });
    if (!parsedAddress.success) {
      setFieldErrors(formatZodFieldErrors(parsedAddress.error));
      setError("Complete the delivery fields before saving this address.");
      return;
    }

    setAddressBusy(true);
    try {
      const response = await fetchWithTimeout("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsedAddress.data),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          extractErrorMessage(body, "Could not save this address."),
        );
      }
      if (
        typeof body !== "object" ||
        body === null ||
        !("address" in body) ||
        typeof body.address !== "object" ||
        body.address === null ||
        !("id" in body.address) ||
        typeof body.address.id !== "string"
      ) {
        throw new Error("The saved-address response was not valid.");
      }
      const savedAddress = body.address as SavedAddress;
      setSavedAddresses((current) => [savedAddress, ...current]);
      setSelectedAddressId(savedAddress.id);
      setNotice("Delivery address saved to your account.");
      setIsDirty(false);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not save this address.",
      );
    } finally {
      setAddressBusy(false);
    }
  }

  async function removeSelectedAddress() {
    if (!selectedAddressId || addressBusy) return;
    setError("");
    setAddressBusy(true);
    try {
      const response = await fetchWithTimeout(
        `/api/addresses/${encodeURIComponent(selectedAddressId)}`,
        { method: "DELETE" },
      );
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          extractErrorMessage(body, "Could not remove this address."),
        );
      }
      setSavedAddresses((current) =>
        current.filter((address) => address.id !== selectedAddressId),
      );
      setSelectedAddressId("");
      setNotice("Saved address removed.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not remove this address.",
      );
    } finally {
      setAddressBusy(false);
    }
  }

  function clearFieldError(field: string) {
    setIsDirty(true);
    if (checkoutStep === "confirm") {
      setCheckoutStep("address");
      setConfirmedAddress(null);
    }
    if (fieldErrors[field]) {
      setFieldErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  }

  function continueToConfirm() {
    setError("");
    setFieldErrors({});
    const form = formRef.current;
    if (!form) return;

    const formData = new FormData(form);
    const result = addressSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      addressLine1: String(formData.get("addressLine1") ?? ""),
      addressLine2: String(formData.get("addressLine2") ?? ""),
      city: String(formData.get("city") ?? ""),
      region: String(formData.get("region") ?? ""),
      postalCode: String(formData.get("postalCode") ?? ""),
      country: String(formData.get("country") ?? ""),
    });
    if (!result.success) {
      setFieldErrors(formatZodFieldErrors(result.error));
      setError("Please check the highlighted delivery fields.");
      return;
    }

    setConfirmedAddress(result.data);
    setCheckoutStep("confirm");
    setError("");
  }

  if (orderStage === "confirming") {
    return (
      <main className="page-shell route-state-page">
        <section
          aria-labelledby="checkout-confirming-title"
          aria-live="polite"
          aria-busy="true"
          className="status-panel checkout-success checkout-confirming"
        >
          <div aria-hidden="true" className="checkout-confirming__spinner" />
          <p className="section-kicker">Almost there</p>
          <h1 id="checkout-confirming-title">Confirming your order</h1>
          <p>
            We’re securely checking your order details. Please keep this page
            open for a moment.
          </p>
        </section>
      </main>
    );
  }

  if (completedOrder) {
    const isCashOnDelivery =
      completedOrder.paymentMethod === "cash_on_delivery";
    return (
      <main className="page-shell route-state-page">
        <section
          aria-labelledby="checkout-success-title"
          aria-live="polite"
          className="status-panel checkout-success checkout-success--complete"
        >
          <div aria-hidden="true" className="checkout-success__icon">
            <svg
              fill="none"
              height="32"
              viewBox="0 0 32 32"
              width="32"
            >
              <path
                d="m7 16.5 6 6L25 10"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
              />
            </svg>
          </div>
          <p className="section-kicker">
            {isCashOnDelivery ? "Order confirmed" : "Payment confirmed"}
          </p>
          <h1 id="checkout-success-title">
            {isCashOnDelivery ? "Thank you for your order." : "You’re all set."}
          </h1>
          <p>
            {isCashOnDelivery
              ? "Your order is confirmed. Payment is due when it arrives."
              : "Your payment is confirmed and your order has been placed."}
          </p>
          <p className="checkout-success__reference">
            Order reference <strong>{completedOrder.reference}</strong>
          </p>
          <p className="checkout-success__redirect">
            This page will return to your order details automatically in 3
            minutes.
          </p>
          <div className="status-panel__actions">
            <Link
              className="status-panel__action is-secondary"
              href="/"
            >
              Home
            </Link>
            <Link
              className="status-panel__action"
              href={`/orders/${encodeURIComponent(completedOrder.reference)}`}
            >
              View order details
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="page-shell min-h-[55vh] py-16 md:py-24">
        <section className="empty-state mx-auto max-w-2xl">
          <p className="section-kicker">Checkout</p>
          <h1 className="mt-4 text-3xl font-medium">Your bag is empty.</h1>
          <p className="mt-3 text-sm leading-7 text-store-muted">
            Add an available product before continuing to checkout.
          </p>
          <Link className="account-primary-link mt-6" href="/">
            Browse products
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="page-shell min-h-[60vh] py-12 md:py-20">
      <header className="mb-8 border-b border-store-line pb-7">
        <p className="section-kicker">Secure checkout</p>
        <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] md:text-5xl">
          {checkoutStep === "address" ? "Delivery details" : "Confirm your order"}
        </h1>
        <CheckoutProgress
          currentStep={checkoutStep}
          onStepChange={setCheckoutStep}
        />
      </header>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-16">
        <form
          className="admin-form"
          noValidate
          onSubmit={placeOrder}
          ref={formRef}
        >
          <div hidden={checkoutStep !== "address"}>
          <div className="checkout-saved-addresses">
            <fieldset className="checkout-saved-addresses__list">
              <legend>Saved delivery addresses</legend>
              {savedAddresses.length ? (
                <div className="checkout-saved-addresses__options">
                  {savedAddresses.map((address) => (
                    <label
                      className={`checkout-saved-address${selectedAddressId === address.id ? " is-selected" : ""}`}
                      key={address.id}
                    >
                      <input
                        checked={selectedAddressId === address.id}
                        name="savedAddress"
                        onChange={() => applySavedAddress(address.id)}
                        type="radio"
                        value={address.id}
                      />
                      <span className="checkout-saved-address__details">
                        <strong>{address.name}</strong>
                        <span>{address.phone}</span>
                        <span>{address.addressLine1}</span>
                        {address.addressLine2 ? (
                          <span>{address.addressLine2}</span>
                        ) : null}
                        <span>
                          {address.city}, {address.region} {address.postalCode}
                        </span>
                        <span>{address.country}</span>
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="checkout-saved-addresses__empty">
                  No saved addresses yet.
                </p>
              )}
            </fieldset>
            <div className="checkout-saved-addresses__actions">
              {savedAddresses.length < 3 ? (
                <button
                  className="admin-text-link"
                  disabled={addressBusy}
                  onClick={() => void saveCurrentAddress()}
                  type="button"
                >
                  {addressBusy ? "Saving address…" : "Save this address"}
                </button>
              ) : null}
              {selectedAddressId ? (
                <button
                  className="admin-text-link"
                  disabled={addressBusy}
                  onClick={() => void removeSelectedAddress()}
                  type="button"
                >
                  Remove selected
                </button>
              ) : null}
            </div>
            {addressesError ? (
              <div className="checkout-saved-addresses__error">
                <p className="account-message" role="status">{addressesError}</p>
                <button
                  className="admin-text-link"
                  onClick={() =>
                    setAddressesRefreshTick((tick) => tick + 1)
                  }
                  type="button"
                >
                  Retry loading addresses
                </button>
              </div>
            ) : null}
            <p className="admin-help">
              Save up to three addresses to select them next time.
            </p>
          </div>
          <label className="account-field">
            <span>Full name</span>
            <input
              aria-invalid={Boolean(fieldErrors.name)}
              autoComplete="name"
              className="account-input"
              defaultValue={customer.name}
              maxLength={100}
              minLength={2}
              name="name"
              onChange={() => clearFieldError("name")}
              required
            />
            {fieldErrors.name ? (
              <span className="field-error" role="alert">{fieldErrors.name}</span>
            ) : null}
          </label>
          <label className="account-field">
            <span>Email</span>
            <input
              className="account-input"
              readOnly
              type="email"
              value={customer.email}
            />
          </label>
          <label className="account-field">
            <span>Phone</span>
            <input
              aria-invalid={Boolean(fieldErrors.phone)}
              autoComplete="tel"
              className="account-input"
              maxLength={20}
              name="phone"
              onChange={() => clearFieldError("phone")}
              required
              type="tel"
            />
            {fieldErrors.phone ? (
              <span className="field-error" role="alert">{fieldErrors.phone}</span>
            ) : null}
          </label>
          <label className="account-field">
            <span>Address</span>
            <input
              aria-invalid={Boolean(fieldErrors.addressLine1)}
              autoComplete="address-line1"
              className="account-input"
              maxLength={180}
              minLength={4}
              name="addressLine1"
              onChange={() => clearFieldError("addressLine1")}
              required
            />
            {fieldErrors.addressLine1 ? (
              <span className="field-error" role="alert">
                {fieldErrors.addressLine1}
              </span>
            ) : null}
          </label>
          <label className="account-field">
            <span>Apartment, suite, etc. (optional)</span>
            <input
              autoComplete="address-line2"
              className="account-input"
              maxLength={180}
              name="addressLine2"
              onChange={() => clearFieldError("addressLine2")}
            />
          </label>
          <div className="admin-form-pair">
            <label className="account-field">
              <span>City</span>
              <input
                aria-invalid={Boolean(fieldErrors.city)}
                autoComplete="address-level2"
                className="account-input"
                maxLength={100}
                minLength={2}
                name="city"
                onChange={() => clearFieldError("city")}
                required
              />
              {fieldErrors.city ? (
                <span className="field-error" role="alert">{fieldErrors.city}</span>
              ) : null}
            </label>
            <label className="account-field">
              <span>State / region</span>
              <input
                aria-invalid={Boolean(fieldErrors.region)}
                autoComplete="address-level1"
                className="account-input"
                maxLength={100}
                minLength={2}
                name="region"
                onChange={() => clearFieldError("region")}
                required
              />
              {fieldErrors.region ? (
                <span className="field-error" role="alert">{fieldErrors.region}</span>
              ) : null}
            </label>
          </div>
          <div className="admin-form-pair">
            <label className="account-field">
              <span>Postal code</span>
              <input
                aria-invalid={Boolean(fieldErrors.postalCode)}
                autoComplete="postal-code"
                className="account-input"
                maxLength={12}
                name="postalCode"
                onChange={() => clearFieldError("postalCode")}
                required
              />
              {fieldErrors.postalCode ? (
                <span className="field-error" role="alert">
                  {fieldErrors.postalCode}
                </span>
              ) : null}
            </label>
            <label className="account-field">
              <span>Country</span>
              <input
                aria-invalid={Boolean(fieldErrors.country)}
                autoComplete="country-name"
                className="account-input"
                maxLength={80}
                name="country"
                onChange={() => clearFieldError("country")}
                required
              />
              {fieldErrors.country ? (
                <span className="field-error" role="alert">{fieldErrors.country}</span>
              ) : null}
            </label>
          </div>
          </div>
          {checkoutStep === "confirm" && confirmedAddress ? (
            <section
              aria-labelledby="checkout-address-confirmation"
              className="checkout-address-confirmation"
            >
              <div>
                <p className="section-kicker">Delivering to</p>
                <h2 id="checkout-address-confirmation">
                  {confirmedAddress.name}
                </h2>
                <p>{confirmedAddress.phone}</p>
                <p>
                  {[
                    confirmedAddress.addressLine1,
                    confirmedAddress.addressLine2,
                    confirmedAddress.city,
                    confirmedAddress.region,
                    confirmedAddress.postalCode,
                    confirmedAddress.country,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
              <button
                className="admin-text-link"
                onClick={() => setCheckoutStep("address")}
                type="button"
              >
                Edit address
              </button>
            </section>
          ) : null}
          {quoteError ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="account-message" role="alert">{quoteError}</p>
              <button
                className="admin-text-link"
                onClick={() => setQuoteRefreshTick((tick) => tick + 1)}
                type="button"
              >
                Retry quote
              </button>
            </div>
          ) : null}
          {error ? <p className="account-message" role="alert">{error}</p> : null}
          {notice ? <p className="admin-help" role="status">{notice}</p> : null}
          {pendingReference ? (
            <Link
              className="admin-text-link"
              href={`/orders/${encodeURIComponent(pendingReference)}`}
            >
              View unpaid order status
            </Link>
          ) : null}
          {paymentConfigured === false && !codEnabled ? (
            <p className="account-message" role="status">
              No payment methods are currently available. Contact the store before placing an order.
            </p>
          ) : null}
          {checkoutStep === "confirm" && (paymentConfigured || codEnabled) ? (
            <fieldset className="checkout-payment-options">
              <legend>Payment method</legend>
              {paymentConfigured ? (
                <label>
                  <input
                    checked={paymentMethod === "razorpay"}
                    disabled={isBusy || Boolean(pendingReference)}
                    name="paymentMethod"
                    onChange={() => {
                      idempotencyKey.current = "";
                      setPaymentMethod("razorpay");
                    }}
                    type="radio"
                    value="razorpay"
                  />
                  Pay online with Razorpay
                </label>
              ) : null}
              {codEnabled ? (
                <label>
                  <input
                    checked={paymentMethod === "cash_on_delivery"}
                    disabled={isBusy || Boolean(pendingReference)}
                    name="paymentMethod"
                    onChange={() => {
                      idempotencyKey.current = "";
                      setPaymentMethod("cash_on_delivery");
                    }}
                    type="radio"
                    value="cash_on_delivery"
                  />
                  Cash on delivery
                </label>
              ) : null}
            </fieldset>
          ) : null}
          {checkoutStep === "address" ? (
            <button
              className="admin-primary-action"
              disabled={!quote || !quoteIsCurrent || !quote.allInStock}
              onClick={continueToConfirm}
              type="button"
            >
              Continue to confirm
            </button>
          ) : null}
          {checkoutStep === "confirm" ? (
          <button
            className="admin-primary-action"
            disabled={
              isBusy ||
              !quote ||
              !quoteIsCurrent ||
              !quote.allInStock ||
              (paymentMethod === "razorpay"
                ? paymentConfigured !== true
                : !codEnabled)
            }
          >
            {isBusy
              ? paymentMethod === "cash_on_delivery"
                ? "Placing your order…"
                : "Preparing secure payment…"
              : pendingReference
                ? paymentMethod === "cash_on_delivery"
                  ? "Place cash on delivery order"
                  : "Retry payment with Razorpay"
                : paymentMethod === "cash_on_delivery"
                  ? "Place cash on delivery order"
                  : "Confirm & pay online"}
          </button>
          ) : null}
        </form>

        <aside className="h-fit border border-store-line bg-white p-5">
          <h2 className="text-lg font-medium">Order summary</h2>
          {quote && !quoteIsCurrent ? (
            <p className="admin-help mt-3" role="status">
              Updating prices and availability. Your order cannot be submitted
              until the latest check completes.
            </p>
          ) : null}
          {quote ? (
            <>
              <ul className="checkout-items">
                {quote.items.map((item) => (
                  <li className="checkout-item" key={item.id}>
                    <div className="checkout-item__image">
                      {item.image ? (
                        <StoreImage
                          alt={item.imageAlt}
                          fill
                          sizes="56px"
                          src={item.image}
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <p className="checkout-item__name">{item.name}</p>
                      <p className="checkout-item__meta">
                        Qty {item.quantity}
                        {!item.inStock ? " · Not enough stock" : ""}
                      </p>
                    </div>
                    <span className="checkout-item__price">
                      {formatPrice(item.lineTotalPaise)}
                    </span>
                  </li>
                ))}
              </ul>
              {!quote.allInStock ? (
                <p className="account-message mt-4" role="alert">
                  One or more items do not have enough stock.{" "}
                  <Link className="underline" href="/cart">
                    Update your bag
                  </Link>
                </p>
              ) : null}
              <div className="mt-5 flex justify-between text-sm">
                <span className="text-store-muted">Subtotal</span>
                <span>{formatPrice(quote.subtotalPaise)}</span>
              </div>
              <div className="mt-3 flex justify-between text-sm">
                <span className="text-store-muted">Delivery</span>
                <span>
                  {quote.shippingPaise
                    ? formatPrice(quote.shippingPaise)
                    : "Free"}
                </span>
              </div>
              <div className="mt-4 flex justify-between border-t border-store-line pt-4 text-sm font-medium">
                <span>Total</span>
                <span>{formatPrice(quote.totalPaise)}</span>
              </div>
              {quote.shippingPolicy.isSample ? (
                <p className="admin-help mt-4">
                  Sample delivery:{" "}
                  {formatPrice(quote.shippingPolicy.deliveryChargePaise)} below{" "}
                  {formatPrice(quote.shippingPolicy.freeShippingThresholdPaise)};
                  free at or above that amount. Update these rates before
                  launch.
                </p>
              ) : null}
            </>
          ) : (
            <p className="admin-help mt-4" role="status">
              {quoteError || "Checking current prices and stock…"}
            </p>
          )}
          <Link
            className="mt-5 block text-center text-xs text-store-muted underline underline-offset-4"
            href="/cart"
          >
            Return to bag
          </Link>
        </aside>
      </div>
    </main>
  );
}
