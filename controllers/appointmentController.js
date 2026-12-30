const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");

// Book an appointment
exports.bookAppointment = async (req, res) => {
    try {
        const {
            doctorId,
            appointmentDate,
            timeSlot,
            consultationType
        } = req.body;

        if (!doctorId || !appointmentDate || !timeSlot || !consultationType) {
            return res.status(400).json({
                success: false,
                message: "Please provide all appointment details."
            });
        }

        if (!["Online", "In-Person"].includes(consultationType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid consultation type."
            });
        }

        const doctor = await Doctor.findOne({
            _id: doctorId,
            isVerified: true,
            isAvailable: true
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: "Doctor not found or unavailable."
            });
        }

        const date = new Date(appointmentDate);

        if (Number.isNaN(date.getTime()) || date <= new Date()) {
            return res.status(400).json({
                success: false,
                message: "Please select a future appointment date."
            });
        }

        const existingAppointment = await Appointment.findOne({
            doctor: doctorId,
            appointmentDate: date,
            timeSlot,
            status: { $in: ["Pending", "Confirmed", "In-Progress"] }
        });

        if (existingAppointment) {
            return res.status(409).json({
                success: false,
                message: "This appointment slot is already booked."
            });
        }

        const appointment = await Appointment.create({
            patient: req.user._id,
            doctor: doctorId,
            appointmentDate: date,
            timeSlot,
            consultationType,
            consultationFee: doctor.consultationFee
        });

        res.status(201).json({
            success: true,
            message: "Appointment booked successfully!",
            appointment
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to book appointment.",
            error: error.message
        });
    }
};

// Get patient's appointments
exports.getMyAppointments = async (req, res) => {
    try {
        const appointments = await Appointment.find({
            patient: req.user._id
        })
            .populate("doctor", "name specialty profileImage location consultationFee")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            totalAppointments: appointments.length,
            appointments
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to retrieve appointments."
        });
    }
};


// Get patients who booked appointments with the logged-in operator
exports.getOperatorPatients = async (req, res) => {
  try {
    const Doctor = require("../models/Doctor");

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
