import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  request,
  ApiError,
  subscribeSessionEvent,
  advanceSessionGeneration,
  discardPageSession,
  acceptPageSession,
  getSessionGeneration,
  hasPageSession,
  releasePageSession,
} from "../src/api/client.js";
import { authApi } from "../src/api/auth.js";
const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
beforeEach(() => discardPageSession());
const testKey = "a".repeat(64);
const account = {
  id: "1",
  name: "Test Owner",
  username: "owner",
  role: "owner",
  isActive: true,
  mustChangePassword: false,
};
test("same-origin JSON credentials, query encoding; no bearer token", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "/api/customers?page=2&search=Rani+Putri&status=active");
    assert.equal(opts.credentials, "include");
    assert.equal(opts.cache, "no-store");
    assert.equal(opts.headers.Authorization, undefined);
    return json(200, { success: true, data: [] });
  });
  assert.deepEqual(
    (
      await request("/api/customers", {
        query: { page: 2, search: "Rani Putri", status: "active", empty: null },
      })
    ).data,
    [],
  );
});
test("authentication payload follows hardened backend and extracts user", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "/api/auth/login");
    assert.equal(opts.method, "POST");
    assert.deepEqual(JSON.parse(opts.body), {
      username: "owner",
      password: "old",
    });
    return json(200, {
      success: true,
      data: { user: account, sessionKey: testKey },
    });
  });
  assert.deepEqual(await authApi.login(" owner ", "old"), account);
});
test("invalid user shape is rejected", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    json(200, { success: true, data: { user: { ...account, role: "admin" } } }),
  );
  await assert.rejects(authApi.me(), ApiError);
});
test("no false success for HTML fallback or success:false", async (t) => {
  const stub = t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response("<html>oops</html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      }),
  );
  await assert.rejects(request("/api/health"), /Respons API tidak valid/);
  stub.mock.mockImplementation(async () =>
    json(200, { success: false, message: "rejected" }),
  );
  await assert.rejects(request("/api/health"), /rejected/);
});
test("auth events: 401 expired; ordinary forbidden does not force logout", async (t) => {
  const events = [];
  const stop = subscribeSessionEvent((e) => events.push(e.type));
  t.after(stop);
  const stub = t.mock.method(globalThis, "fetch", async () =>
    json(401, { success: false, message: "Invalid or expired session" }),
  );
  await assert.rejects(request("/api/users"), (e) => e.status === 401);
  await assert.rejects(
    authApi.login("owner", "wrong"),
    (e) => e.status === 401,
  );
  stub.mock.mockImplementation(async () =>
    json(403, { success: false, message: "Access forbidden" }),
  );
  await assert.rejects(request("/api/users"), (e) => e.status === 403);
  assert.deepEqual(events, ["expired"]);
  stub.mock.mockImplementation(async () =>
    json(403, {
      success: false,
      code: "PASSWORD_CHANGE_REQUIRED",
      message: "Ganti password",
    }),
  );
  await assert.rejects(
    request("/api/customers"),
    (e) => e.code === "PASSWORD_CHANGE_REQUIRED",
  );
  assert.deepEqual(events, ["expired", "password-required"]);
});
test("stale request from previous session cannot trigger invalidation", async (t) => {
  let resolve;
  const events = [];
  const stop = subscribeSessionEvent((e) => events.push(e.type));
  t.after(stop);
  t.mock.method(
    globalThis,
    "fetch",
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const pending = request("/api/customers");
  advanceSessionGeneration();
  resolve(json(401, { success: false, message: "expired" }));
  await assert.rejects(pending, (e) => e.status === 401);
  assert.deepEqual(events, []);
});
test("password change request and logout use backend contract", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    calls.push([
      url,
      opts.method,
      opts.body ? JSON.parse(opts.body) : undefined,
    ]);
    return json(200, { success: true, message: "OK" });
  });
  await authApi.changePassword("old", "new-long-secret");
  await authApi.logout();
  assert.deepEqual(calls, [
    [
      "/api/auth/change-password",
      "POST",
      { currentPassword: "old", newPassword: "new-long-secret" },
    ],
    ["/api/auth/logout", "POST", undefined],
  ]);
});
test("network failures, timeouts and rate limit are explicit", async (t) => {
  const stub = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("offline");
  });
  await assert.rejects(request("/api/health"), /Tidak dapat terhubung/);
  stub.mock.mockImplementation(
    async (url, opts) =>
      new Promise((_, reject) =>
        opts.signal.addEventListener(
          "abort",
          () => reject(opts.signal.reason),
          { once: true },
        ),
      ),
  );
  await assert.rejects(
    request("/api/health", { timeoutMs: 10 }),
    /terlalu lama/,
  );
  stub.mock.mockImplementation(
    async () =>
      new Response(
        JSON.stringify({ success: false, message: "rate limited" }),
        {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "120" },
        },
      ),
  );
  await assert.rejects(
    request("/api/health"),
    (e) => e.status === 429 && e.retryAfter === "120",
  );
});
test("reject external paths", async () => {
  for (const path of [
    "https://example.com/api/auth",
    "//example.com/api/auth",
    "/api/../secret",
    "/api/%2e%2e/secret",
  ])
    await assert.rejects(request(path), TypeError);
});

