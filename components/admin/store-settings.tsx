"use client";

import { useEffect, useState } from "react";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";

type Settings = {
  codEnabled: boolean;
  returnWindowDays: number;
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
    returnWindowDays: 7,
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
    returnWindowDays: "7",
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
          !("codEnabled" in body.settings) ||
          typeof body.settings.codEnabled !== "boolean" ||
          !("returnWindowDays" in body.settings) ||
          typeof body.settings.returnWindowDays !== "number" ||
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
          returnWindowDays: String(settings.returnWindowDays),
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
            When enabled, COD orders enter the fulfilment queue as confirmed.
            They remain unpaid until an administrator records cash collection.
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
      <section aria-labelledby="return-window-heading" className="admin-panel store-setting-card">
        <div>
          <p className="section-kicker">Aftercare</p>
          <h2 id="return-window-heading">Return request window</h2>
          <p>
            Customers may request a return within this many days after an order
            is marked fulfilled. Requests require manual review; refunds are
            not issued automatically.
          </p>
        </div>
        <label className="account-field store-setting-window">
          <span>Days after fulfilment</span>
          <input
            className="account-input"
            disabled={loading || saving}
            min={1}
            max={30}
            onBlur={(event) => {
              const value = Number(event.currentTarget.value);
              if (Number.isInteger(value) && value >= 1 && value <= 30 && value !== settings.returnWindowDays) void updateSetting({ returnWindowDays: value });
            }}
            type="number"
            onChange={(event) => setDrafts((current) => ({ ...current, returnWindowDays: event.currentTarget.value }))}
            value={drafts.returnWindowDays}
          />
        </label>
      </section>
      <section aria-labelledby="shipping-settings-heading" className="admin-panel store-setting-card">
        <div>
          <p className="section-kicker">Delivery</p>
          <h2 id="shipping-settings-heading">Shipping rates</h2>
          <p>These values are applied to server generated checkout quotes and new orders. Confirm the amounts before launch.</p>
        </div>
        <div className="store-setting-fields">
          <label className="account-field"><span>Delivery charge (₹)</span><input className="account-input" type="number" min="0" step="0.01" value={drafts.deliveryChargeRupees} disabled={loading || saving} onChange={(event) => setDrafts((current) => ({ ...current, deliveryChargeRupees: event.currentTarget.value }))} onBlur={(event) => { const value = Math.round(Number(event.currentTarget.value) * 100); if (Number.isInteger(value) && value >= 0 && value !== settings.deliveryChargePaise) void updateSetting({ deliveryChargePaise: value }); }} /></label>
          <label className="account-field"><span>Free delivery from (₹)</span><input className="account-input" type="number" min="0" step="0.01" value={drafts.freeShippingThresholdRupees} disabled={loading || saving} onChange={(event) => setDrafts((current) => ({ ...current, freeShippingThresholdRupees: event.currentTarget.value }))} onBlur={(event) => { const value = Math.round(Number(event.currentTarget.value) * 100); if (Number.isInteger(value) && value >= 0 && value !== settings.freeShippingThresholdPaise) void updateSetting({ freeShippingThresholdPaise: value }); }} /></label>
        </div>
      </section>
      <section aria-labelledby="inventory-settings-heading" className="admin-panel store-setting-card">
        <div>
          <p className="section-kicker">Inventory</p>
          <h2 id="inventory-settings-heading">Stock visibility</h2>
          <p>Set when products show a low stock label and whether unavailable products appear in catalogue listings.</p>
        </div>
        <div className="store-setting-fields">
          <label className="account-field"><span>Low stock label at or below</span><input className="account-input" type="number" min="1" max="100" value={drafts.lowStockThreshold} disabled={loading || saving} onChange={(event) => setDrafts((current) => ({ ...current, lowStockThreshold: event.currentTarget.value }))} onBlur={(event) => { const value = Number(event.currentTarget.value); if (Number.isInteger(value) && value >= 1 && value <= 100 && value !== settings.lowStockThreshold) void updateSetting({ lowStockThreshold: value }); }} /></label>
          <label className="store-setting-switch"><span>Show out-of-stock products</span><input aria-label="Show out-of-stock products" checked={settings.showOutOfStockProducts} disabled={loading || saving} onChange={(event) => void updateSetting({ showOutOfStockProducts: event.currentTarget.checked })} role="switch" type="checkbox" /></label>
        </div>
      </section>
      <section aria-labelledby="operations-heading" className="admin-panel store-operations-card" style={{ display: "grid", width: "100%", maxWidth: 920, gap: 18 }}>
        <div>
          <p className="section-kicker">Operations</p>
          <h2 id="operations-heading">Health, backups and alerts</h2>
          <p>Live app checks and backup configuration for this environment.</p>
        </div>
        {operationsError ? <p className="account-message" role="alert">{operationsError}</p> : null}
        {operations ? (
          <dl className="store-operations-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))", gap: 12, margin: 0 }}>
            <div style={{ minWidth: 0, border: "1px solid var(--store-line)", padding: 14 }}><dt>Application</dt><dd>{operations.health.application}</dd></div>
            <div style={{ minWidth: 0, border: "1px solid var(--store-line)", padding: 14 }}><dt>Database</dt><dd>{operations.health.database}</dd></div>
            <div style={{ minWidth: 0, border: "1px solid var(--store-line)", padding: 14 }}><dt>Authentication</dt><dd>{operations.health.auth}</dd></div>
            <div style={{ minWidth: 0, border: "1px solid var(--store-line)", padding: 14 }}><dt>Error alerts</dt><dd>{operations.alerting}</dd></div>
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
