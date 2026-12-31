const express = require("express");

const {
    getDoctors,
    getDoctorById,
    createDoctorProfile
} = require("../controllers/doctorController");

const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes
router.get("/", getDoctors);
router.get("/:id", getDoctorById);

// Operator route
router.post(
    "/profile",
    protect,
    authorize("Operator"),
    createDoctorProfile
);

module.exports = router;