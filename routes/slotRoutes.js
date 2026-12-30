const express = require("express");
const router = express.Router();

const {
  createSlot,
  getMySlots,
  toggleSlotAvailability,
  deleteSlot,
} = require("../controllers/slotController");

const { protect, authorize } = require("../middleware/authMiddleware");

// All routes require an authenticated Operator
router.use(protect);
router.use(authorize("Operator"));

// Create a slot
router.post("/", createSlot);

// Get the operator's slots
router.get("/my", getMySlots);

// Update slot availability
router.patch("/:id/toggle", toggleSlotAvailability);

// Delete a slot
router.delete("/:id", deleteSlot);

module.exports = router;