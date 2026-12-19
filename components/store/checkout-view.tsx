"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { useCart } from "@/components/store/cart-provider";
import { BrandLogo } from "@/components/store/brand-logo";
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
import { checkoutMotion } from "@/components/store/motion-config";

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
    isFreeGift?: boolean;
  }[];
  subtotalPaise: number;
  discountPaise: number;
  couponCode: string | null;
  couponPercent: number | null;
  couponError: string;
  codAdvancePaise: number;
  codEnabled: boolean;
  coupons: {
    id: string;
    code: string;
    discountPercent: number;
    minimumSubtotalPaise: number;
    isEligible: boolean;
    remainingPaise: number;
    freeGiftName: string | null;
  }[];
  shippingPaise: number;
  totalPaise: number;
  allInStock: boolean;
  shippingPolicy: {
    deliveryChargePaise: number;
    freeShippingThresholdPaise: number;
  };
};

type PaymentMethod = "razorpay" | "cash_on_delivery";
type CheckoutStage = Exclude<CheckoutStep, "bag">;
type CheckoutField = keyof typeof addressSchema.shape;
const checkoutStages: CheckoutStage[] = [
  "details",
  "delivery",
  "payment",
  "review",
];

function isCheckoutStage(value: unknown): value is CheckoutStage {
  return (
    typeof value === "string" && checkoutStages.includes(value as CheckoutStage)
  );
}

