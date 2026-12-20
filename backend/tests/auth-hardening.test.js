"use strict";

// Isolated test: real HTTP/Express/JWT/bcrypt; in-memory database double.
// It deliberately never loads database.js or executes real SQL.
process.env.NODE_ENV = "test";
process.env.JWT_SECRET =
  "test-only-" + require("node:crypto").randomBytes(32).toString("hex");
process.env.JWT_EXPIRES_IN = "8h";
process.env.AUTH_COOKIE_NAME = "orlin_test_token";
process.env.COOKIE_SECURE = "false";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const { Op, UniqueConstraintError } = require("sequelize");

const users = new Map();
const sessions = new Map();
const match = (row, where) =>
  Object.entries(where).every(([key, value]) => {
    if (value && typeof value === "object") {
      if (Object.hasOwn(value, Op.gt)) return row[key] > value[Op.gt];
      if (Object.hasOwn(value, Op.lt)) return row[key] < value[Op.lt];
    }
    return value === null
      ? row[key] == null
      : String(row[key]) === String(value);
  });

function wrap(row) {
  return Object.assign(row, {
    async update(changes) {
      Object.assign(this, changes);
      return this;
    },
  });
}

let failRead = false;
const User = {
  async findOne({ where }) {
    return [...users.values()].find((u) => match(u, where)) || null;
  },
  async findByPk(id) {
    if (failRead) throw new Error("Mock DB unavailable");
    return users.get(String(id)) || null;
  },
  async findAll() {
    return [...users.values()];
  },
  async create(values) {
    if ([...users.values()].some((u) => u.username === values.username)) {
      throw new UniqueConstraintError({ errors: [] });
    }
    const row = wrap({ ...values, id: String(users.size + 1) });
    users.set(row.id, row);
    return row;
  },
};

const AuthSession = {
  async create(values) {
    const row = { ...values, revokedAt: null };
    sessions.set(row.id, row);
    return row;
  },
  async findOne({ where }) {
    return [...sessions.values()].find((s) => match(s, where)) || null;
  },
  async update(changes, { where }) {
    for (const row of sessions.values())
      if (match(row, where)) Object.assign(row, changes);
  },
  async destroy({ where }) {
    for (const row of sessions.values())
      if (match(row, where)) sessions.delete(row.id);
  },
};

const stub = (relativePath, exports) => {
  const filename = require.resolve(relativePath);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
};

// Resolve but never run production DB/model modules.
stub("../src/config/database", {
  async transaction(callback) {
    return callback({ LOCK: { UPDATE: "UPDATE" } });
  },
});
stub("../src/models/User", User);
stub("../src/models/AuthSession", AuthSession);
stub("../src/middleware/security.middleware", {
  loginLimiter: (req, res, next) => next(),
});

const authRoutes = require("../src/routes/auth.routes");
const userRoutes = require("../src/routes/user.routes");
const { authenticate } = require("../src/middleware/auth.middleware");
const { parseSessionLifetime, verifyToken } = require("../src/utils/jwt");
const { validateNewPassword } = require("../src/utils/account");

test("session TTL and password input policy", () => {
  assert.equal(parseSessionLifetime("8h"), 28800);
  assert.equal(parseSessionLifetime("1d"), 86400);
  assert.throws(() => parseSessionLifetime("8"));
  assert.throws(() => parseSessionLifetime("2d"));
  assert.throws(() => validateNewPassword("too short"));
  assert.throws(() => validateNewPassword("😊".repeat(19))); // 76 UTF-8 bytes
  assert.equal(
    validateNewPassword("long test-only phrase"),
    "long test-only phrase",
  );
});

