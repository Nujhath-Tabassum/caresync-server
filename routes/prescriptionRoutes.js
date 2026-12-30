const express = require("express");
const router = express.Router();

const {
  createPrescription,
  getMyPrescriptions,
} = require("../controllers/prescriptionController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.use(protect);
router.use(authorize("Operator"));

// Create a prescription
router.post("/", createPrescription);

// Get prescriptions issued by the operator
router.get("/my", getMyPrescriptions);

module.exports = router;