const detailsSchema = addressSchema.pick({ name: true, phone: true });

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
  const [selectedCouponCode, setSelectedCouponCode] = useState("");
  const [couponsDialogOpen, setCouponsDialogOpen] = useState(false);
  const couponsDialogRef = useRef<HTMLDialogElement>(null);
  const [paymentConfigured, setPaymentConfigured] = useState<boolean | null>(
    null,
  );
  const [paymentSetupError, setPaymentSetupError] = useState("");
  const [paymentSetupAttempt, setPaymentSetupAttempt] = useState(0);
  const [codConfigured, setCodConfigured] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("razorpay");
  const [error, setError] = useState("");
  const [shakeForm, setShakeForm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressesError, setAddressesError] = useState("");
  const [addressesRefreshTick, setAddressesRefreshTick] = useState(0);
  const [addressBusy, setAddressBusy] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStage>("details");
  const [confirmedAddress, setConfirmedAddress] = useState<ReturnType<
    typeof addressSchema.parse
  > | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [pendingReference, setPendingReference] = useState("");
  const [orderStage, setOrderStage] = useState<
    "idle" | "confirming" | "success"
  >("idle");
  const [completedOrder, setCompletedOrder] = useState<{
    reference: string;
    paymentMethod: PaymentMethod;
    emailNotification: "scheduled" | "not_sent";
  } | null>(null);
  const [completedQuote, setCompletedQuote] = useState<Quote | null>(null);
  const [copiedReference, setCopiedReference] = useState(false);

  useEffect(() => {
    const dialog = couponsDialogRef.current;
    if (!dialog) return;
    if (couponsDialogOpen && !dialog.open) dialog.showModal();
    if (!couponsDialogOpen && dialog.open) dialog.close();
  }, [couponsDialogOpen]);
  const formRef = useRef<HTMLFormElement>(null);
  const shakeTimer = useRef<number | null>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const returnToReviewRef = useRef(false);
  const idempotencyKey = useRef("");
  const submittingRef = useRef(false);
  const confirmationStartedAt = useRef<number | null>(null);
  const previousTotalRef = useRef<number | null>(null);
  const itemsKey = JSON.stringify(
    items.map(({ productId, quantity }) => [productId, quantity]),
  );
  const quoteRequestKey = `${itemsKey}:${selectedCouponCode}`;
  const idempotencyStorageKey = `morrow-order-idempotency:${paymentMethod}:${quoteRequestKey}`;
  const idempotencyStorageKeyRef = useRef(idempotencyStorageKey);

  useEffect(() => {
    idempotencyStorageKeyRef.current = idempotencyStorageKey;
    idempotencyKey.current = "";
  }, [idempotencyStorageKey]);

  useEffect(() => {
    window.history.replaceState(
      {
        ...window.history.state,
        checkoutStep: "details",
      },
      "",
      window.location.href,
    );

    function restoreStep(event: PopStateEvent) {
      if (isCheckoutStage(event.state?.checkoutStep)) {
        setCheckoutStep(event.state.checkoutStep);
      }
    }
    window.addEventListener("popstate", restoreStep);
    return () => window.removeEventListener("popstate", restoreStep);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() =>
      stepHeadingRef.current?.focus(),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [checkoutStep]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const updateKeyboardOffset = () => {
      const offset = Math.max(
        0,
        window.innerHeight - viewport.height - viewport.offsetTop,
      );
      document.documentElement.style.setProperty(
        "--checkout-keyboard-offset",
        `${offset}px`,
      );
    };
    updateKeyboardOffset();
    viewport.addEventListener("resize", updateKeyboardOffset);
    viewport.addEventListener("scroll", updateKeyboardOffset);
    return () => {
      viewport.removeEventListener("resize", updateKeyboardOffset);
      viewport.removeEventListener("scroll", updateKeyboardOffset);
      document.documentElement.style.removeProperty(
        "--checkout-keyboard-offset",
      );
    };
  }, []);

  useEffect(
    () => () => {
      if (shakeTimer.current !== null) window.clearTimeout(shakeTimer.current);
    },
    [],
  );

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
        setCodConfigured(isCodEnabled);
        setPaymentSetupError("");
        if (!configured && isCodEnabled) {
          setPaymentMethod("cash_on_delivery");
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setPaymentConfigured(null);
          setPaymentSetupError(
            reason instanceof Error
              ? "Payment setup could not be checked. Retry before continuing."
              : "Payment setup could not be checked. Retry before continuing.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [paymentSetupAttempt]);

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
      router.replace(`/orders/${encodeURIComponent(completedOrder.reference)}`);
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
      body: JSON.stringify({ items: requestItems, couponCode: selectedCouponCode || undefined }),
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
          setNotice("Your order total changed. Review the updated summary before placing your order.");
          idempotencyKey.current = "";
          removeStorageItem(
            getSafeSessionStorage(),
            idempotencyStorageKeyRef.current,
          );
        }
        previousTotalRef.current = result.totalPaise;
        setQuoteState({ key: quoteRequestKey, quote: result, error: "" });
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setQuoteState({
          key: quoteRequestKey,
          quote: null,
          error:
            reason instanceof Error
              ? reason.message
              : "Could not calculate your order.",
        });
      });

    return () => controller.abort();
  }, [items, itemsKey, quoteRequestKey, quoteRefreshTick, selectedCouponCode]);

  const quoteIsCurrent = quoteState.key === quoteRequestKey;
  const quote = items.length ? quoteState.quote : null;
  const advance = quote?.codAdvancePaise ?? 0;
  const codEnabled = Boolean(codConfigured && quote?.codEnabled &&
    (!advance || (paymentConfigured && quote.totalPaise > advance)));
  const payingAdvance = paymentMethod === "cash_on_delivery" && advance > 0;
  const paymentLabel = payingAdvance
    ? "Pay " + formatPrice(advance) + " advance"
    : paymentMethod === "cash_on_delivery"
      ? "Place COD order"
      : pendingReference ? "Retry online payment" : "Pay " + (quote ? formatPrice(quote.totalPaise) : "");
  const quoteError = items.length && quoteIsCurrent ? quoteState.error : "";

  function startOrderConfirmation() {
    confirmationStartedAt.current = window.performance.now();
    setOrderStage("confirming");
  }

  function goToStep(step: CheckoutStage) {
    if (step === checkoutStep) return;
    window.history.pushState(
      { ...window.history.state, checkoutStep: step },
      "",
      window.location.href,
    );
    setCheckoutStep(step);
  }

  function focusFirstInvalid(errors: Record<string, string>) {
    const firstField = Object.keys(errors)[0];
    if (!firstField) return;
    window.requestAnimationFrame(() => {
      const field = formRef.current?.elements.namedItem(firstField);
      if (field instanceof HTMLElement) field.focus();
    });
  }

  function shakeCheckoutForm() {
    setShakeForm(false);
    window.requestAnimationFrame(() => setShakeForm(true));
    if (shakeTimer.current !== null) window.clearTimeout(shakeTimer.current);
    shakeTimer.current = window.setTimeout(() => setShakeForm(false), 420);
  }

  function validateField(field: CheckoutField) {
    const control = formRef.current?.elements.namedItem(field);
    const value = control instanceof HTMLInputElement ? control.value : "";
    const result = addressSchema.shape[field].safeParse(value);
    setFieldErrors((current) => {
      const next = { ...current };
      if (result.success) delete next[field];
      else next[field] = result.error.issues[0]?.message ?? "Check this field.";
      return next;
    });
  }

  async function finishOrder(
    reference: string,
    method: PaymentMethod,
    totals?: Pick<Quote, "subtotalPaise" | "discountPaise" | "couponCode" | "couponPercent" | "shippingPaise" | "totalPaise">,
    emailNotification: "scheduled" | "not_sent" = "not_sent",
  ) {
    const startedAt = confirmationStartedAt.current;
    const remainingMs =
      startedAt === null
        ? 0
        : Math.max(
            0,
            MIN_CONFIRMATION_SCREEN_MS - (window.performance.now() - startedAt),
          );
    if (remainingMs > 0) {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, remainingMs);
      });
    }

    confirmationStartedAt.current = null;
    setIsDirty(false);
    removeStorageItem(getSafeSessionStorage(), idempotencyStorageKey);
    if (quoteState.key === quoteRequestKey && quoteState.quote) {
      setCompletedQuote({
        ...quoteState.quote,
        ...totals,
      });
    }
    clearCart();
    setOrderStage("success");
    setCompletedOrder({ reference, paymentMethod: method, emailNotification });
  }

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checkoutStep !== "review") return;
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
      const errors = formatZodFieldErrors(parsedAddress.error);
      setFieldErrors(errors);
      setError("Please check the highlighted delivery fields.");
      shakeCheckoutForm();
      focusFirstInvalid(errors);
      return;
    }

    if (
      (paymentMethod === "razorpay" && !paymentConfigured) ||
      (paymentMethod === "cash_on_delivery" && !codEnabled)
    ) {
      setError(
        "That payment method is currently unavailable. No order was created.",
      );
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
          expectedCodAdvancePaise: paymentMethod === "cash_on_delivery" ? advance : undefined,
          couponCode: selectedCouponCode || undefined,
          items: items.map(({ productId, quantity }) => ({
            productId,
            quantity,
          })),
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

      const { order, inventoryReservationMinutes, emailNotification } = orderBody as {
        order: {
          publicReference: string;
          status: string;
          paymentProvider: string;
          paymentStatus: string;
          codAdvancePaise: number;
          subtotalPaise: number;
          discountPaise: number;
          couponCode: string | null;
          couponPercent: number | null;
          shippingPaise: number;
          totalPaise: number;
        };
        inventoryReservationMinutes: number;
        emailNotification?: "scheduled" | "not_sent";
      };
      setPendingReference(order.publicReference);
      const orderPaymentMethod: PaymentMethod =
        order.paymentProvider === "cash_on_delivery"
          ? "cash_on_delivery"
          : "razorpay";
      setPaymentMethod(orderPaymentMethod);

      if (["cancelled", "expired", "payment_review"].includes(order.status)) {
        if (order.status !== "payment_review") {
          idempotencyKey.current = "";
          removeStorageItem(getSafeSessionStorage(), idempotencyStorageKey);
          setPendingReference("");
        }
        throw new Error(order.status === "payment_review"
          ? "Payment received for review. Please do not pay again."
          : "This reservation has ended. Review your bag and try again.");
      }
      if (orderPaymentMethod !== paymentMethod || order.totalPaise !== quote.totalPaise ||
          order.codAdvancePaise !== (payingAdvance ? advance : 0)) {
        throw new Error("Your saved order has different payment terms. Open the order to review them.");
      }
      if ((order.status === "confirmed" && order.paymentStatus === "cod_due") ||
          (order.status === "paid" && order.paymentStatus === "paid")) {
        await finishOrder(
          order.publicReference,
          orderPaymentMethod,
          order,
          emailNotification ?? "not_sent",
        );
        return;
      }

      if (order.status !== "pending_payment" || order.paymentStatus !== "pending") {
        throw new Error("Check this order’s current status before continuing.");
      }
      const paymentResponse = await fetchWithTimeout(
        `/api/orders/${encodeURIComponent(order.publicReference)}/payment`,
        { method: "POST" },
      );
      const paymentBody: unknown = await paymentResponse
        .json()
        .catch(() => null);
      if (!paymentResponse.ok) {
        throw new Error(extractErrorMessage(paymentBody, "Check your order status before retrying payment."));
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
        name: "Tulsimalas",
        description: `${payingAdvance ? "COD advance" : "Order"} ${order.publicReference}`,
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
              emailNotification?: "scheduled";
            };
            if (status.status === "payment_review") {
              throw new Error("Payment received for review. Please do not pay again.");
            }
            if (payingAdvance
              ? status.status !== "confirmed" || status.paymentStatus !== "cod_due"
              : status.status !== "paid" || status.paymentStatus !== "paid") {
              confirmationStartedAt.current = null;
              setOrderStage("idle");
              setNotice(
                "Payment is not confirmed yet. Your order is not marked paid.",
              );
              return;
            }
            await finishOrder(
              order.publicReference,
              orderPaymentMethod,
              order,
              status.emailNotification ?? "not_sent",
            );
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
        reason instanceof Error
          ? reason.message
          : "Could not place your order.",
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
        reason instanceof Error
          ? reason.message
          : "Could not save this address.",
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

  function clearFieldError(field: CheckoutField) {
    setIsDirty(true);
    if (checkoutStep === "review") {
      goToStep(field === "name" || field === "phone" ? "details" : "delivery");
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

  function continueToDelivery() {
    setError("");
    setFieldErrors({});
    const form = formRef.current;
    if (!form) return;

    const formData = new FormData(form);
    const result = detailsSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      phone: String(formData.get("phone") ?? ""),
    });
    if (!result.success) {
      const errors = formatZodFieldErrors(result.error);
      setFieldErrors(errors);
      setError("Please check your contact details.");
      shakeCheckoutForm();
      focusFirstInvalid(errors);
      return;
    }

    if (returnToReviewRef.current) {
      if (confirmedAddress) {
        setConfirmedAddress({
          ...confirmedAddress,
          name: result.data.name,
          phone: result.data.phone,
        });
      }
      returnToReviewRef.current = false;
      goToStep("review");
    } else {
      goToStep("delivery");
    }
    setError("");
  }

  function continueToPayment() {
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
      const errors = formatZodFieldErrors(result.error);
      setFieldErrors(errors);
      setError("Please check the highlighted delivery fields.");
      shakeCheckoutForm();
      focusFirstInvalid(errors);
      return;
    }
    setConfirmedAddress(result.data);
    if (returnToReviewRef.current) {
      returnToReviewRef.current = false;
      goToStep("review");
    } else {
      goToStep("payment");
    }
  }

  function continueToReview() {
    setError("");
    if (
      (paymentMethod === "razorpay" && paymentConfigured !== true) ||
      (paymentMethod === "cash_on_delivery" && !codEnabled)
    ) {
      setError(
        "That payment method is currently unavailable. No order was created.",
      );
      return;
    }
    if (!quote || !quoteIsCurrent || !quote.allInStock) {
      setError("Refresh your cart and check availability before continuing.");
      return;
    }
    returnToReviewRef.current = false;
    goToStep("review");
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
      <main className="page-shell route-state-page checkout-confirmation">
        <section
          aria-labelledby="checkout-success-title"
          aria-live="polite"
          className="checkout-confirmation__content checkout-success--complete"
        >
          <div aria-hidden="true" className="checkout-confirmation__ring">
            <svg fill="none" height="38" viewBox="0 0 40 40" width="38">
              <circle
                className="checkout-confirmation__beads"
                cx="20"
                cy="20"
                r="16"
              />
              <path
                d="m11 20 6 6 12-13"
                className="checkout-confirmation__check"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.2"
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
              ? completedQuote?.codAdvancePaise
                ? `Advance received ${formatPrice(completedQuote.codAdvancePaise)}. Please pay ${formatPrice(completedQuote.totalPaise - completedQuote.codAdvancePaise)} on delivery.`
                : "Your order is confirmed. Payment is due when it arrives."
              : "Your payment is confirmed and your order has been placed."}
          </p>
          {completedOrder.emailNotification === "scheduled" ? (
            <p className="checkout-confirmation__email-status">
              A confirmation email is being sent to your account email.
            </p>
          ) : null}
          <p className="checkout-success__reference">
            Order reference
            <span className="checkout-confirmation__reference-row">
              <strong>{completedOrder.reference}</strong>
              <button
                aria-label={
                  copiedReference
                    ? "Order reference copied"
                    : "Copy order reference"
                }
                className={`checkout-confirmation__copy${copiedReference ? " is-copied" : ""}`}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      completedOrder.reference,
                    );
                    setCopiedReference(true);
                    window.setTimeout(() => setCopiedReference(false), 1800);
                  } catch {
                    setNotice("Copy is unavailable in this browser.");
                  }
                }}
                type="button"
              >
                {copiedReference ? "Copied" : "Copy"}
              </button>
            </span>
          </p>
          <p className="checkout-success__redirect">
            This page will return to your order details automatically in 3
            minutes.
          </p>
          {completedQuote ? (
            <div className="checkout-confirmation__receipt">
              <h2>Order receipt</h2>
              {completedQuote.items.map((item, index) => (
                <p
                  className="checkout-confirmation__line"
                  key={`${item.id}-${item.isFreeGift ? "gift" : "item"}`}
                  style={
                    {
                      "--receipt-line-delay": `${index * checkoutMotion.receiptLineStaggerMs}ms`,
                    } as CSSProperties
                  }
                >
                  <span>
                    {item.name} × {item.quantity}
                  </span>
                  <strong>{item.isFreeGift ? "Free" : formatPrice(item.lineTotalPaise)}</strong>
                </p>
              ))}
              <p className="checkout-confirmation__line">
                <span>Subtotal</span>
                <strong>{formatPrice(completedQuote.subtotalPaise)}</strong>
              </p>
              {completedQuote.discountPaise > 0 ? (
                <p className="checkout-confirmation__line checkout-confirmation__line--discount">
                  <span>{completedQuote.couponCode} ({completedQuote.couponPercent}% off)</span>
                  <strong>−{formatPrice(completedQuote.discountPaise)}</strong>
                </p>
              ) : null}
              {completedQuote.couponCode && completedQuote.discountPaise === 0 ? <p className="checkout-confirmation__line checkout-confirmation__line--discount"><span>{completedQuote.couponCode} · Free gift applied</span><strong>Free</strong></p> : null}
              <p className="checkout-confirmation__line">
                <span>Delivery</span>
                <strong>
                  {completedQuote.shippingPaise
                    ? formatPrice(completedQuote.shippingPaise)
                    : "Free"}
                </strong>
              </p>
              <p className="checkout-confirmation__line checkout-confirmation__line--total">
                <span>Total</span>
                <strong>{formatPrice(completedQuote.totalPaise)}</strong>
              </p>
            </div>
          ) : null}
          <div className="status-panel__actions">
            <Link className="status-panel__action is-secondary" href="/">
              Continue shopping
            </Link>
            <Link
              className="status-panel__action"
              href={`/orders/${encodeURIComponent(completedOrder.reference)}`}
            >
              View order &amp; status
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
    <main
      className="page-shell checkout-page"
      style={
        {
          "--checkout-step-duration": `${checkoutMotion.stepTransitionMs}ms`,
          "--checkout-ring-duration": `${checkoutMotion.confirmationRingMs}ms`,
        } as CSSProperties
      }
    >
      <header className="checkout-page__heading">
        <p className="section-kicker">Secure checkout</p>
        <h1 className="checkout-page__title" ref={stepHeadingRef} tabIndex={-1}>
          {
            {
              details: "Your details",
              delivery: "Delivery address",
              payment: "Payment",
              review: "Review your order",
            }[checkoutStep]
          }
        </h1>
        <CheckoutProgress currentStep={checkoutStep} onStepChange={goToStep} />
      </header>
      <div className="checkout-layout">
        <form
          className={`checkout-form${shakeForm ? " is-shaking" : ""}`}
          noValidate
          onSubmit={placeOrder}
          ref={formRef}
        >
          <div
            hidden={checkoutStep !== "details" && checkoutStep !== "delivery"}
          >
            <div hidden={checkoutStep !== "delivery"}>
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
                              {address.city}, {address.region}{" "}
                              {address.postalCode}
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
                    <p className="account-message" role="status">
                      {addressesError}
                    </p>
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
            </div>
            <div
              className="checkout-step-panel checkout-fields"
              hidden={checkoutStep !== "details"}
            >
              <h2 className="checkout-step-panel__title">Contact details</h2>
              <label className="account-field">
                <span>Full name</span>
                <input
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={
                    fieldErrors.name ? "checkout-name-error" : undefined
                  }
                  autoComplete="name"
                  className="account-input"
                  defaultValue={customer.name}
                  maxLength={100}
                  minLength={2}
                  name="name"
                  onChange={() => clearFieldError("name")}
                  onBlur={() => validateField("name")}
                  placeholder=" "
                  required
                />
                {fieldErrors.name ? (
                  <span
                    className="field-error"
                    id="checkout-name-error"
                    role="alert"
                  >
                    {fieldErrors.name}
                  </span>
                ) : null}
              </label>
              <label className="account-field">
                <span>Email</span>
                <input
                  autoComplete="email"
                  className="account-input"
                  placeholder=" "
                  readOnly
                  type="email"
                  value={customer.email}
                />
              </label>
              <label className="account-field">
                <span>Phone</span>
                <input
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={
                    fieldErrors.phone ? "checkout-phone-error" : undefined
                  }
                  autoComplete="tel"
                  className="account-input"
                  inputMode="numeric"
                  maxLength={10}
                  name="phone"
                  onChange={(event) => {
                    event.currentTarget.value = event.currentTarget.value
                      .replace(/\D/g, "")
                      .slice(0, 10);
                    clearFieldError("phone");
                  }}
                  onBlur={() => validateField("phone")}
                  placeholder=" "
                  required
                  type="tel"
                />
                {fieldErrors.phone ? (
                  <span
                    className="field-error"
                    id="checkout-phone-error"
                    role="alert"
                  >
                    {fieldErrors.phone}
                  </span>
                ) : null}
              </label>
            </div>
            <div
              className="checkout-step-panel checkout-fields"
              hidden={checkoutStep !== "delivery"}
            >
              <h2 className="checkout-step-panel__title">Delivery address</h2>
              <label className="account-field">
                <span>Address</span>
                <input
                  aria-invalid={Boolean(fieldErrors.addressLine1)}
                  aria-describedby={
                    fieldErrors.addressLine1
                      ? "checkout-address-error"
                      : undefined
                  }
                  autoComplete="address-line1"
                  className="account-input"
                  maxLength={180}
                  minLength={4}
                  name="addressLine1"
                  onChange={() => clearFieldError("addressLine1")}
                  onBlur={() => validateField("addressLine1")}
                  placeholder=" "
                  required
                />
                {fieldErrors.addressLine1 ? (
                  <span
                    className="field-error"
                    id="checkout-address-error"
                    role="alert"
                  >
                    {fieldErrors.addressLine1}
                  </span>
                ) : null}
              </label>
              <label className="account-field">
                <span>Apartment, suite, etc. (optional)</span>
                <input
                  aria-invalid={Boolean(fieldErrors.addressLine2)}
                  aria-describedby={
                    fieldErrors.addressLine2
                      ? "checkout-address2-error"
                      : undefined
                  }
                  autoComplete="address-line2"
                  className="account-input"
                  maxLength={180}
                  name="addressLine2"
                  onChange={() => clearFieldError("addressLine2")}
                  onBlur={() => validateField("addressLine2")}
                  placeholder=" "
                />
                {fieldErrors.addressLine2 ? (
                  <span
                    className="field-error"
                    id="checkout-address2-error"
                    role="alert"
                  >
                    {fieldErrors.addressLine2}
                  </span>
                ) : null}
              </label>
              <div className="admin-form-pair">
                <label className="account-field">
                  <span>City</span>
                  <input
                    aria-invalid={Boolean(fieldErrors.city)}
                    aria-describedby={
                      fieldErrors.city ? "checkout-city-error" : undefined
                    }
                    autoComplete="address-level2"
                    className="account-input"
                    maxLength={100}
                    minLength={2}
                    name="city"
                    onChange={() => clearFieldError("city")}
                    onBlur={() => validateField("city")}
                    placeholder=" "
                    required
                  />
                  {fieldErrors.city ? (
                    <span
                      className="field-error"
                      id="checkout-city-error"
                      role="alert"
                    >
                      {fieldErrors.city}
                    </span>
                  ) : null}
                </label>
                <label className="account-field">
                  <span>State / region</span>
                  <input
                    aria-invalid={Boolean(fieldErrors.region)}
                    aria-describedby={
                      fieldErrors.region ? "checkout-region-error" : undefined
                    }
                    autoComplete="address-level1"
                    className="account-input"
                    maxLength={100}
                    minLength={2}
                    name="region"
                    onChange={() => clearFieldError("region")}
                    onBlur={() => validateField("region")}
                    placeholder=" "
                    required
                  />
                  {fieldErrors.region ? (
                    <span
                      className="field-error"
                      id="checkout-region-error"
                      role="alert"
                    >
                      {fieldErrors.region}
                    </span>
                  ) : null}
                </label>
              </div>
              <div className="admin-form-pair">
                <label className="account-field">
                  <span>Postal code</span>
                  <input
                    aria-invalid={Boolean(fieldErrors.postalCode)}
                    aria-describedby={
                      fieldErrors.postalCode
                        ? "checkout-postal-error"
                        : undefined
                    }
                    autoComplete="postal-code"
                    className="account-input"
                    inputMode="numeric"
                    maxLength={6}
                    name="postalCode"
                    onChange={(event) => {
                      event.currentTarget.value = event.currentTarget.value
                        .replace(/\D/g, "")
                        .slice(0, 6);
                      clearFieldError("postalCode");
                    }}
                    onBlur={() => validateField("postalCode")}
                    placeholder=" "
                    required
                  />
                  {fieldErrors.postalCode ? (
                    <span
                      className="field-error"
                      id="checkout-postal-error"
                      role="alert"
                    >
                      {fieldErrors.postalCode}
                    </span>
                  ) : null}
                </label>
                <label className="account-field">
                  <span>Country</span>
                  <input
                    aria-invalid={Boolean(fieldErrors.country)}
                    aria-describedby={
                      fieldErrors.country ? "checkout-country-error" : undefined
                    }
                    autoComplete="country-name"
                    className="account-input"
                    maxLength={80}
                    name="country"
                    onChange={() => clearFieldError("country")}
                    onBlur={() => validateField("country")}
                    placeholder=" "
                    required
                  />
                  {fieldErrors.country ? (
                    <span
                      className="field-error"
                      id="checkout-country-error"
                      role="alert"
                    >
                      {fieldErrors.country}
                    </span>
                  ) : null}
                </label>
              </div>
            </div>
          </div>
          {checkoutStep === "review" && confirmedAddress ? (
            <section className="checkout-review-card">
              <div>
                <p className="section-kicker">Contact</p>
                <h2>{confirmedAddress.name}</h2>
                <p>{customer.email}</p>
                <p>{confirmedAddress.phone}</p>
              </div>
              <button
                className="admin-text-link"
                onClick={() => {
                  returnToReviewRef.current = true;
                  goToStep("details");
                }}
                type="button"
              >
                Edit details
              </button>
            </section>
          ) : null}
          {checkoutStep === "review" && confirmedAddress ? (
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
                onClick={() => {
                  returnToReviewRef.current = true;
                  goToStep("delivery");
                }}
                type="button"
              >
                Edit address
              </button>
            </section>
          ) : null}
          {quoteError ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="account-message" role="alert">
                {quoteError}
              </p>
              <button
                className="admin-text-link"
                onClick={() => setQuoteRefreshTick((tick) => tick + 1)}
                type="button"
              >
                Retry quote
              </button>
            </div>
          ) : null}
          {error ? (
            <p className="account-message" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="admin-help" role="status">
              {notice}
            </p>
          ) : null}
          {pendingReference ? (
            <Link
              className="admin-text-link"
              href={`/orders/${encodeURIComponent(pendingReference)}`}
            >
              View order status
            </Link>
          ) : null}
          {paymentConfigured === false && !codEnabled ? (
            <p className="account-message" role="status">
              No payment methods are currently available. Contact the store
              before placing an order.
            </p>
          ) : null}
          {paymentConfigured === null ? (
            <div className="account-message" role="status">
              <p>{paymentSetupError || "Checking available payment methods…"}</p>
              {paymentSetupError ? (
                <button
                  className="admin-text-link mt-2"
                  onClick={() => {
                    setPaymentSetupError("");
                    setPaymentSetupAttempt((attempt) => attempt + 1);
                  }}
                  type="button"
                >
                  Retry payment setup check
                </button>
              ) : null}
            </div>
          ) : null}
          {checkoutStep === "payment" && quote?.codEnabled && advance > 0 && !codEnabled ? (
            <p className="admin-help">{quote.totalPaise <= advance
              ? "For bills of ₹70 or less, please pay online in full."
              : "COD requires an online advance. Online payment is currently unavailable."}</p>
          ) : null}
          {checkoutStep === "payment" && (paymentConfigured || codEnabled) ? (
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
                  {advance ? "Cash on delivery · Pay " + formatPrice(advance) + " online now" : "Cash on delivery"}
                </label>
              ) : null}
            </fieldset>
          ) : null}
          {checkoutStep === "review" ? (
            <section className="checkout-review-card">
              <div>
                <p className="section-kicker">Payment</p>
                <h2>
                  {paymentMethod === "cash_on_delivery"
                    ? payingAdvance ? "Cash on delivery with online advance" : "Cash on delivery"
                    : "Razorpay secure payment"}
                </h2>
              </div>
              <button
                className="admin-text-link"
                onClick={() => {
                  returnToReviewRef.current = true;
                  goToStep("payment");
                }}
                type="button"
              >
                Edit payment
              </button>
            </section>
          ) : null}
          {checkoutStep === "details" ? (
            <button
              className="checkout-action"
              disabled={!quote || !quoteIsCurrent || !quote.allInStock}
              onClick={continueToDelivery}
              type="button"
            >
              Continue to delivery
            </button>
          ) : null}
          {checkoutStep === "delivery" ? (
            <button
              className="checkout-action"
              disabled={!quote || !quoteIsCurrent || !quote.allInStock}
              onClick={continueToPayment}
              type="button"
            >
              Continue to payment
            </button>
          ) : null}
          {checkoutStep === "payment" ? (
            <button
              className="checkout-action"
              disabled={
                !quote ||
                !quoteIsCurrent ||
                !quote.allInStock ||
                (paymentMethod === "razorpay"
                  ? paymentConfigured !== true
                  : !codEnabled)
              }
              onClick={continueToReview}
              type="button"
            >
              Review your order
            </button>
          ) : null}
          {checkoutStep === "review" ? (
            <button
              className="checkout-action checkout-action--pay"
              type="submit"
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
              {isBusy ? (
                <span aria-hidden="true" className="checkout-action__spinner" />
              ) : null}
              <span>
                {isBusy ? "Preparing your order…" : paymentLabel}
              </span>
            </button>
          ) : null}
        </form>

        <aside aria-label="Order summary" className="checkout-summary">
          <details className="checkout-summary__details" open>
            <summary className="checkout-summary__toggle">
              <span>Order summary</span>
              <strong>
                {quote ? formatPrice(quote.totalPaise) : "Checking…"}
              </strong>
            </summary>
            <div className="checkout-receipt">
              <p className="checkout-receipt__mark">
                <BrandLogo
                  alt="Tulsimalas"
                  className="checkout-receipt__logo"
                />
                <span>/ Checkout</span>
              </p>
              {quote && !quoteIsCurrent ? (
                <p className="admin-help" role="status">
                  Updating prices and availability. Your order cannot be
                  submitted until the latest check completes.
                </p>
              ) : null}
              {quote ? (
                <>
                  <ul className="checkout-items">
                    {quote.items.map((item) => (
                      <li className="checkout-item" key={`${item.id}-${item.isFreeGift ? "gift" : "item"}`}>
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
                            {item.isFreeGift ? " · Free gift" : ""}
                            {!item.inStock ? " · Quantity unavailable" : ""}
                          </p>
                        </div>
                        <span className="checkout-item__price">
                          {item.isFreeGift ? "Free" : formatPrice(item.lineTotalPaise)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {!quote.allInStock ? (
                    <p className="account-message mt-4" role="alert">
                      One or more selected quantities are unavailable.{" "}
                      <Link className="underline" href="/cart">
                        Update your bag
                      </Link>
                    </p>
                  ) : null}
                  {quote.coupons.length || selectedCouponCode ? (
                    <section aria-label="Unlocked offers" className="checkout-coupons">
                      <div className="checkout-coupons__heading">
                        <div><p className="section-kicker">Offers</p><h3>Unlocked for this order</h3></div>
                        <button className="checkout-coupons__browse" onClick={() => setCouponsDialogOpen(true)} type="button">All offers ({quote.coupons.length})</button>
                      </div>
                      {quote.coupons.filter((coupon) => coupon.isEligible).map((coupon) => {
                        const applied = quote.couponCode === coupon.code;
                        return (
                          <article className={`checkout-coupon checkout-coupon--unlocked${applied ? " is-applied" : ""}`} key={coupon.id}>
                            <div className="checkout-coupon__topline"><strong>{coupon.code}</strong><span>{coupon.discountPercent}% off</span></div>
                            {coupon.freeGiftName ? <p>Free gift: <strong>{coupon.freeGiftName}</strong></p> : <p>Unlocked for your order</p>}
                            <button className="checkout-coupon__action" disabled={applied || !quoteIsCurrent} onClick={() => { setSelectedCouponCode(coupon.code); idempotencyKey.current = ""; }} type="button">{applied ? "Applied" : "Apply offer"}</button>
                          </article>
                        );
                      })}
                      {quote.coupons.every((coupon) => !coupon.isEligible) ? <p className="admin-help">No offers unlocked yet. Browse all offers to see what you can unlock.</p> : null}
                      {quote.couponError ? <p className="checkout-coupons__error" role="alert">{quote.couponError}</p> : null}
                      <dialog aria-labelledby="checkout-offers-title" className="checkout-offers-dialog" onClose={() => setCouponsDialogOpen(false)} ref={couponsDialogRef}>
                        <div className="checkout-offers-dialog__heading"><div><p className="section-kicker">Offers</p><h2 id="checkout-offers-title">All coupons and gifts</h2></div><button aria-label="Close offers" className="checkout-offers-dialog__close" onClick={() => setCouponsDialogOpen(false)} type="button">×</button></div>
                        <div className="checkout-offers-dialog__list">
                          {quote.coupons.map((coupon) => {
                            const applied = quote.couponCode === coupon.code;
                            const progress = Math.min(100, (quote.subtotalPaise / coupon.minimumSubtotalPaise) * 100);
                            const available = coupon.isEligible;
                            return <article className={`checkout-coupon${available ? " is-eligible" : ""}${applied ? " is-applied" : ""}`} key={coupon.id}>
                              <div className="checkout-coupon__topline"><strong>{coupon.code}</strong><span>{coupon.discountPercent}% off</span></div>
                              {coupon.freeGiftName ? <p>Free gift: {coupon.freeGiftName}</p> : <p>{coupon.isEligible ? "Spend threshold reached" : `Add ${formatPrice(coupon.remainingPaise)} to unlock`}</p>}
                              <div aria-label={`${Math.round(progress)}% of the minimum spend reached`} className="checkout-coupon__track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><span style={{ width: `${progress}%` }} /></div>
                              {available ? <button className="checkout-coupon__action" disabled={applied || !quoteIsCurrent} onClick={() => { setSelectedCouponCode(coupon.code); idempotencyKey.current = ""; setCouponsDialogOpen(false); }} type="button">{applied ? "Applied" : "Apply offer"}</button> : null}
                            </article>;
                          })}
                        </div>
                      </dialog>
                    </section>
                  ) : null}
                  <div className="checkout-receipt__line">
                    <span>Subtotal</span>
                    <span>{formatPrice(quote.subtotalPaise)}</span>
                  </div>
                  {quote.discountPaise > 0 ? <div className="checkout-receipt__line checkout-receipt__line--discount"><span>{quote.couponCode} ({quote.couponPercent}% off)</span><span>−{formatPrice(quote.discountPaise)}</span></div> : null}
                  <div className="checkout-receipt__line">
                    <span>Delivery</span>
                    <span>
                      {quote.shippingPaise
                        ? formatPrice(quote.shippingPaise)
                        : "Free"}
                    </span>
                  </div>
                  <div className="checkout-receipt__total">
                    <span>Total</span>
                    <strong>{formatPrice(quote.totalPaise)}</strong>
                  </div>
                  {payingAdvance && codEnabled ? (
                    <>
                      <div className="checkout-receipt__line"><span>Pay online now</span><strong>{formatPrice(advance)}</strong></div>
                      <div className="checkout-receipt__line"><span>Due on delivery</span><strong>{formatPrice(quote.totalPaise - advance)}</strong></div>
                    </>
                  ) : null}
                </>
              ) : (
                <p className="admin-help mt-4" role="status">
                  {quoteError || "Checking current prices and availability…"}
                </p>
              )}
              <Link className="checkout-receipt__back" href="/cart">
                Return to bag
              </Link>
            </div>
          </details>
        </aside>
      </div>
      <div className="checkout-mobile-action">
        <div className="checkout-mobile-action__total">
          <span>Total</span>
          <strong>{quote ? formatPrice(quote.totalPaise) : "Checking…"}</strong>
        </div>
        <button
          className="checkout-action checkout-action--pay"
          disabled={
            !quote ||
            !quoteIsCurrent ||
            !quote.allInStock ||
            isBusy ||
            ((checkoutStep === "payment" || checkoutStep === "review") &&
              (paymentMethod === "razorpay"
                ? paymentConfigured !== true
                : !codEnabled))
          }
          onClick={() => {
            if (checkoutStep === "details") continueToDelivery();
            else if (checkoutStep === "delivery") continueToPayment();
            else if (checkoutStep === "payment") continueToReview();
            else formRef.current?.requestSubmit();
          }}
          type="button"
        >
          {isBusy ? (
            <span aria-hidden="true" className="checkout-action__spinner" />
          ) : null}
          {isBusy
            ? "Please wait…"
            : checkoutStep === "details"
              ? "Continue to delivery"
              : checkoutStep === "delivery"
                ? "Continue to payment"
                : checkoutStep === "payment"
                  ? "Review your order"
                  : paymentLabel}
        </button>
      </div>
    </main>
  );
}
