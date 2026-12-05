"use client";

import { clearCheckoutSessionKeys, getSafeLocalStorage } from "@/lib/browser-storage";

const SESSION_CHANNEL = "morrow-session";
const SESSION_EVENT_KEY = "morrow-session-event";

export type SessionSyncEvent = "sign-in" | "sign-out";

export function broadcastSessionEvent(type: SessionSyncEvent) {
  if (type === "sign-out") {
    clearCheckoutSessionKeys();
  }
  if (typeof window === "undefined") return;
  try {
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel(SESSION_CHANNEL);
      channel.postMessage({ type, at: Date.now() });
      channel.close();
    }
  } catch {
    // Ignore BroadcastChannel errors in restricted contexts.
  }
  try {
    const storage = getSafeLocalStorage();
    storage?.setItem(
      SESSION_EVENT_KEY,
      JSON.stringify({ type, at: Date.now() }),
    );
  } catch {
    // Ignore storage errors in private browsing.
  }
}

export function subscribeSessionEvents(
  onEvent: (type: SessionSyncEvent) => void,
) {
  if (typeof window === "undefined") return () => {};

  let channel: BroadcastChannel | null = null;
  try {
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel(SESSION_CHANNEL);
      channel.addEventListener("message", (event) => {
        const type = (event.data as { type?: unknown } | null)?.type;
        if (type === "sign-in" || type === "sign-out") {
          onEvent(type);
        }
      });
    }
  } catch {
    channel = null;
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== SESSION_EVENT_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as { type?: unknown };
      if (parsed.type === "sign-in" || parsed.type === "sign-out") {
        onEvent(parsed.type);
      }
    } catch {
      // Ignore malformed cross-tab event payloads.
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    channel?.close();
    window.removeEventListener("storage", handleStorage);
  };
}
