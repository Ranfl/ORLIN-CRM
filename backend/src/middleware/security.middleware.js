const { rateLimit } = require("express-rate-limit");

// GENERAL API RATE LIMIT
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,

  limit: 300,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  message: {
    success: false,
    message: "Terlalu banyak request. Silakan coba kembali nanti.",
  },
});

// LOGIN RATE LIMIT
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 10,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  skipSuccessfulRequests: true,

  message: {
    success: false,
    message:
      "Terlalu banyak percobaan login. Silakan coba kembali dalam 15 menit.",
  },
});

// CSRF PROTECTION FOR API
const csrfProtection = (req, res, next) => {
  const safeMethods = ["GET", "HEAD", "OPTIONS"];

  if (safeMethods.includes(req.method)) {
    return next();
  }

  const csrfHeader = req.get("X-ORLIN-CSRF");

  if (csrfHeader !== "1") {
    return res.status(403).json({
      success: false,
      message: "Request ditolak oleh CSRF protection.",
    });
  }

  return next();
};

// TEMPORARY DELIVERY PROTECTION
const deliveryUnavailable = (req, res) => {
  return res.status(503).json({
    success: false,
    message: "Integrasi pengiriman WhatsApp dan email sementara dinonaktifkan.",
  });
};

module.exports = {
  apiLimiter,
  loginLimiter,
  csrfProtection,
  deliveryUnavailable,
};
