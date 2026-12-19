"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { prefersReducedMotion } from "@/components/store/motion-config";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";
import { addressSchema } from "@/lib/order-validation";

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
  isDefault?: boolean;
};

const emptyAddress = {
  name: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  region: "",
  postalCode: "",
  country: "",
};

const fields: {
  name: keyof typeof emptyAddress;
  label: string;
  autoComplete: string;
  maxLength: number;
  minLength?: number;
}[] = [
  { name: "name", label: "Full name", autoComplete: "name", maxLength: 100, minLength: 2 },
  { name: "phone", label: "Phone", autoComplete: "tel", maxLength: 10 },
  { name: "addressLine1", label: "Address", autoComplete: "address-line1", maxLength: 180, minLength: 4 },
  { name: "addressLine2", label: "Apartment, suite, etc. (optional)", autoComplete: "address-line2", maxLength: 180 },
  { name: "city", label: "City", autoComplete: "address-level2", maxLength: 100, minLength: 2 },
  { name: "region", label: "State / region", autoComplete: "address-level1", maxLength: 100, minLength: 2 },
  { name: "postalCode", label: "Postal code", autoComplete: "postal-code", maxLength: 6 },
  { name: "country", label: "Country", autoComplete: "country-name", maxLength: 80 },
];

type FieldErrors = Partial<Record<keyof typeof emptyAddress, string>>;
type SavePhase = "idle" | "saving" | "saved";

function firstFieldErrors(value: unknown): FieldErrors {
  if (typeof value !== "object" || value === null || !("fieldErrors" in value)) {
    return {};
  }
  const source = value.fieldErrors;
  if (typeof source !== "object" || source === null) return {};
  const next: FieldErrors = {};
  for (const field of fields) {
    const messages = (source as Record<string, unknown>)[field.name];
    if (Array.isArray(messages) && typeof messages[0] === "string") {
      next[field.name] = messages[0];
    }
  }
  return next;
}

function AddressFields({
  idPrefix,
  values,
  errors,
  disabled,
  onChange,
}: {
  idPrefix: string;
  values: typeof emptyAddress;
  errors: FieldErrors;
  disabled: boolean;
  onChange: (name: keyof typeof emptyAddress, value: string) => void;
}) {
  return (
    <div className="altar-fields">
      {fields.map((field) => {
        const error = errors[field.name];
        const inputId = `${idPrefix}-${field.name}`;
        return (
          <label className="altar-float" htmlFor={inputId} key={field.name}>
            <input
              aria-describedby={error ? `${inputId}-error` : undefined}
              aria-invalid={Boolean(error)}
              autoComplete={field.autoComplete}
              disabled={disabled}
              id={inputId}
              inputMode={
                field.name === "phone" || field.name === "postalCode"
                  ? "numeric"
                  : undefined
              }
              maxLength={field.maxLength}
              minLength={field.minLength}
              name={field.name}
              onChange={(event) => {
                const value =
                  field.name === "phone" || field.name === "postalCode"
                    ? event.currentTarget.value
                        .replace(/\D/g, "")
                        .slice(0, field.maxLength)
                    : event.currentTarget.value;
                onChange(field.name, value);
              }}
              placeholder=" "
              value={values[field.name]}
            />
            <span>{field.label}</span>
            {error ? (
              <strong className="field-error" id={`${inputId}-error`} role="alert">
                {error}
              </strong>
            ) : null}
          </label>
        );
      })}
    </div>
  );
}

function SaveButton({ phase, label }: { phase: SavePhase; label: string }) {
  return (
    <button className={`altar-save is-${phase}`} disabled={phase === "saving"} type="submit">
      {phase === "saving" ? (
        <span aria-hidden="true" className="altar-save__beads" />
      ) : phase === "saved" ? (
        <svg aria-hidden="true" className="altar-save__tick" viewBox="0 0 24 24">
          <path d="m5 12.5 4.2 4.2L19 7.5" />
        </svg>
      ) : null}
      <span>{phase === "saving" ? "Saving address…" : phase === "saved" ? "Saved" : label}</span>
    </button>
  );
}

