const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const {
  getUsers, createStaff, updateStaff, setStaffStatus, resetStaffPassword,
} = require("../controllers/user.controller");

const router = express.Router();
router.use(authenticate, authorize("owner"));

router.get("/", getUsers);
router.post("/", createStaff);
router.patch("/:id", updateStaff);
router.patch("/:id/status", setStaffStatus);
router.post("/:id/reset-password", resetStaffPassword);

module.exports = router;