test("all unsafe methods carry the backend CSRF header; safe methods omit it", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (_url, opts) => {
    calls.push([opts.method, opts.headers["X-ORLIN-CSRF"]]);
    return json(200, { success: true });
  });
  for (const method of [
    "GET",
    "HEAD",
    "OPTIONS",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "post",
  ])
    await request("/api/customers", { method });
  assert.deepEqual(calls, [
    ["GET", undefined],
    ["HEAD", undefined],
    ["OPTIONS", undefined],
    ["POST", "1"],
    ["PUT", "1"],
    ["PATCH", "1"],
    ["DELETE", "1"],
    ["post", "1"],
  ]);
});

test("selector requires login; omitted on public catalog and login; new document has no selector", async (t) => {
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    seen.push([
      url,
      opts.headers["X-ORLIN-SESSION"],
      opts.headers.Authorization,
    ]);
    return json(200, {
      success: true,
      data: { user: account, sessionKey: testKey },
    });
  });
  assert.equal(hasPageSession(), false);
  await authApi.login("owner", "password");
  assert.equal(hasPageSession(), true);
  await authApi.me();
  await request("/api/public/services", { credentials: "omit" });
  const freshDocument = await import("../src/api/client.js?new-document");
  await freshDocument.request("/api/auth/me");
  assert.deepEqual(seen, [
    ["/api/auth/login", undefined, undefined],
    ["/api/auth/me", testKey, undefined],
    ["/api/public/services", undefined, undefined],
    ["/api/auth/me", undefined, undefined],
  ]);
});
test("pagehide only releases current selector and sends best-effort logout", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    calls.push([url, opts.headers["X-ORLIN-SESSION"], opts.keepalive]);
    return json(200, { success: true });
  });
  acceptPageSession(testKey, getSessionGeneration());
  releasePageSession();
  assert.equal(hasPageSession(), false);
  await request("/api/auth/me");
  assert.deepEqual(calls, [
    ["/api/auth/logout", testKey, true],
    ["/api/auth/me", undefined, undefined],
  ]);
});
test("login response from abandoned document cannot restore access", async (t) => {
  let resolve;
  t.mock.method(
    globalThis,
    "fetch",
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const pending = authApi.login("owner", "password");
  releasePageSession();
  resolve(
    json(200, { success: true, data: { user: account, sessionKey: testKey } }),
  );
  await assert.rejects(pending, /Login dibatalkan/);
  assert.equal(hasPageSession(), false);
});
test("reject invalid session selector without falling back to cookies", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    json(200, {
      success: true,
      data: { user: account, sessionKey: "invalid" },
    }),
  );
  await assert.rejects(authApi.login("owner", "password"), /Respons sesi/);
  assert.equal(hasPageSession(), false);
});
