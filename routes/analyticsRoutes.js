const express = require("express");
const router = express.Router();

const { getOperatorAnalytics } = require("../controllers/analyticsController");
const { protect, authorize } = require("../middleware/authMiddleware");

router.get(
  "/operator",
  protect,
  authorize("Operator"),
  getOperatorAnalytics
);

module.exports = router;