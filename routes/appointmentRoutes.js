
const express = require("express");
const router = express.Router();

const {
  bookAppointment,
  getMyAppointments,
  getOperatorPatients,
} = require("../controllers/appointmentController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Patient: Book an appointment
router.post(
  "/",
  protect,
  authorize("User"),
  bookAppointment
);

// Patient: Get their appointments
router.get(
  "/my",
  protect,
  authorize("User"),
  getMyAppointments
);

// Operator: Get patients who booked their consultations
router.get(
  "/operator/patients",
  protect,
  authorize("Operator"),
  getOperatorPatients
);

module.exports = router;
