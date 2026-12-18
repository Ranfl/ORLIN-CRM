const { sessionTtlSeconds } = require("./jwt");

const cookieName = process.env.AUTH_COOKIE_NAME || "orlin_token";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === "true",
  sameSite: "lax",
  path: "/",
};

const setAuthCookie = (res, token, expiresAt) =>
  res.cookie(cookieName, token, {
    ...cookieOptions,
    maxAge: Math.min(sessionTtlSeconds * 1000, Math.max(0, expiresAt.getTime() - Date.now())),
  });

const clearAuthCookie = (res) => res.clearCookie(cookieName, cookieOptions);

module.exports = { cookieName, setAuthCookie, clearAuthCookie };
