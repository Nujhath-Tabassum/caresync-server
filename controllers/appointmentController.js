
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");

// Book an appointment
exports.bookAppointment = async (req, res) => {
  try {
    const {
      doctorId,
      appointmentDate,
      timeSlot,
      consultationType,
    } = req.body;

    if (!doctorId || !appointmentDate || !timeSlot || !consultationType) {
      return res.status(400).json({
        success: false,
        message: "Please provide all appointment details.",
      });
    }

    if (!["Online", "In-Person"].includes(consultationType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid consultation type.",
      });
    }

    const doctor = await Doctor.findOne({
      _id: doctorId,
      isVerified: true,
      isAvailable: true,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found or unavailable.",
      });
    }

    const date = new Date(appointmentDate);

    if (Number.isNaN(date.getTime()) || date <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Please select a future appointment date.",
      });
    }

    const existingAppointment = await Appointment.findOne({
      doctor: doctorId,
      appointmentDate: date,
      timeSlot,
      status: { $in: ["Pending", "Confirmed", "In-Progress"] },
    });

    if (existingAppointment) {
      return res.status(409).json({
        success: false,
        message: "This appointment slot is already booked.",
      });
    }

    const appointment = await Appointment.create({
      patient: req.user._id,
      doctor: doctorId,
      appointmentDate: date,
      timeSlot,
      consultationType,
      consultationFee: doctor.consultationFee,
    });

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully!",
      appointment,
    });
    } catch (error) {
    console.error("Book appointment error:", error);

    // MongoDB duplicate booking conflict
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This appointment slot is already booked. Please select another slot.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to book appointment.",
    });
  }
};

// Get patient's appointments
exports.getMyAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.find({
      patient: req.user._id,
    })
      .populate(
        "doctor",
        "name specialty profileImage location consultationFee"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      totalAppointments: appointments.length,
      appointments,
    });
  } catch (error) {
    console.error("Get patient appointments error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve appointments.",
    });
  }
};

// Cancel a patient's pending appointment
exports.cancelMyAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findOne({
      _id: req.params.id,
      patient: req.user._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (appointment.status !== "Pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending appointments can be cancelled.",
      });
    }

    appointment.status = "Cancelled";
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully.",
      appointment,
    });
  } catch (error) {
    console.error("Cancel appointment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel appointment.",
    });
  }
};

// Get appointments belonging to the logged-in operator
exports.getOperatorPatients = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const appointments = await Appointment.find({
      doctor: doctor._id,
    })
      .populate("patient", "name email profileImage")
      .sort({ appointmentDate: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    console.error("Get operator patients error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve patients.",
    });
  }
};

// Update appointment status
exports.updateAppointmentStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = [
      "Confirmed",
      "In-Progress",
      "Completed",
      "Cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status.",
      });
    }

    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const appointment = await Appointment.findOne({
      _id: req.params.id,
      doctor: doctor._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    const allowedTransitions = {
      Pending: ["Confirmed", "Cancelled"],
      Confirmed: ["In-Progress", "Cancelled"],
      "In-Progress": ["Completed"],
      Completed: [],
      Cancelled: [],
    };

    if (!allowedTransitions[appointment.status].includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot change appointment from ${appointment.status} to ${status}.`,
      });
    }

    if (
      status === "Completed" &&
      appointment.attendanceStatus !== "Attended"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Record patient attendance before completing the consultation.",
      });
    }

    appointment.status = status;
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: "Appointment status updated successfully.",
      appointment,
    });
  } catch (error) {
    console.error("Update appointment status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update appointment status.",
    });
  }
};

// Update patient attendance
exports.updateAttendance = async (req, res) => {
  try {
    const { attendanceStatus } = req.body;

    const allowedAttendance = ["Attended", "No Show"];

    if (!allowedAttendance.includes(attendanceStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attendance status.",
      });
    }

    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const appointment = await Appointment.findOne({
      _id: req.params.id,
      doctor: doctor._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (!["Confirmed", "In-Progress", "Completed"].includes(appointment.status)) {
      return res.status(400).json({
        success: false,
        message:
          "Attendance can only be recorded for confirmed appointments.",
      });
    }

    if (
      appointment.status === "Completed" &&
      attendanceStatus !== "Attended"
    ) {
      return res.status(400).json({
        success: false,
        message: "A completed consultation must be marked as attended.",
      });
    }

    appointment.attendanceStatus = attendanceStatus;
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: "Attendance updated successfully.",
      appointment,
    });
  } catch (error) {
    console.error("Update attendance error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update attendance.",
    });
  }
};

// Get operator dashboard statistics
// Get operator dashboard statistics
exports.getOperatorDashboardStats = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    // Operator has not submitted a professional profile yet
    if (!doctor) {
      return res.status(200).json({
        success: true,
        hasProfessionalProfile: false,
        stats: {
          totalAppointments: 0,
          todaysAppointments: 0,
          pendingQueue: 0,
          completedAppointments: 0,
          totalEarnings: 0,
        },
      });
    }

    const now = new Date();

    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const startOfTomorrow = new Date(startOfToday);
    startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

    const result = await Appointment.aggregate([
      {
        $match: {
          doctor: doctor._id,
        },
      },
      {
        $group: {
          _id: null,
          totalAppointments: {
            $sum: 1,
          },
          todaysAppointments: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ["$appointmentDate", startOfToday] },
                    { $lt: ["$appointmentDate", startOfTomorrow] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          pendingQueue: {
            $sum: {
              $cond: [
                {
                  $in: [
                    "$status",
                    ["Pending", "Confirmed", "In-Progress"],
                  ],
                },
                1,
                0,
              ],
            },
          },
          completedAppointments: {
            $sum: {
              $cond: [{ $eq: ["$status", "Completed"] }, 1, 0],
            },
          },
          totalEarnings: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Completed"] },
                "$consultationFee",
                0,
              ],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalAppointments: 1,
          todaysAppointments: 1,
          pendingQueue: 1,
          completedAppointments: 1,
          totalEarnings: 1,
        },
      },
    ]);

    const stats = result[0] || {
      totalAppointments: 0,
      todaysAppointments: 0,
      pendingQueue: 0,
      completedAppointments: 0,
      totalEarnings: 0,
    };

    return res.status(200).json({
      success: true,
      hasProfessionalProfile: true,
      stats,
    });
  } catch (error) {
    console.error("Operator dashboard stats error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve dashboard statistics.",
    });
  }
};
