"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

export function NetworkStatusBanner() {
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    () => true,
  );
  const [reconnected, setReconnected] = useState(false);
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!isOnline) {
      wasOffline.current = true;
      return;
    }
    if (!wasOffline.current) return;
    wasOffline.current = false;
    const showTimer = window.setTimeout(() => setReconnected(true), 0);
    const hideTimer = window.setTimeout(() => setReconnected(false), 3500);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [isOnline]);

  if (isOnline && !reconnected) return null;

  return (
    <div
      aria-live="polite"
      className={`network-banner${isOnline ? " is-online" : " is-offline"}`}
      role="status"
    >
      {isOnline
        ? "Back online. Connection restored."
        : "You are offline. Browsing cached pages works, but cart updates and checkout require a connection."}
    </div>
  );
}
