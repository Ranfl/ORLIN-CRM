const jwt = require("jsonwebtoken");

const secret = process.env.JWT_SECRET || "";
if (Buffer.byteLength(secret, "utf8") < 32) {
  throw new Error("JWT_SECRET minimal 32 byte; gunakan secret acak yang kuat.");
}

const parseSessionLifetime = (value) => {
  const match = /^(\d+)(s|m|h|d)$/.exec(value);
  if (!match)
    throw new Error("JWT_EXPIRES_IN harus memakai satuan s, m, h, atau d.");
  const factor = { s: 1, m: 60, h: 3600, d: 86400 }[match[2]];
  const seconds = Number(match[1]) * factor;
  if (!Number.isSafeInteger(seconds) || seconds < 300 || seconds > 86400) {
    throw new Error("JWT_EXPIRES_IN harus antara 5 menit dan 24 jam.");
  }
  return seconds;
};

const sessionTtlSeconds = parseSessionLifetime(
  process.env.JWT_EXPIRES_IN || "8h",
);

const generateToken = (user, sessionId, tabHash) =>
  jwt.sign({ id: String(user.id), tab: tabHash }, secret, {
    algorithm: "HS256",
    issuer: "orlin-crm",
    audience: "orlin-crm-web",
    jwtid: sessionId,
    expiresIn: sessionTtlSeconds,
  });

const verifyToken = (token) =>
  jwt.verify(token, secret, {
    algorithms: ["HS256"],
    issuer: "orlin-crm",
    audience: "orlin-crm-web",
  });

module.exports = {
  generateToken,
  verifyToken,
  sessionTtlSeconds,
  parseSessionLifetime,
};
