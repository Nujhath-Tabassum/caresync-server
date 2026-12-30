const Slot = require("../models/Slot");
const Doctor = require("../models/Doctor");

// Get the logged-in operator's doctor profile
const getDoctorProfile = async (userId) => {
  return await Doctor.findOne({ user: userId });
};

// Create a consultation slot
exports.createSlot = async (req, res) => {
  try {
    const doctor = await getDoctorProfile(req.user._id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const {
      date,
      startTime,
      endTime,
      consultationFee,
      consultationType,
    } = req.body;

    if (
      !date ||
      !startTime ||
      !endTime ||
      consultationFee === undefined ||
      !consultationType
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required slot information.",
      });
    }

    if (!/^\d{2}:\d{2}$/.test(startTime) ||
        !/^\d{2}:\d{2}$/.test(endTime)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time format.",
      });
    }

    if (startTime >= endTime) {
      return res.status(400).json({
        success: false,
        message: "End time must be later than start time.",
      });
    }

    if (
      !Number.isFinite(Number(consultationFee)) ||
      Number(consultationFee) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Consultation fee must be greater than zero.",
      });
    }

    if (!["Online", "In-Person"].includes(consultationType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid consultation type.",
      });
    }

    const slotDate = new Date(`${date}T00:00:00.000Z`);

    if (Number.isNaN(slotDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid consultation date.",
      });
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    if (slotDate < today) {
      return res.status(400).json({
        success: false,
        message: "Please select today or a future date.",
      });
    }

    // Check for overlapping slots
    const overlappingSlot = await Slot.findOne({
      doctor: doctor._id,
      date: slotDate,
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    });

    if (overlappingSlot) {
      return res.status(409).json({
        success: false,
        message: "This time overlaps with an existing slot.",
      });
    }

    const slot = await Slot.create({
      doctor: doctor._id,
      date: slotDate,
      startTime,
      endTime,
      consultationFee: Number(consultationFee),
      consultationType,
    });

    return res.status(201).json({
      success: true,
      message: "Consultation slot created successfully.",
      slot,
    });
  } catch (error) {
    console.error("Create slot error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create consultation slot.",
    });
  }
};

// Get the operator's slots
exports.getMySlots = async (req, res) => {
  try {
    const doctor = await getDoctorProfile(req.user._id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const slots = await Slot.find({
      doctor: doctor._id,
    }).sort({ date: 1, startTime: 1 });

    return res.status(200).json({
      success: true,
      count: slots.length,
      slots,
    });
  } catch (error) {
    console.error("Get slots error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve consultation slots.",
    });
  }
};

// Toggle slot availability
exports.toggleSlotAvailability = async (req, res) => {
  try {
    const doctor = await getDoctorProfile(req.user._id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const slot = await Slot.findOne({
      _id: req.params.id,
      doctor: doctor._id,
    });

    if (!slot) {
      return res.status(404).json({
        success: false,
        message: "Slot not found.",
      });
    }

    slot.isAvailable = !slot.isAvailable;
    await slot.save();

    return res.status(200).json({
      success: true,
      message: "Slot availability updated.",
      slot,
    });
  } catch (error) {
    console.error("Toggle slot error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update slot availability.",
    });
  }
};

// Delete a slot
exports.deleteSlot = async (req, res) => {
  try {
    const doctor = await getDoctorProfile(req.user._id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const slot = await Slot.findOne({
      _id: req.params.id,
      doctor: doctor._id,
    });

    if (!slot) {
      return res.status(404).json({
        success: false,
        message: "Slot not found.",
      });
    }

    if (!slot.isAvailable) {
      return res.status(409).json({
        success: false,
        message: "Unavailable slots cannot be deleted.",
      });
    }

    await slot.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Consultation slot deleted successfully.",
    });
  } catch (error) {
    console.error("Delete slot error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete slot.",
    });
  }
};