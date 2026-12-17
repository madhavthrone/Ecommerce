"use client";

import { useEffect, useState, type FormEvent } from "react";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";
import { formatPrice } from "@/lib/store-data";

type Coupon = {
  id: string;
  code: string;
  discountPercent: number;
  minimumSubtotalPaise: number;
  giftProductId: string | null;
  giftProduct: { id: string; name: string; pricePaise: number } | null;
  isActive: boolean;
};

type ProductOption = { id: string; name: string; pricePaise: number; isActive: boolean };
type CouponDraft = { code: string; discountPercent: string; minimumRupees: string; giftProductId: string; isActive: boolean };

const emptyDraft: CouponDraft = { code: "", discountPercent: "5", minimumRupees: "799", giftProductId: "", isActive: true };

export function CouponManager() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [draft, setDraft] = useState(emptyDraft);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchWithRetry("/api/admin/coupons", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok || typeof body !== "object" || body === null || !("coupons" in body) || !Array.isArray(body.coupons)) {
          throw new Error(extractErrorMessage(body, "Could not load coupons."));
        }
        return body.coupons as Coupon[];
      })
      .then((records) => { if (!controller.signal.aborted) setCoupons(records); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load coupons."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchWithRetry("/api/admin/products", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok || typeof body !== "object" || body === null || !("products" in body) || !Array.isArray(body.products)) {
          throw new Error(extractErrorMessage(body, "Could not load products for free gifts."));
        }
        setProducts((body.products as ProductOption[]).filter((product) => product.isActive));
      })
      .catch(() => { if (!controller.signal.aborted) setProducts([]); });
    return () => controller.abort();
  }, []);

  function editCoupon(coupon: Coupon) {
    setEditingId(coupon.id);
    setDraft({ code: coupon.code, discountPercent: String(coupon.discountPercent || 5), minimumRupees: (coupon.minimumSubtotalPaise / 100).toFixed(2), giftProductId: coupon.giftProductId ?? "", isActive: coupon.isActive });
    setError("");
    setNotice("");
  }

  function resetDraft() {
    setDraft(emptyDraft);
    setEditingId("");
  }

  async function saveCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const minimumSubtotalPaise = Math.round(Number(draft.minimumRupees) * 100);
    const discountPercent = Number(draft.discountPercent);
    if (!Number.isInteger(minimumSubtotalPaise) || minimumSubtotalPaise < 100 || !Number.isInteger(discountPercent) || discountPercent < 1 || discountPercent > 100) {
      setError("Enter a minimum spend of at least ₹1 and a discount from 1% to 100%.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetchWithRetry(editingId ? `/api/admin/coupons/${encodeURIComponent(editingId)}` : "/api/admin/coupons", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: draft.code, discountPercent, minimumSubtotalPaise, giftProductId: draft.giftProductId || null, isActive: draft.isActive }),
      }, { retries: 0 });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok || typeof body !== "object" || body === null || !("coupon" in body)) {
        throw new Error(extractErrorMessage(body, "Could not save coupon."));
      }
      const saved = body.coupon as Coupon;
      setCoupons((current) => editingId ? current.map((coupon) => coupon.id === saved.id ? saved : coupon) : [...current, saved].sort((a, b) => a.minimumSubtotalPaise - b.minimumSubtotalPaise));
      setNotice(editingId ? "Coupon updated." : "Coupon created.");
      resetDraft();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save coupon.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Offers</p>
          <h1>Coupons</h1>
          <p>Create spend-threshold discounts shoppers can choose at checkout.</p>
        </div>
      </header>
      {error ? <p className="account-message" role="alert">{error}</p> : null}
      {notice ? <p className="admin-help" role="status">{notice}</p> : null}

      <section aria-labelledby="coupon-form-title" className="admin-panel">
        <h2 className="admin-panel-title" id="coupon-form-title">{editingId ? "Edit coupon" : "Add a coupon"}</h2>
        <form className="admin-form" onSubmit={saveCoupon}>
          <div className="admin-form-pair">
            <label className="account-field"><span>Coupon code</span><input autoComplete="off" className="account-input" maxLength={40} onChange={(event) => { const code = event.currentTarget.value.toUpperCase(); setDraft((current) => ({ ...current, code })); }} pattern="[A-Za-z0-9_-]+" required value={draft.code} /></label>
            <label className="account-field"><span>Discount (%)</span><input className="account-input" max="100" min="1" onChange={(event) => { const discountPercent = event.currentTarget.value; setDraft((current) => ({ ...current, discountPercent })); }} required type="number" value={draft.discountPercent} /></label>
          </div>
          <label className="account-field"><span>Free gift (optional)</span><select className="account-input" onChange={(event) => { const giftProductId = event.currentTarget.value; setDraft((current) => ({ ...current, giftProductId })); }} value={draft.giftProductId}><option value="">No free gift</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · {formatPrice(product.pricePaise)}</option>)}</select>{products.length === 0 ? <small>No active products available to use as a gift.</small> : <small>Selected gift is added at no charge when available.</small>}</label>
          <label className="account-field"><span>Minimum cart subtotal (₹)</span><input className="account-input" min="1" onChange={(event) => { const minimumRupees = event.currentTarget.value; setDraft((current) => ({ ...current, minimumRupees })); }} required step="0.01" type="number" value={draft.minimumRupees} /></label>
          <label className="store-setting-switch"><span>{draft.isActive ? "Available to shoppers" : "Paused"}</span><input checked={draft.isActive} onChange={(event) => { const isActive = event.currentTarget.checked; setDraft((current) => ({ ...current, isActive })); }} role="switch" type="checkbox" /></label>
          <div className="admin-form-actions">
            <button className="admin-primary-action" disabled={saving || loading} type="submit">{saving ? "Saving…" : editingId ? "Save changes" : "Add coupon"}</button>
            {editingId ? <button className="admin-secondary-action" disabled={saving} onClick={resetDraft} type="button">Cancel</button> : null}
          </div>
        </form>
      </section>

      <section aria-labelledby="coupon-list-title" className="admin-panel mt-6">
        <h2 className="admin-panel-title" id="coupon-list-title">Coupon offers</h2>
        {loading ? <p className="admin-help">Loading coupons…</p> : coupons.length ? (
          <ul className="admin-coupon-list">
            {coupons.map((coupon) => (
              <li className="admin-coupon-row" key={coupon.id}>
                <div><strong>{coupon.code}</strong><p>{coupon.discountPercent}% off orders from {formatPrice(coupon.minimumSubtotalPaise)}{coupon.giftProduct ? ` · Free gift: ${coupon.giftProduct.name}` : ""}</p><span className={coupon.isActive ? "admin-status is-live" : "admin-status"}>{coupon.isActive ? "Active" : "Paused"}</span></div>
                <button className="admin-secondary-action" onClick={() => editCoupon(coupon)} type="button">Edit</button>
              </li>
            ))}
          </ul>
        ) : <p className="admin-help">No coupons yet. Add an offer above to make it available at checkout.</p>}
      </section>
    </div>
  );
}
