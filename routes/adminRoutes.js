const express = require("express");

const router = express.Router();

const {
    getPendingOperators,
    updateOperatorApplication,
    getAdminDashboardStats,
    getAllDoctors,
    updateDoctorAccountStatus,
    getAllPatients,
    getAllAppointments,
    getAllTransactions,
    getAdminAnalytics,
    getAllContactMessages,
updateContactMessageStatus
} = require("../controllers/adminController");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

// All routes below require Admin authentication
router.use(protect, authorize("Admin"));

// Dashboard
router.get("/dashboard-stats", getAdminDashboardStats);

// Operator Applications
router.get("/operators/pending", getPendingOperators);
router.patch("/operators/:id/status", updateOperatorApplication);

// Doctor Management
router.get("/doctors", getAllDoctors);
router.patch("/doctors/:id/account-status", updateDoctorAccountStatus);

// Patient Management
router.get("/patients", getAllPatients);

// Appointment Management
router.get("/appointments", getAllAppointments);

// Payment Records
router.get("/transactions", getAllTransactions);

// Analytics
router.get("/analytics", getAdminAnalytics);

// Contact Messages
router.get("/messages", getAllContactMessages);
router.patch("/messages/:id/status", updateContactMessageStatus);

module.exports = router;