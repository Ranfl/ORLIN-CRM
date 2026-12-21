// All browser requests go through the application's same-origin REST API.
// JWT stays in an HttpOnly cookie. The document-only selector is not a standalone credential.
export class ApiError extends Error {
  constructor(message, { status = 0, code = null, retryAfter = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

const listeners = new Set();
let sessionGeneration = 0;
// No storage, URL, broadcasting or shared worker: a new document has no selector.
let sessionKey = null;
export const hasPageSession = () => sessionKey !== null;
export function acceptPageSession(key, generation) {
  if (generation !== sessionGeneration) return false;
  if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key))
    throw new ApiError("Respons sesi tidak sesuai kontrak.");
  sessionKey = key;
  advanceSessionGeneration();
  return true;
}
export const getSessionGeneration = () => sessionGeneration;
export function discardPageSession() {
  sessionKey = null;
  advanceSessionGeneration();
}
export function releasePageSession() {
  const key = sessionKey;
  discardPageSession();
  // Best-effort only: the browser may terminate a document before delivery.
  // Server-side expiry remains authoritative; no token is stored to restore login.
  if (!key) return;
  try {
    void fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      redirect: "error",
      keepalive: true,
      headers: {
        Accept: "application/json",
        "X-ORLIN-CSRF": "1",
        "X-ORLIN-SESSION": key,
      },
    }).catch(() => {});
  } catch {
    /* document may already be shutting down */
  }
}
export const subscribeSessionEvent = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const advanceSessionGeneration = () => {
  sessionGeneration += 1;
};

const notifySession = (event, generation) => {
  if (generation === sessionGeneration) {
    for (const listener of listeners) listener(event);
  }
};

export async function request(
  path,
  {
    method = "GET",
    body,
    query,
    signal,
    sessionEvents = true,
    timeoutMs = 30000,
    credentials = "include",
  } = {},
) {
  // Reject absolute URLs and path traversal so credentials never go to external hosts.
  if (typeof path !== "string" || !/^\/api\/[a-zA-Z0-9_/-]+$/.test(path)) {
    throw new TypeError("Request harus menggunakan path /api/... relatif.");
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query || {})) {
    if (value === null || value === undefined || value === "") continue;
    if (Array.isArray(value))
      value.forEach((item) => params.append(key, String(item)));
    else params.set(key, String(value));
  }
  const url = params.size ? `${path}?${params}` : path;
  const generation = sessionGeneration;
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(url, {
      method,
      credentials,
      cache: "no-store",
      redirect: "error",
      headers: {
        Accept: "application/json",

        // Ngrok compatibility for public service catalog
        ...(typeof window !== "undefined" &&
        window.location.hostname === "paving-obtain-bouncy.ngrok-free.dev" &&
        path === "/api/public/services"
          ? { "ngrok-skip-browser-warning": "1" }
          : {}),

        ...(sessionKey && credentials !== "omit" && path !== "/api/auth/login"
          ? { "X-ORLIN-SESSION": sessionKey }
          : {}),

        ...(!["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())
          ? { "X-ORLIN-CSRF": "1" }
          : {}),

        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    const contentType = response.headers.get("content-type") || "";
    const json = contentType.includes("application/json")
      ? await response.json().catch(() => null)
      : null;
    if (!response.ok || !json || json.success !== true) {
      const error = new ApiError(
        typeof json?.message === "string"
          ? json.message
          : response.ok
            ? "Respons API tidak valid."
            : `Request gagal (HTTP ${response.status}).`,
        {
          status: response.status,
          code: json?.code || null,
          retryAfter: response.headers.get("retry-after"),
        },
      );
      if (sessionEvents && response.status === 401)
        notifySession({ type: "expired" }, generation);
      if (
        sessionEvents &&
        response.status === 403 &&
        json?.code === "PASSWORD_CHANGE_REQUIRED"
      ) {
        notifySession({ type: "password-required" }, generation);
      }
      throw error;
    }
    return json;
  } catch (error) {
    if (signal?.aborted) throw signal.reason || error;
    if (timedOut)
      throw new ApiError(
        "Server terlalu lama merespons. Periksa koneksi sebelum mencoba kembali.",
      );
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      "Tidak dapat terhubung ke backend. Pastikan server aktif dan periksa koneksi.",
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
