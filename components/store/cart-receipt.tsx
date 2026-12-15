import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { BrandLogo } from "@/components/store/brand-logo";
import { Odometer } from "@/components/store/cart-item-row";
import { ShippingProgress } from "@/components/store/shipping-progress";
import { formatPrice } from "@/lib/store-data";

export function ReceiptSummary({
  subtotalPaise,
  hasStockIssues,
}: {
  subtotalPaise: number;
  hasStockIssues: boolean;
}) {
  return (
    <div className="cart-receipt">
      <div className="cart-receipt__top">
        <span aria-hidden="true" className="cart-receipt__mark">
          <BrandLogo alt="" className="cart-receipt__logo" />
          <span>/ Bag</span>
        </span>
        <p className="cart-receipt__eyebrow">Order summary</p>
        <h2>Printed for you</h2>
      </div>
      <div className="cart-receipt__rule" aria-hidden="true" />
      <dl className="cart-receipt__lines">
        <div>
          <dt>Subtotal</dt>
          <dd>
            <Odometer value={formatPrice(subtotalPaise)} />
          </dd>
        </div>
        <div>
          <dt>Shipping</dt>
          <dd className="cart-receipt__pending">Confirmed at checkout</dd>
        </div>
      </dl>
      <ShippingProgress subtotalPaise={subtotalPaise} />
      <div className="cart-receipt__rule" aria-hidden="true" />
      <div className="cart-receipt__total">
        <span>Items subtotal</span>
        <strong>
          <Odometer value={formatPrice(subtotalPaise)} />
        </strong>
      </div>
      <p className="cart-receipt__note">
        Final shipping, current prices, and availability are confirmed by the server
        before you place your order.
      </p>
      {hasStockIssues ? (
        <p className="account-message mt-4" role="alert">
          Adjust unavailable items before continuing to checkout.
        </p>
      ) : null}
      <Button
        className="cart-receipt__checkout"
        label="Continue to checkout"
        variant="primary"
        href="/checkout"
        isDisabled={hasStockIssues}
        width="100%"
      />
      <Link href="/" className="cart-receipt__continue">
        Continue browsing
      </Link>
    </div>
  );
}
