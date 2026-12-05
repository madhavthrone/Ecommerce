type VersionedEnvelope<T> = {
  version: number;
  updatedAt: number;
  data: T;
};

export function getSafeLocalStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getSafeSessionStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function readVersionedStorage<T>(
  storage: Storage | null,
  key: string,
  options: {
    version: number;
    ttlMs?: number;
    validate: (value: unknown) => value is T;
    migrateLegacy?: (legacyValue: unknown) => T | null;
  },
): T | null {
  if (!storage) return null;

  try {
    const raw = storage.getItem(key);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "version" in parsed &&
      "updatedAt" in parsed &&
      "data" in parsed
    ) {
      const envelope = parsed as Partial<VersionedEnvelope<unknown>>;
      if (envelope.version !== options.version) {
        storage.removeItem(key);
        return null;
      }
      if (
        typeof envelope.updatedAt !== "number" ||
        !Number.isFinite(envelope.updatedAt) ||
        (options.ttlMs !== undefined &&
          Date.now() - envelope.updatedAt > options.ttlMs)
      ) {
        storage.removeItem(key);
        return null;
      }
      if (!options.validate(envelope.data)) {
        storage.removeItem(key);
        return null;
      }
      return envelope.data;
    }

    if (options.migrateLegacy) {
      const migrated = options.migrateLegacy(parsed);
      if (migrated !== null) {
        writeVersionedStorage(storage, key, options.version, migrated);
        return migrated;
      }
    }

    storage.removeItem(key);
    return null;
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage cleanup errors in restricted browsing modes.
    }
    return null;
  }
}

export function writeVersionedStorage<T>(
  storage: Storage | null,
  key: string,
  version: number,
  data: T,
): boolean {
  if (!storage) return false;
  try {
    const payload: VersionedEnvelope<T> = {
      version,
      updatedAt: Date.now(),
      data,
    };
    storage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function removeStorageItem(storage: Storage | null, key: string) {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage cleanup errors in restricted browsing modes.
  }
}

export function clearCheckoutSessionKeys() {
  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    const keysToRemove: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith("morrow-order-idempotency:")) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => storage.removeItem(key));
  } catch {
    // Ignore sessionStorage errors in restricted browsing modes.
  }
}
