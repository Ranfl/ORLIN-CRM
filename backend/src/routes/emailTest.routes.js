// Provider deferred; keep the URL contract without contacting SMTP.
const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/auth.middleware");
const disabled = (_req, res) =>
  res
    .status(503)
    .json({ success: false, message: "Integrasi email belum diaktifkan." });
router.use(authenticate, authorize("owner"));
router.get("/verify", disabled);
router.post("/send", disabled);
module.exports = router;
