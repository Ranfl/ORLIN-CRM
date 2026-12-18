const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const {
  validateTransaction,
  validateTransactionId,
  validateCancellation,
} = require("../middleware/transaction.validation");
const {
  getTransactions,
  getTransactionById,
  getTransactionHistory,
  createTransaction,
  updateTransaction,
  cancelTransaction,
} = require("../controllers/transaction.controller");

const router = express.Router();
router.use(authenticate);

router.get("/", getTransactions);
router.get("/:id/history", validateTransactionId, getTransactionHistory);
router.get("/:id", validateTransactionId, getTransactionById);
router.post("/", validateTransaction, createTransaction);
router.put(
  "/:id",
  validateTransactionId,
  validateTransaction,
  updateTransaction,
);
// Canonical cancellation endpoint and legacy DELETE alias. Neither hard-deletes.
router.patch(
  "/:id/cancel",
  authorize("owner"),
  validateTransactionId,
  validateCancellation,
  cancelTransaction,
);
router.delete(
  "/:id",
  authorize("owner"),
  validateTransactionId,
  validateCancellation,
  cancelTransaction,
);
module.exports = router;
