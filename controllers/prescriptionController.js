const Prescription = require("../models/Prescription");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");

// Create a prescription
exports.createPrescription = async (req, res) => {
  try {
    const {
      appointmentId,
      diagnosis,
      medicines,
      instructions,
      followUpDate,
    } = req.body;

    if (!appointmentId || !diagnosis || !medicines?.length) {
      return res.status(400).json({
        success: false,
        message: "Appointment, diagnosis, and medicines are required.",
      });
    }

    const doctor = await Doctor.findOne({ user: req.user._id });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const appointment = await Appointment.findOne({
      _id: appointmentId,
      doctor: doctor._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (appointment.status !== "Completed") {
      return res.status(400).json({
        success: false,
        message: "Prescriptions can only be created for completed appointments.",
      });
    }

    const existingPrescription = await Prescription.findOne({
      appointment: appointmentId,
    });

    if (existingPrescription) {
      return res.status(409).json({
        success: false,
        message: "A prescription already exists for this appointment.",
      });
    }

    const prescription = await Prescription.create({
      appointment: appointment._id,
      patient: appointment.patient,
      doctor: doctor._id,
      diagnosis,
      medicines,
      instructions,
      followUpDate: followUpDate || null,
    });

    const populatedPrescription = await Prescription.findById(
      prescription._id
    )
      .populate("patient", "name email profileImage")
      .populate("doctor", "name specialty");

    return res.status(201).json({
      success: true,
      message: "Prescription created successfully.",
      prescription: populatedPrescription,
    });
  } catch (error) {
    console.error("Create prescription error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create prescription.",
    });
  }
};

// Get prescriptions issued by the logged-in operator
exports.getMyPrescriptions = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const prescriptions = await Prescription.find({
      doctor: doctor._id,
    })
      .populate("patient", "name email profileImage")
      .populate("appointment", "appointmentDate timeSlot consultationType")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: prescriptions.length,
      prescriptions,
    });
  } catch (error) {
    console.error("Get prescriptions error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch prescriptions.",
    });
  }
};