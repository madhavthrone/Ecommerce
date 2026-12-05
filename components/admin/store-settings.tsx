"use client";

import { useEffect, useState } from "react";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";

type Settings = { codEnabled: boolean; returnWindowDays: number };
type SettingsResponse = { settings: Settings };

export function StoreSettings() {
  const [settings, setSettings] = useState<Settings>({
    codEnabled: false,
    returnWindowDays: 7,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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
          typeof body.settings.returnWindowDays !== "number"
        ) {
          throw new Error("The store settings response was invalid.");
        }
        return body as SettingsResponse;
      })
      .then(({ settings }) => {
        if (controller.signal.aborted) return;
        setSettings(settings);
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
      setNotice(
        update.codEnabled !== undefined
          ? update.codEnabled
            ? "Cash on delivery is enabled."
            : "Cash on delivery is disabled."
          : "Return request window saved.",
      );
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
          <select
            className="account-input"
            disabled={loading || saving}
            onChange={(event) =>
              void updateSetting({ returnWindowDays: Number(event.currentTarget.value) })
            }
            value={settings.returnWindowDays}
          >
            {[7, 14, 30].map((days) => (
              <option key={days} value={days}>{days} days</option>
            ))}
          </select>
        </label>
      </section>
      {loading || saving ? (
        <p className="admin-help" role="status">
          {loading ? "Loading store settings…" : "Saving setting…"}
        </p>
      ) : null}
    </div>
  );
}
