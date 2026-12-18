// Provider deferred. Do not receive, log or acknowledge unverified webhook payloads.
// Restore the verified-signature webhook implementation when onboarding the real provider.
const router = require("express").Router();
const disabled = (_req, res) =>
  res
    .status(503)
    .json({ success: false, message: "Integrasi WhatsApp belum diaktifkan." });
router.get("/webhook", disabled);
router.post("/webhook", disabled);
module.exports = router;
