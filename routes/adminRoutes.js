const express = require("express");

const router = express.Router();

const {
    getPendingOperators,
    updateOperatorApplication,
    getAdminDashboardStats
} = require("../controllers/adminController");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

// Admin dashboard statistics
router.get(
    "/dashboard-stats",
    protect,
    authorize("Admin"),
    getAdminDashboardStats
);

// Get all pending Operator applications
router.get(
    "/operators/pending",
    protect,
    authorize("Admin"),
    getPendingOperators
);

// Approve or reject an Operator application
router.patch(
    "/operators/:id/status",
    protect,
    authorize("Admin"),
    updateOperatorApplication
);

module.exports = router;