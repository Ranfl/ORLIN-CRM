const { randomBytes, createHash } = require("node:crypto");
const { sessionTtlSeconds } = require("./jwt");

const cookieName = process.env.AUTH_COOKIE_NAME || "orlin_token";
if (!/^[a-zA-Z0-9_-]{1,64}$/.test(cookieName))
  throw new Error("AUTH_COOKIE_NAME tidak valid.");
const SESSION_HEADER = "X-ORLIN-SESSION";
const prefix = cookieName + "_tab_";
const MAX_TAB_COOKIES = 10;
const cookieOptions = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === "true",
  sameSite: "lax",
  path: "/api",
};
const createSessionKey = () => randomBytes(32).toString("hex");
const sessionKeyHash = (key) =>
  typeof key === "string" && /^[a-f0-9]{64}$/.test(key)
    ? createHash("sha256").update(key, "ascii").digest("hex")
    : null;
const tabCookieName = (hash) => prefix + hash;
const countTabCookies = (req) =>
  Object.keys(req.cookies || {}).filter(
    (name) =>
      name.startsWith(prefix) &&
      /^[a-f0-9]{64}$/.test(name.slice(prefix.length)),
  ).length;

const readTabSession = (req) => {
  const hash = sessionKeyHash(req.get(SESSION_HEADER));
  if (!hash) return null;
  const token = req.cookies?.[tabCookieName(hash)];
  return typeof token === "string" && token ? { hash, token } : null;
};

const setAuthCookie = (res, hash, token, expiresAt) => {
  // Remove the legacy global cookie; never overwrite any other document's cookie.
  res.clearCookie(cookieName, { ...cookieOptions, path: "/" });
  res.cookie(tabCookieName(hash), token, {
    ...cookieOptions,
    maxAge: Math.min(
      sessionTtlSeconds * 1000,
      Math.max(0, expiresAt.getTime() - Date.now()),
    ),
  });
};
const clearAuthCookie = (res, hash) =>
  res.clearCookie(tabCookieName(hash), cookieOptions);

module.exports = {
  SESSION_HEADER,
  MAX_TAB_COOKIES,
  createSessionKey,
  sessionKeyHash,
  countTabCookies,
  readTabSession,
  setAuthCookie,
  clearAuthCookie,
};
