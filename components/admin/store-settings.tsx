"use client";

import { useEffect, useState } from "react";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";

type Settings = {
  codEnabled: boolean;
  codAdvanceEnabled: boolean;
  lowStockThreshold: number;
  showOutOfStockProducts: boolean;
  deliveryChargePaise: number;
  freeShippingThresholdPaise: number;
};
type SettingsResponse = { settings: Settings };
type OperationsStatus = {
  health: { application: string; database: string; auth: string };
  alerting: string;
  latestLocalBackup: { filename: string; modifiedAt: string; bytes: number } | null;
  backupSchedule: string;
  retention: string;
};

export function StoreSettings() {
  const [settings, setSettings] = useState<Settings>({
    codEnabled: false,
    codAdvanceEnabled: true,
    lowStockThreshold: 5,
    showOutOfStockProducts: true,
    deliveryChargePaise: 9900,
    freeShippingThresholdPaise: 99900,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [operations, setOperations] = useState<OperationsStatus | null>(null);
  const [operationsError, setOperationsError] = useState("");
  const [drafts, setDrafts] = useState({
    deliveryChargeRupees: "99.00",
    freeShippingThresholdRupees: "999.00",
    lowStockThreshold: "5",
  });

  useEffect(() => {
    const controller = new AbortController();
    fetchWithRetry("/api/admin/settings", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(extractErrorMessage(body, "Could not load store settings."));
        }
        if (
          typeof body !== "object" ||
          body === null ||
          !("settings" in body) ||
          typeof body.settings !== "object" ||
          body.settings === null ||
          !("codAdvanceEnabled" in body.settings) ||
          typeof body.settings.codAdvanceEnabled !== "boolean" ||
          !("codEnabled" in body.settings) ||
          typeof body.settings.codEnabled !== "boolean" ||
          !("lowStockThreshold" in body.settings) ||
          typeof body.settings.lowStockThreshold !== "number" ||
          !("showOutOfStockProducts" in body.settings) ||
          typeof body.settings.showOutOfStockProducts !== "boolean" ||
          !("deliveryChargePaise" in body.settings) ||
          typeof body.settings.deliveryChargePaise !== "number" ||
          !("freeShippingThresholdPaise" in body.settings) ||
          typeof body.settings.freeShippingThresholdPaise !== "number"
        ) {
          throw new Error("The store settings response was invalid.");
        }
        return body as SettingsResponse;
      })
      .then(({ settings }) => {
        if (controller.signal.aborted) return;
        setSettings(settings);
        setDrafts({
          deliveryChargeRupees: (settings.deliveryChargePaise / 100).toFixed(2),
          freeShippingThresholdRupees: (settings.freeShippingThresholdPaise / 100).toFixed(2),
          lowStockThreshold: String(settings.lowStockThreshold),
        });
        setError("");
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Could not load store settings.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchWithRetry("/api/admin/operations", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok || typeof body !== "object" || body === null) {
          throw new Error("Could not load operations status.");
        }
        setOperations(body as OperationsStatus);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setOperationsError(reason instanceof Error ? reason.message : "Could not load operations status.");
      });
    return () => controller.abort();
  }, []);

  async function updateSetting(update: Partial<Settings>) {
    if (saving || loading) return;
    const previousValue = settings;
    setSettings((current) => ({ ...current, ...update }));
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetchWithRetry(
        "/api/admin/settings",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(update),
        },
        { retries: 0 },
      );
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(extractErrorMessage(body, "Could not save this setting."));
      }
      setNotice("Store setting saved.");
    } catch (reason) {
      setSettings(previousValue);
      setError(reason instanceof Error ? reason.message : "Could not save this setting.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Store operations</p>
          <h1>Store settings</h1>
          <p>Manage checkout options and other store-wide controls.</p>
        </div>
      </header>

      {error ? <p className="account-message" role="alert">{error}</p> : null}
      {notice ? <p className="admin-help" role="status">{notice}</p> : null}

      <section aria-labelledby="cod-setting-heading" className="admin-panel store-setting-card">
        <div>
          <p className="section-kicker">Checkout</p>
          <h2 id="cod-setting-heading">Cash on delivery</h2>
          <p>
            Offer cash on delivery at checkout. Record the cash collected after delivery.
          </p>
        </div>
        <label className="store-setting-switch">
          <span>{settings.codEnabled ? "Enabled" : "Disabled"}</span>
          <input
            aria-label="Enable cash on delivery"
            checked={settings.codEnabled}
            disabled={loading || saving}
            onChange={(event) =>
              void updateSetting({ codEnabled: event.currentTarget.checked })
            }
            role="switch"
            type="checkbox"
          />
        </label>
      </section>
      <section aria-labelledby="cod-advance-heading" className="admin-panel store-setting-card">
        <div>
          <p className="section-kicker">Cash on delivery</p>
          <h2 id="cod-advance-heading">Require a ₹70 advance</h2>
          <p>Customers pay ₹70 online to confirm a new COD order and pay the balance on delivery.
            Bills of ₹70 or less require full online payment. Turning this off restores full payment on delivery.</p>
        </div>
        <label className="store-setting-switch">
          <span>{settings.codAdvanceEnabled ? "Enabled" : "Disabled"}</span>
          <input
            aria-label="Require ₹70 online to confirm COD orders"
            checked={settings.codAdvanceEnabled}
            disabled={loading || saving}
            onChange={(event) => void updateSetting({ codAdvanceEnabled: event.currentTarget.checked })}
            role="switch"
            type="checkbox"
          />
        </label>
      </section>
      <section aria-labelledby="damage-return-policy-heading" className="admin-panel store-setting-card">
        <div>
          <p className="section-kicker">Aftercare</p>
          <h2 id="damage-return-policy-heading">Damage and defect returns</h2>
          <p>
            Customers must report damage or defects within 72 hours of delivery
            and provide an unboxing video through WhatsApp. The store covers
            return shipping for approved claims; an approved claim may receive
            a refund or replacement after review.
          </p>
        </div>
      </section>
      <section aria-labelledby="shipping-settings-heading" className="admin-panel store-setting-card">
        <div>
          <p className="section-kicker">Delivery</p>
          <h2 id="shipping-settings-heading">Shipping rates</h2>
          <p>
            These values are applied to checkout quotes and new orders.
            Customers see applicable shipping charges before placing an order.
          </p>
        </div>
        <div className="store-setting-fields">
          <label className="account-field">
            <span>Delivery charge (₹)</span>
            <input
              className="account-input"
              type="number"
              min="0"
              step="0.01"
              value={drafts.deliveryChargeRupees}
              disabled={loading || saving}
              onChange={(event) => {
                const deliveryChargeRupees = event.currentTarget.value;
                setDrafts((current) => ({
                  ...current,
                  deliveryChargeRupees,
                }));
              }}
              onBlur={(event) => {
                const value = Math.round(Number(event.currentTarget.value) * 100);
                if (
                  Number.isInteger(value) &&
                  value >= 0 &&
                  value !== settings.deliveryChargePaise
                ) {
                  void updateSetting({ deliveryChargePaise: value });
                }
              }}
            />
          </label>
          <label className="account-field">
            <span>Free delivery from (₹)</span>
            <input
              className="account-input"
              type="number"
              min="0"
              step="0.01"
              value={drafts.freeShippingThresholdRupees}
              disabled={loading || saving}
              onChange={(event) => {
                const freeShippingThresholdRupees = event.currentTarget.value;
                setDrafts((current) => ({
                  ...current,
                  freeShippingThresholdRupees,
                }));
              }}
              onBlur={(event) => {
                const value = Math.round(Number(event.currentTarget.value) * 100);
                if (
                  Number.isInteger(value) &&
                  value >= 0 &&
                  value !== settings.freeShippingThresholdPaise
                ) {
                  void updateSetting({ freeShippingThresholdPaise: value });
                }
              }}
            />
          </label>
        </div>
      </section>
      <section aria-labelledby="inventory-settings-heading" className="admin-panel store-setting-card">
        <div>
          <p className="section-kicker">Inventory</p>
          <h2 id="inventory-settings-heading">Stock visibility</h2>
          <p>Set when products show a low stock label and whether unavailable products appear in catalogue listings.</p>
        </div>
        <div className="store-setting-fields">
          <label className="account-field">
            <span>Low stock label at or below</span>
            <input
              className="account-input"
              type="number"
              min="1"
              max="100"
              value={drafts.lowStockThreshold}
              disabled={loading || saving}
              onChange={(event) => {
                const lowStockThreshold = event.currentTarget.value;
                setDrafts((current) => ({ ...current, lowStockThreshold }));
              }}
              onBlur={(event) => {
                const value = Number(event.currentTarget.value);
                if (
                  Number.isInteger(value) &&
                  value >= 1 &&
                  value <= 100 &&
                  value !== settings.lowStockThreshold
                ) {
                  void updateSetting({ lowStockThreshold: value });
                }
              }}
            />
          </label>
          <label className="store-setting-switch"><span>Show out-of-stock products</span><input aria-label="Show out-of-stock products" checked={settings.showOutOfStockProducts} disabled={loading || saving} onChange={(event) => void updateSetting({ showOutOfStockProducts: event.currentTarget.checked })} role="switch" type="checkbox" /></label>
        </div>
      </section>
      <section aria-labelledby="operations-heading" className="admin-panel store-operations-card">
        <div>
          <p className="section-kicker">Operations</p>
          <h2 id="operations-heading">Health, backups and alerts</h2>
          <p>Live app checks and backup configuration for this environment.</p>
        </div>
        {operationsError ? <p className="account-message" role="alert">{operationsError}</p> : null}
        {operations ? (
          <dl className="store-operations-grid">
            <div><dt>Application</dt><dd>{operations.health.application}</dd></div>
            <div><dt>Database</dt><dd>{operations.health.database}</dd></div>
            <div><dt>Authentication</dt><dd>{operations.health.auth}</dd></div>
            <div><dt>Error alerts</dt><dd>{operations.alerting}</dd></div>
            <div><dt>Latest local dump</dt><dd>{operations.latestLocalBackup ? `${operations.latestLocalBackup.filename} · ${new Date(operations.latestLocalBackup.modifiedAt).toLocaleString()}` : "No local dump found"}</dd></div>
            <div><dt>Backup schedule / retention</dt><dd>{operations.backupSchedule} / {operations.retention}</dd></div>
          </dl>
        ) : <p className="admin-help" role="status">Loading operations status…</p>}
        <details className="store-operations-help">
          <summary>Recovery instructions</summary>
          <div>
            <p>Create a manual dump with <code>pnpm db:backup</code>.</p>
            <p>Restore with <code>pnpm db:restore -- backups/FILE.dump --target DATABASE_NAME --apply</code>.</p>
            <p>Restore replaces data in that database. Test with an isolated database first. Full instructions: <code>docs/OPERATIONS.md</code>.</p>
          </div>
        </details>
      </section>
      {loading || saving ? (
        <p className="admin-help" role="status">
          {loading ? "Loading store settings…" : "Saving setting…"}
        </p>
      ) : null}
    </div>
  );
}
