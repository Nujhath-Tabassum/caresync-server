const express = require("express");

const {
    getDoctors,
    getDoctorById,
    getMyDoctorProfile,
    createDoctorProfile,
    toggleSavedDoctor,
    getSavedDoctors,
    checkSavedDoctor
} = require("../controllers/doctorController");

const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes
router.get("/", getDoctors);

// Patient wishlist routes
router.get(
    "/saved",
    protect,
    authorize("User"),
    getSavedDoctors
);

router.get(
    "/saved/:id",
    protect,
    authorize("User"),
    checkSavedDoctor
);

router.post(
    "/saved/:id",
    protect,
    authorize("User"),
    toggleSavedDoctor
);

// Operator professional profile routes
router.get(
    "/my-profile",
    protect,
    authorize("Operator"),
    getMyDoctorProfile
);

router.post(
    "/profile",
    protect,
    authorize("Operator"),
    createDoctorProfile
);

// Public doctor profile route (keep last)
router.get("/:id", getDoctorById);

module.exports = router;