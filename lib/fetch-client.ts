export class FetchTimeoutError extends Error {
  constructor(message = "The request took too long. Please try again.") {
    super(message);
    this.name = "FetchTimeoutError";
  }
}

export class ApiRequestError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function extractErrorMessage(body: unknown, fallback: string): string {
  if (
    typeof body === "object" &&
    body !== null &&
    "message" in body &&
    typeof body.message === "string" &&
    body.message.trim()
  ) {
    return body.message;
  }
  return fallback;
}

export function extractFieldErrors(
  body: unknown,
): Record<string, string> | undefined {
  if (
    typeof body !== "object" ||
    body === null ||
    !("fieldErrors" in body) ||
    typeof body.fieldErrors !== "object" ||
    body.fieldErrors === null
  ) {
    return undefined;
  }

  const entries: [string, string][] = [];
  for (const [key, value] of Object.entries(body.fieldErrors)) {
    if (typeof value === "string" && value.trim()) {
      entries.push([key, value]);
    }
  }
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function combineSignals(
  callerSignal: AbortSignal | null | undefined,
  timeoutMs: number,
) {
  const controller = new AbortController();
  let timedOut = false;

  const onCallerAbort = () => controller.abort(callerSignal?.reason);
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort(new FetchTimeoutError());
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      globalThis.clearTimeout(timer);
      if (callerSignal) {
        callerSignal.removeEventListener("abort", onCallerAbort);
      }
    },
  };
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<Response> {
  const { signal, didTimeout, cleanup } = combineSignals(init.signal, timeoutMs);
  try {
    return await fetch(input, { ...init, signal });
  } catch (error) {
    if (didTimeout()) {
      throw new FetchTimeoutError();
    }
    if (error instanceof TypeError && typeof navigator !== "undefined" && !navigator.onLine) {
      throw new Error("You appear to be offline. Check your connection and try again.");
    }
    throw error;
  } finally {
    cleanup();
  }
}

function isRetryableStatus(status: number) {
  return status === 408 || status === 429 || status === 502 || status === 503 || status === 504;
}

function waitWithSignal(ms: number, signal?: AbortSignal | null) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = globalThis.setTimeout(() => {
      if (signal) signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function fetchWithRetry(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: {
    timeoutMs?: number;
    retries?: number;
    baseDelayMs?: number;
    retryOnStatuses?: number[];
  } = {},
): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  const defaultRetries = method === "GET" || method === "HEAD" ? 2 : 0;
  const retries = options.retries ?? defaultRetries;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const baseDelayMs = options.baseDelayMs ?? 350;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetchWithTimeout(input, init, timeoutMs);
      const shouldRetry = options.retryOnStatuses
        ? options.retryOnStatuses.includes(response.status)
        : isRetryableStatus(response.status);
      if (shouldRetry && attempt < retries) {
        const retryAfterHeader = response.headers.get("Retry-After");
        const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : NaN;
        const backoff = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
          ? Math.min(retryAfterSeconds * 1000, 5_000)
          : baseDelayMs * 2 ** attempt + Math.round(Math.random() * 120);
        await waitWithSignal(backoff, init.signal);
        continue;
      }
      return response;
    } catch (error) {
      if (init.signal?.aborted) {
        throw error;
      }
      lastError = error;
      if (attempt >= retries) {
        throw error;
      }
      const backoff = baseDelayMs * 2 ** attempt + Math.round(Math.random() * 120);
      await waitWithSignal(backoff, init.signal);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Request failed.");
}
