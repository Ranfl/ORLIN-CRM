const express = require("express");
const {
  login,
  me,
  logout,
  changePassword,
} = require("../controllers/auth.controller");
const { authenticateForAccount } = require("../middleware/auth.middleware");
const { loginLimiter } = require("../middleware/security.middleware");

const router = express.Router();

router.post("/login", login);
router.get("/me", authenticateForAccount, me);
router.post("/logout", authenticateForAccount, logout);
router.post(
  "/change-password",
  authenticateForAccount,
  loginLimiter,
  changePassword,
);

module.exports = router;
