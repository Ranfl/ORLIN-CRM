const express = require("express");

const { authenticate, authorize } = require("../middleware/auth.middleware");

const c = require("../controllers/campaign.controller");
const {requireDeveloperTools}=require("../utils/operationalPolicy");

const router = express.Router();

router.use(authenticate);

// ==========================================
// OWNER + STAFF
// ==========================================

router.get("/", c.getCampaigns);

router.get("/:id", c.getCampaignById);

router.get("/:id/delivery-readiness", c.getReadiness);

router.get("/:id/target-preview", c.previewTargets);

router.get("/:id/targets", c.getTargets);

router.get("/:id/delivery-summary", c.getDeliverySummary);

router.get("/:id/delivery-logs", c.getDeliveryLogs);

// ==========================================
// OWNER ONLY
// ==========================================

router.post("/", authorize("owner"), c.createCampaign);
router.post("/:id/checkout-approval",authorize("owner"),c.approveCheckout);
router.patch("/:id/checkout-revoke",authorize("owner"),c.revokeCheckout);

router.put("/:id", authorize("owner"), c.editCampaign);
router.delete("/:id", authorize("owner"), c.deleteCampaign);

router.post(
  "/:id/generate-targets",
  authorize("owner"),
  c.generateCampaignTargets,
);

router.post("/:id/simulate", authorize("owner"), requireDeveloperTools, c.simulateDelivery);

router.post("/:id/test-delivery", authorize("owner"), requireDeveloperTools, c.testDelivery);

// ==========================================
// CAMPAIGN LIFECYCLE
// ==========================================

router.patch("/:id/schedule", authorize("owner"), c.schedule);

router.patch("/:id/start", authorize("owner"), c.start);

router.patch("/:id/complete", authorize("owner"), c.complete);

router.patch("/:id/cancel", authorize("owner"), c.cancel);

module.exports = router;
