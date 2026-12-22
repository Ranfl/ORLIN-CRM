const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");

// ROUTES
const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./routes/auth.routes");
const customerRoutes = require("./routes/customer.routes");
const serviceRoutes = require("./routes/service.routes");
const publicRoutes = require('./routes/public.routes');
const transactionRoutes = require("./routes/transaction.routes");
const analysisRoutes = require("./routes/analysis.routes");
const promotionRoutes = require("./routes/promotion.routes");
const campaignRoutes = require("./routes/campaign.routes");
const notificationRoutes = require("./routes/notification.routes");
const crmInsightRoutes = require("./routes/crmInsight.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const reportRoutes = require("./routes/report.routes");
const aiAdvisorRoutes = require("./routes/aiAdvisor.routes");
const userRoutes = require("./routes/user.routes");

// MIDDLEWARE
const { authenticate, authorize } = require("./middleware/auth.middleware");

const {
  apiLimiter,
  loginLimiter,
  csrfProtection,
  deliveryUnavailable,
} = require("./middleware/security.middleware");

// INITIALIZATION
const app = express();

const isProduction = process.env.NODE_ENV === "production";

app.disable("x-powered-by");

app.set("trust proxy", false);

// SECURITY HEADERS
app.use(helmet());

// CORS CONFIGURATION
const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (isProduction && allowedOrigins.length === 0) {
  throw new Error("CORS_ALLOWED_ORIGINS wajib dikonfigurasi di production.");
}

for (const origin of allowedOrigins) {
  let parsed;

  try {
    parsed = new URL(origin);
  } catch {
    throw new Error("Konfigurasi CORS origin tidak valid.");
  }

  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    parsed.origin !== origin ||
    (isProduction && parsed.protocol !== "https:")
  ) {
    throw new Error("Konfigurasi CORS origin tidak valid.");
  }
}

if (isProduction && process.env.COOKIE_SECURE !== "true") {
  throw new Error("COOKIE_SECURE harus true di production.");
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, false);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      const error = new Error("Origin tidak diizinkan.");

      error.status = 403;

      return callback(error);
    },

    credentials: true,

    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],

    allowedHeaders: ["Content-Type", "Authorization", "X-ORLIN-CSRF", "X-ORLIN-SESSION"],

    optionsSuccessStatus: 204,
  }),
);

// LOGGING
morgan.token("request-path", (req) => req.path);

app.use(morgan(":method :request-path :status :response-time ms"));

// API PROTECTION
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");

  next();
});

app.use("/api", apiLimiter);

// WhatsApp webhook belum diaktifkan kembali
app.use("/api/whatsapp", deliveryUnavailable);

// Provider callbacks have independent high-entropy authentication; only these two POST routes bypass browser CSRF.
app.use("/api/delivery-webhooks", require("./routes/deliveryWebhook.routes"));
app.use("/api", csrfProtection);

// REQUEST PARSER
app.use(cookieParser());

app.use(
  express.json({
    limit: "2mb",
  }),
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "2mb",
    parameterLimit: 100,
  }),
);

// LOGIN PROTECTION
app.post("/api/auth/login", loginLimiter);

// TEMPORARY DELIVERY PROTECTION
app.use(
  "/api/email-test",
  authenticate,
  authorize("owner"),
  deliveryUnavailable,
);

app.post(
  "/api/campaigns/:id/test-delivery",
  authenticate,
  authorize("owner"),
  deliveryUnavailable,
);

// API ROUTES
app.use("/api", healthRoutes);

app.use("/api/auth", authRoutes);

app.use("/api/users", userRoutes);

app.use("/api/customers", customerRoutes);

app.use("/api/services", serviceRoutes);
app.use('/api/public', publicRoutes);

app.use("/api/transactions", transactionRoutes);

app.use("/api/analysis", analysisRoutes);

app.use("/api/promotion-strategies", promotionRoutes);

app.use("/api/campaigns", campaignRoutes);

app.use("/api/notifications", notificationRoutes);

app.use("/api/crm-insights", crmInsightRoutes);

app.use("/api/dashboard", dashboardRoutes);

app.use("/api/reports", reportRoutes);

app.use("/api/ai-advisor", aiAdvisorRoutes);

// ROOT ROUTE
app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    application: "ORLIN CRM API",
    message: "Backend service is running",
  });
});

// SWAGGER DOCUMENTATION
const swaggerEnabled = !isProduction && process.env.SWAGGER_ENABLED === "true";

if (swaggerEnabled) {
  const {
    swaggerUi,
    swaggerDocument,
    swaggerUiOptions,
  } = require("./config/swagger");

  app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument, swaggerUiOptions),
  );

  app.get("/api-docs.json", (req, res) => {
    return res.status(200).json(swaggerDocument);
  });
}

// 404 HANDLER
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "Endpoint not found",
  });
});

// GLOBAL ERROR HANDLER
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const candidateStatus = err.status || err.statusCode;

  const status =
    Number.isInteger(candidateStatus) &&
    candidateStatus >= 400 &&
    candidateStatus <= 599
      ? candidateStatus
      : 500;

  console.error("[API Error]", {
    method: req.method,
    path: req.path,
    status,
    type: err.name,
  });

  let message;

  if (err.type === "entity.parse.failed") {
    message = "Format JSON tidak valid.";
  } else if (status === 413) {
    message = "Ukuran request melebihi batas.";
  } else if (status >= 500) {
    message =
      status === 502 || status === 503
        ? "Layanan sementara tidak tersedia."
        : "Internal server error";
  } else {
    message = err.message || "Request gagal diproses.";
  }

  return res.status(status).json({
    success: false,
    message,
  });
});

module.exports = app;
