const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");

// Get operator analytics
exports.getOperatorAnalytics = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

   if (!doctor) {
  return res.status(200).json({
    success: true,
    hasProfessionalProfile: false,
    analytics: {
      totalRevenue: 0,
      monthlyAppointments: [],
      doctorRatings: [],
    },
  });
}

    // Total revenue from paid appointments
    const revenueResult = await Appointment.aggregate([
      {
        $match: {
          doctor: doctor._id,
          paymentStatus: "Paid",
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: {
            $sum: "$consultationFee",
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalRevenue: 1,
        },
      },
    ]);

    // Monthly appointment volume for the current year
    const currentYear = new Date().getFullYear();

    const monthlyAppointments = await Appointment.aggregate([
      {
        $match: {
          doctor: doctor._id,
          appointmentDate: {
            $gte: new Date(currentYear, 0, 1),
            $lt: new Date(currentYear + 1, 0, 1),
          },
        },
      },
      {
        $group: {
          _id: {
            month: { $month: "$appointmentDate" },
          },
          totalAppointments: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          month: "$_id.month",
          totalAppointments: 1,
        },
      },
      {
        $sort: { month: 1 },
      },
    ]);

    // Doctor's stored average rating
    const doctorRatings = await Doctor.aggregate([
      {
        $match: {
          _id: doctor._id,
        },
      },
      {
        $group: {
          _id: "$_id",
          doctorName: { $first: "$name" },
          averageRating: { $avg: "$averageRating" },
          totalReviews: { $first: "$totalReviews" },
        },
      },
      {
        $project: {
          _id: 0,
          doctorName: 1,
          averageRating: 1,
          totalReviews: 1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      analytics: {
        totalRevenue: revenueResult[0]?.totalRevenue || 0,
        monthlyAppointments,
        doctorRatings,
      },
    });
  } catch (error) {
    console.error("Operator analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve operator analytics.",
    });
  }
};