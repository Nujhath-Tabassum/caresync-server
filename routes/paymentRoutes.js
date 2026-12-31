const express = require("express");
const router = express.Router();

const {
  createCheckoutSession,
  handleStripeWebhook,
  getPaymentStatus,
} = require("../controllers/paymentController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Stripe webhook
router.post("/webhook", handleStripeWebhook);

// Patient payment routes
router.post(
  "/create-checkout-session",
  protect,
  authorize("User"),
  createCheckoutSession
);

router.get(
  "/status/:sessionId",
  protect,
  authorize("User"),
  getPaymentStatus
);

module.exports = router;