test("auth and RBAC HTTP flow with mock persistence", async (t) => {
  const oldOwnerPw = "temporary owner test phrase";
  const newOwnerPw = "replacement owner test phrase";
  const tmpStaffPw = "temporary staff test phrase";
  const staffPw = "replacement staff test phrase";
  const resetPw = "reset staff test phrase";
  const updatedStaffPw = "staff password after reset";
  await User.create({
    name: "Test Owner",
    username: "owner",
    email: null,
    role: "owner",
    isActive: true,
    mustChangePassword: true,
    passwordHash: await bcrypt.hash(oldOwnerPw, 12),
  });

  const app = express();
  app.use(express.json(), cookieParser());
  app.use("/api/auth", authRoutes);
  app.use("/api/users", userRoutes);
  app.get("/api/shared-test", authenticate, (req, res) =>
    res.json({ success: true }),
  );
  app.use((err, req, res, next) =>
    res.status(err.status || 500).json({
      success: false,
      message: err.status ? err.message : "Internal server error",
    }),
  );
  const http = await new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
  t.after(() => new Promise((resolve) => http.close(resolve)));
  const base = "http://127.0.0.1:" + http.address().port;

  const keys = new Map();
  async function call(
    method,
    path,
    { cookie, key = keys.get(cookie), body, status } = {},
  ) {
    const response = await fetch(base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
        ...(key ? { "X-ORLIN-SESSION": key } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const json = await response.json();
    assert.equal(
      response.status,
      status,
      method + " " + path + " " + JSON.stringify(json),
    );
    const setCookie =
      response.headers
        .getSetCookie()
        .find((v) => v.startsWith("orlin_test_token_tab_")) || "";
    const selectedCookie = setCookie.split(";")[0];
    if (json.data?.sessionKey) keys.set(selectedCookie, json.data.sessionKey);
    return { json, cookie: selectedCookie, setCookie };
  }

  const login = (username, password, status = 200) =>
    call("POST", "/api/auth/login", { body: { username, password }, status });
  const changePassword = (cookie, currentPassword, newPassword, status = 200) =>
    call("POST", "/api/auth/change-password", {
      cookie,
      body: { currentPassword, newPassword },
      status,
    });

  await call("GET", "/api/auth/me", { status: 401 });
  await login("missing", oldOwnerPw, 401);
  await login("owner", "bad", 401);
  const first = await login("owner", oldOwnerPw);
  assert.equal(first.json.data.user.mustChangePassword, true);
  assert.ok(!("passwordHash" in first.json.data.user));
  assert.match(first.setCookie, /HttpOnly/i);
  assert.match(first.setCookie, /SameSite=Lax/i);
  assert.match(first.setCookie, /Path=\/api(?:;|$)/i);
  assert.match(first.json.data.sessionKey, /^[a-f0-9]{64}$/);
  await call("GET", "/api/auth/me", {
    cookie: first.cookie,
    key: null,
    status: 401,
  });
  await call("GET", "/api/auth/me", {
    cookie: first.cookie,
    key: "a".repeat(64),
    status: 401,
  });
  await call("GET", "/api/auth/me", {
    key: keys.get(first.cookie),
    status: 401,
  });
  const token = decodeURIComponent(first.cookie.split("=")[1]);
  const payload = verifyToken(token);
  assert.equal(payload.exp - payload.iat, 28800);
  assert.ok(sessions.has(payload.jti));
  assert.match(payload.tab, /^[a-f0-9]{64}$/);
  assert.notEqual(payload.tab, first.json.data.sessionKey);
  await call("GET", "/api/users", { cookie: first.cookie, status: 403 });
  await call("GET", "/api/auth/me", { cookie: first.cookie, status: 200 });
  const otherOwnerFirst = await login("owner", oldOwnerPw);
  await changePassword(first.cookie, oldOwnerPw, oldOwnerPw, 400);
  await changePassword(first.cookie, oldOwnerPw, newOwnerPw);
  await call("GET", "/api/auth/me", {
    cookie: otherOwnerFirst.cookie,
    status: 401,
  });
  await call("GET", "/api/auth/me", { cookie: first.cookie, status: 401 });
  await login("owner", oldOwnerPw, 401);
  const owner = (await login("owner", newOwnerPw)).cookie;
  await call("GET", "/api/users", { cookie: owner, status: 200 });
  // Soft capacity guard: never silently overwrite or evict another tab.
  const crowdedJar = Array.from(
    { length: 10 },
    (_, i) =>
      "orlin_test_token_tab_" + i.toString(16).padStart(64, "0") + "=unused",
  ).join("; ");
  const sessionsBefore = sessions.size;
  await call("POST", "/api/auth/login", {
    cookie: crowdedJar,
    body: { username: "owner", password: newOwnerPw },
    status: 429,
  });
  assert.equal(sessions.size, sessionsBefore);

  const staffBody = {
    name: "Test Staff",
    username: "teststaff",
    password: tmpStaffPw,
  };
  await call("POST", "/api/users", {
    cookie: owner,
    body: { ...staffBody, role: "owner" },
    status: 400,
  });
  const created = await call("POST", "/api/users", {
    cookie: owner,
    body: staffBody,
    status: 201,
  });
  const staffId = created.json.data.id;
  assert.equal(created.json.data.role, "staff");
  assert.ok(!("passwordHash" in created.json.data));
  await call("POST", "/api/users", {
    cookie: owner,
    body: staffBody,
    status: 409,
  });
  await call("PATCH", "/api/users/1/status", {
    cookie: owner,
    body: { isActive: false },
    status: 403,
  });
  await call("PATCH", "/api/users/" + staffId + "/status", {
    cookie: owner,
    body: { isActive: "false" },
    status: 400,
  });

  const staffFirst = (await login("teststaff", tmpStaffPw)).cookie;
  await call("GET", "/api/shared-test", { cookie: staffFirst, status: 403 });
  await changePassword(staffFirst, tmpStaffPw, staffPw);
  let staff = (await login("teststaff", staffPw)).cookie;
  await call("GET", "/api/shared-test", { cookie: staff, status: 200 });
  await call("GET", "/api/users", { cookie: staff, status: 403 });
  // Simulate two browser tabs sharing the exact same cookie jar.
  const combined = owner + "; " + staff;
  await call("GET", "/api/auth/me", {
    cookie: combined,
    key: null,
    status: 401,
  });
  const ownerTab = await call("GET", "/api/auth/me", {
    cookie: combined,
    key: keys.get(owner),
    status: 200,
  });
  const staffTab = await call("GET", "/api/auth/me", {
    cookie: combined,
    key: keys.get(staff),
    status: 200,
  });
  assert.equal(ownerTab.json.data.user.role, "owner");
  assert.equal(staffTab.json.data.user.role, "staff");
  // A valid JWT from another tab cannot be substituted under this cookie name.
  const wrongBinding = owner.split("=")[0] + "=" + staff.split("=")[1];
  await call("GET", "/api/auth/me", {
    cookie: wrongBinding,
    key: keys.get(owner),
    status: 401,
  });
  await call("POST", "/api/auth/logout", {
    cookie: combined,
    key: keys.get(staff),
    status: 200,
  });
  await call("GET", "/api/auth/me", { cookie: staff, status: 401 });
  await call("GET", "/api/auth/me", {
    cookie: combined,
    key: keys.get(owner),
    status: 200,
  });

  staff = (await login("teststaff", staffPw)).cookie;
  const staffOther = (await login("teststaff", staffPw)).cookie;
  await call("GET", "/api/auth/me", { cookie: staffOther, status: 200 });
  await call("POST", "/api/users/" + staffId + "/reset-password", {
    cookie: owner,
    body: { newPassword: resetPw },
    status: 200,
  });
  await call("GET", "/api/auth/me", { cookie: staff, status: 401 });
  await call("GET", "/api/auth/me", { cookie: staffOther, status: 401 });
  await call("GET", "/api/auth/me", { cookie: owner, status: 200 });
  await login("teststaff", staffPw, 401);
  const staffReset = (await login("teststaff", resetPw)).cookie;
  await call("GET", "/api/shared-test", { cookie: staffReset, status: 403 });
  await changePassword(staffReset, resetPw, updatedStaffPw);
  staff = (await login("teststaff", updatedStaffPw)).cookie;
  await call("PATCH", "/api/users/" + staffId + "/status", {
    cookie: owner,
    body: { isActive: false },
    status: 200,
  });
  await call("GET", "/api/auth/me", { cookie: staff, status: 401 });
  await login("teststaff", updatedStaffPw, 401);
  await call("PATCH", "/api/users/" + staffId + "/status", {
    cookie: owner,
    body: { isActive: true },
    status: 200,
  });
  await call("GET", "/api/auth/me", { cookie: staff, status: 401 });
  staff = (await login("teststaff", updatedStaffPw)).cookie;
  const staffJti = verifyToken(decodeURIComponent(staff.split("=")[1])).jti;
  sessions.get(staffJti).expiresAt = new Date(0);
  await call("GET", "/api/auth/me", { cookie: staff, status: 401 });

  failRead = true;
  await call("GET", "/api/auth/me", { cookie: owner, status: 500 });
  failRead = false;
});
