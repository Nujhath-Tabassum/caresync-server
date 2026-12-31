const express = require("express");
const router = express.Router();

const { getAIResponse } = require("../controllers/aiController");
const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/chat", (req, res, next) => {
  console.log("AI ROUTE HIT");
  next();
}, protect, authorize("User"), getAIResponse);

module.exports = router;