function AddressForm({
  idPrefix,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  onFinished,
}: {
  idPrefix: string;
  initial: typeof emptyAddress;
  submitLabel: string;
  onSubmit: (values: typeof emptyAddress) => Promise<boolean>;
  onCancel?: () => void;
  onFinished?: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [phase, setPhase] = useState<SavePhase>("idle");

  function shake() {
    const form = formRef.current;
    if (!form || prefersReducedMotion()) return;
    form.classList.remove("is-shaking");
    void form.offsetWidth;
    form.classList.add("is-shaking");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase === "saving") return;
    const parsed = addressSchema.safeParse(values);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && !(key in next)) {
          next[key as keyof typeof emptyAddress] = issue.message;
        }
      }
      setErrors(next);
      setFormError("Please correct the delivery address.");
      shake();
      return;
    }

    setErrors({});
    setFormError("");
    setPhase("saving");
    const saved = await onSubmit(parsed.data);
    if (!saved) {
      setPhase("idle");
      shake();
      return;
    }
    setPhase("saved");
    window.setTimeout(() => {
      setPhase("idle");
      onFinished?.();
    }, 900);
  }

  return (
    <form className="altar-form" noValidate onSubmit={handleSubmit} ref={formRef}>
      <AddressFields
        disabled={phase === "saving"}
        errors={errors}
        idPrefix={idPrefix}
        onChange={(name, value) => {
          setValues((current) => ({ ...current, [name]: value }));
          setErrors((current) => {
            if (!current[name]) return current;
            const next = { ...current };
            delete next[name];
            return next;
          });
        }}
        values={values}
      />
      {formError ? (
        <p className="account-message" role="alert">
          {formError}
        </p>
      ) : null}
      <div className="altar-form__actions">
        <SaveButton label={submitLabel} phase={phase} />
        {onCancel ? (
          <button className="altar-text-button" onClick={onCancel} type="button">
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function AddressCard({
  address,
  onChanged,
  onError,
}: {
  address: SavedAddress;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [editing, setEditing] = useState(false);

  async function save(values: typeof emptyAddress) {
    const removed = await fetchWithRetry(`/api/addresses/${encodeURIComponent(address.id)}`, {
      method: "DELETE",
    });
    if (!removed.ok) {
      const body: unknown = await removed.json().catch(() => null);
      onError(extractErrorMessage(body, "Saved address not found."));
      return false;
    }

    const created = await fetchWithRetry("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (!created.ok) {
      await fetchWithRetry("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: address.name,
          phone: address.phone,
          addressLine1: address.addressLine1,
          addressLine2: address.addressLine2,
          city: address.city,
          region: address.region,
          postalCode: address.postalCode,
          country: address.country,
        }),
      }).catch(() => null);
      const body: unknown = await created.json().catch(() => null);
      const fieldErrors = firstFieldErrors(body);
      onError(
        extractErrorMessage(body, "Please correct the delivery address.") ||
          Object.values(fieldErrors)[0] ||
          "Please correct the delivery address.",
      );
      return false;
    }

    await onChanged();
    return true;
  }

  async function remove() {
    const response = await fetchWithRetry(`/api/addresses/${encodeURIComponent(address.id)}`, {
      method: "DELETE",
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      onError(extractErrorMessage(body, "Saved address not found."));
      return;
    }
    await onChanged();
  }

  return (
    <article className={`address-card${address.isDefault ? " is-default" : ""}`}>
      <h3>{address.name}</h3>
      <p>{address.phone}</p>
      <p>{address.addressLine1}</p>
      {address.addressLine2 ? <p>{address.addressLine2}</p> : null}
      <p>
        {address.city}, {address.region} {address.postalCode}
      </p>
      <p>{address.country}</p>
      <div className="address-card__actions">
        <button
          aria-expanded={editing}
          className="altar-text-button"
          onClick={() => setEditing((current) => !current)}
          type="button"
        >
          {editing ? "Close edit" : "Edit"}
        </button>
        <button className="altar-text-button" onClick={() => void remove()} type="button">
          Remove
        </button>
      </div>
      {editing ? (
        <AddressForm
          idPrefix={address.id}
          initial={{
            name: address.name,
            phone: address.phone,
            addressLine1: address.addressLine1,
            addressLine2: address.addressLine2,
            city: address.city,
            region: address.region,
            postalCode: address.postalCode,
            country: address.country,
          }}
          onCancel={() => setEditing(false)}
          onFinished={() => setEditing(false)}
          onSubmit={save}
          submitLabel="Save address"
        />
      ) : null}
    </article>
  );
}

export function AddressBook() {
  const listRef = useRef<HTMLDivElement>(null);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState(false);

  async function loadAddresses(signal?: AbortSignal) {
    const response = await fetchWithRetry("/api/addresses", {
      signal,
      cache: "no-store",
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(extractErrorMessage(body, "Could not load saved addresses."));
    }
    if (
      typeof body !== "object" ||
      body === null ||
      !("addresses" in body) ||
      !Array.isArray(body.addresses)
    ) {
      throw new Error("The saved address response was not valid.");
    }
    setAddresses(body.addresses as SavedAddress[]);
    setError("");
  }

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve()
      .then(() => loadAddresses(controller.signal))
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load saved addresses.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const cards = [...list.querySelectorAll<HTMLElement>(".address-card")];
    if (prefersReducedMotion()) {
      cards.forEach((card) => card.classList.add("is-shown"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-shown");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.25 },
    );
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [addresses, loading]);

  async function addAddress(values: typeof emptyAddress) {
    const response = await fetchWithRetry("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      setError(extractErrorMessage(body, "Please correct the delivery address."));
      return false;
    }
    setLoading(true);
    try {
      await loadAddresses();
    } finally {
      setLoading(false);
    }
    return true;
  }

  return (
    <section aria-labelledby="saved-addresses-title" className="address-book">
      <p className="section-kicker">Delivery</p>
      <h2 className="altar-section-title" id="saved-addresses-title">
        Saved addresses
      </h2>
      <p className="altar-help">Save up to three addresses to select them next time.</p>
      {loading ? (
        <p className="text-sm text-store-muted" role="status">
          Loading saved addresses…
        </p>
      ) : null}
      {error ? (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <p className="account-message" role="alert">
            {error}
          </p>
          <button
            className="admin-text-link"
            onClick={() => {
              setLoading(true);
              setError("");
              setAttempt((current) => current + 1);
            }}
            type="button"
          >
            Retry loading addresses
          </button>
        </div>
      ) : null}
      {!loading && addresses.length === 0 ? (
        <p className="altar-help">No saved addresses yet.</p>
      ) : null}
      <div className="address-book__list" ref={listRef}>
        {addresses.map((address) => (
          <AddressCard
            address={address}
            key={address.id}
            onChanged={async () => {
              await loadAddresses();
            }}
            onError={setError}
          />
        ))}
      </div>
      {addresses.length < 3 ? (
        adding ? (
          <AddressForm
            idPrefix="new-address"
            initial={emptyAddress}
            onCancel={() => setAdding(false)}
            onFinished={() => setAdding(false)}
            onSubmit={addAddress}
            submitLabel="Save address"
          />
        ) : (
          <button className="account-secondary-link" onClick={() => setAdding(true)} type="button">
            Save this address
          </button>
        )
      ) : null}
    </section>
  );
}
