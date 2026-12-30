const express = require("express");
const router = express.Router();

const {
  bookAppointment,
  getMyAppointments,
  cancelMyAppointment,
  getOperatorPatients,
  updateAppointmentStatus,
  updateAttendance,
  getOperatorDashboardStats,
} = require("../controllers/appointmentController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Patient routes
router.post(
  "/",
  protect,
  authorize("User"),
  bookAppointment
);

router.get(
  "/my",
  protect,
  authorize("User"),
  getMyAppointments
);

// Patient appointment cancellation
router.patch(
  "/:id/cancel",
  protect,
  authorize("User"),
  cancelMyAppointment
);

// Operator dashboard statistics
router.get(
  "/operator/dashboard-stats",
  protect,
  authorize("Operator"),
  getOperatorDashboardStats
);

// Operator patient routes
router.get(
  "/operator/patients",
  protect,
  authorize("Operator"),
  getOperatorPatients
);

// Operator appointment management
router.patch(
  "/operator/:id/status",
  protect,
  authorize("Operator"),
  updateAppointmentStatus
);

router.patch(
  "/operator/:id/attendance",
  protect,
  authorize("Operator"),
  updateAttendance
);

module.exports = router;