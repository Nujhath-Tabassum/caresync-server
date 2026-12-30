const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");

// Get pending Operator applications
exports.getPendingOperators = async (req, res) => {
    try {
        const operators = await User.find({
            role: "Operator",
            applicationStatus: "Pending"
        })
            .select("-password -googleId")
            .sort({ createdAt: -1 })
            .lean();

        const doctorProfiles = await Doctor.find({
            user: { $in: operators.map(operator => operator._id) }
        }).lean();

        const profileMap = new Map(
            doctorProfiles.map(doctor => [
                doctor.user.toString(),
                doctor
            ])
        );

        const applications = operators.map(operator => ({
            ...operator,
            doctorProfile: profileMap.get(operator._id.toString()) || null
        }));

        return res.status(200).json({
            success: true,
            operators: applications
        });

    } catch (error) {
        console.error("Get pending operators error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve applications."
        });
    }
};

// Approve or reject Operator application
exports.updateOperatorApplication = async (req, res) => {
    try {
        const { status } = req.body;

        if (!["Approved", "Rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application status."
            });
        }

        const user = await User.findOne({
            _id: req.params.id,
            role: "Operator"
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Operator not found."
            });
        }

        if (user.applicationStatus !== "Pending") {
            return res.status(409).json({
                success: false,
                message: "This application is no longer pending."
            });
        }

        const doctor = await Doctor.findOne({
            user: user._id
        });

        if (status === "Approved" && !doctor) {
            return res.status(400).json({
                success: false,
                message: "Doctor profile has not been submitted."
            });
        }

        if (doctor) {
            doctor.isVerified = status === "Approved";
            await doctor.save();
        }

        user.applicationStatus = status;
        await user.save();

        return res.status(200).json({
            success: true,
            message: `Operator application ${status.toLowerCase()} successfully.`
        });

    } catch (error) {
        console.error("Operator application update error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update application."
        });
    }
};

exports.getAdminDashboardStats = async (req, res) => {
    try {
        const [
            totalUsers,
            totalDoctors,
            totalAppointments,
            pendingApplications,
            verifiedDoctors,
            totalTransactions
        ] = await Promise.all([
            User.countDocuments({ role: "User" }),

            Doctor.countDocuments(),

            Appointment.countDocuments(),

            User.countDocuments({
                role: "Operator",
                applicationStatus: "Pending"
            }),

            Doctor.countDocuments({
                isVerified: true
            }),

            Appointment.countDocuments({
                paymentStatus: "Paid"
            })
        ]);

        return res.status(200).json({
            success: true,
            stats: {
                totalUsers,
                totalDoctors,
                totalAppointments,
                pendingApplications,
                verifiedDoctors,
                totalTransactions
            }
        });

    } catch (error) {
        console.error("Admin dashboard stats error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load admin dashboard statistics."
        });
    }
};