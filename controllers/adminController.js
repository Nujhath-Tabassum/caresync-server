const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");
const Contact = require("../models/Contact");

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

// Get Admin Dashboard Statistics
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

// Get all Doctors
exports.getAllDoctors = async (req, res) => {
    try {
        const {
            search = "",
            verification = "all",
            page = 1,
            limit = 10
        } = req.query;

        const pageNumber = Math.max(1, Number(page) || 1);
        const pageSize = Math.min(50, Math.max(1, Number(limit) || 10));

        const query = {};

        if (verification === "verified") {
            query.isVerified = true;
        } else if (verification === "unverified") {
            query.isVerified = false;
        }

        const searchRegex = search
            ? new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
            : null;

        if (searchRegex) {
            query.$or = [
                { name: searchRegex },
                { specialty: searchRegex },
                { location: searchRegex },
                { hospital: searchRegex }
            ];
        }

        const [doctors, total] = await Promise.all([
            Doctor.find(query)
                .populate({
                    path: "user",
                    select: "name email isActive applicationStatus"
                })
                .sort({ createdAt: -1 })
                .skip((pageNumber - 1) * pageSize)
                .limit(pageSize)
                .lean(),

            Doctor.countDocuments(query)
        ]);

        return res.status(200).json({
            success: true,
            doctors,
            pagination: {
                total,
                page: pageNumber,
                limit: pageSize,
                totalPages: Math.ceil(total / pageSize)
            }
        });

    } catch (error) {
        console.error("Get all doctors error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve doctors."
        });
    }
};

// Suspend or Reactivate Doctor Account
exports.updateDoctorAccountStatus = async (req, res) => {
    try {
        const { isActive } = req.body;

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isActive must be true or false."
            });
        }

        const doctor = await Doctor.findById(req.params.id);

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: "Doctor profile not found."
            });
        }

        const user = await User.findById(doctor.user);

        if (!user || user.role !== "Operator") {
            return res.status(404).json({
                success: false,
                message: "Associated operator account not found."
            });
        }

        user.isActive = isActive;
        await user.save();

        return res.status(200).json({
            success: true,
            message: isActive
                ? "Doctor account reactivated successfully."
                : "Doctor account suspended successfully."
        });

    } catch (error) {
        console.error("Doctor account status error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update doctor account."
        });
    }
};

// Get all Patients
exports.getAllPatients = async (req, res) => {
    try {
        const {
            search = "",
            page = 1,
            limit = 10
        } = req.query;

        const pageNumber = Math.max(1, Number(page) || 1);
        const pageSize = Math.min(50, Math.max(1, Number(limit) || 10));

        const query = { role: "User" };

        if (search) {
            const safeSearch = String(search).replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );

            const regex = new RegExp(safeSearch, "i");

            query.$or = [
                { name: regex },
                { email: regex }
            ];
        }

        const [patients, total] = await Promise.all([
            User.find(query)
                .select("-password -googleId")
                .sort({ createdAt: -1 })
                .skip((pageNumber - 1) * pageSize)
                .limit(pageSize)
                .lean(),

            User.countDocuments(query)
        ]);

        return res.status(200).json({
            success: true,
            patients,
            pagination: {
                total,
                page: pageNumber,
                limit: pageSize,
                totalPages: Math.ceil(total / pageSize)
            }
        });

    } catch (error) {
        console.error("Get patients error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve patients."
        });
    }
};

// Get all Appointments
exports.getAllAppointments = async (req, res) => {
    try {
        const {
            status,
            paymentStatus,
            page = 1,
            limit = 10
        } = req.query;

        const pageNumber = Math.max(1, Number(page) || 1);
        const pageSize = Math.min(50, Math.max(1, Number(limit) || 10));

        const query = {};

        const validStatuses = [
            "Pending",
            "Confirmed",
            "In-Progress",
            "Completed",
            "Cancelled"
        ];

        const validPaymentStatuses = [
            "Unpaid",
            "Paid",
            "Refunded"
        ];

        if (status) {
            if (!validStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid appointment status."
                });
            }

            query.status = status;
        }

        if (paymentStatus) {
            if (!validPaymentStatuses.includes(paymentStatus)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment status."
                });
            }

            query.paymentStatus = paymentStatus;
        }

        const [appointments, total] = await Promise.all([
            Appointment.find(query)
                .populate("patient", "name email profileImage")
                .populate("doctor", "name specialty profileImage")
                .sort({ createdAt: -1 })
                .skip((pageNumber - 1) * pageSize)
                .limit(pageSize)
                .lean(),

            Appointment.countDocuments(query)
        ]);

        return res.status(200).json({
            success: true,
            appointments,
            pagination: {
                total,
                page: pageNumber,
                limit: pageSize,
                totalPages: Math.ceil(total / pageSize)
            }
        });

    } catch (error) {
        console.error("Get appointments error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve appointments."
        });
    }
};

// Get Payment Records
exports.getAllTransactions = async (req, res) => {
    try {
        const {
            paymentStatus = "all",
            page = 1,
            limit = 10
        } = req.query;

        const pageNumber = Math.max(1, Number(page) || 1);
        const pageSize = Math.min(50, Math.max(1, Number(limit) || 10));

        const query = {};

        if (paymentStatus !== "all") {
            if (!["Paid", "Refunded"].includes(paymentStatus)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment status."
                });
            }

            query.paymentStatus = paymentStatus;
        } else {
            query.paymentStatus = { $in: ["Paid", "Refunded"] };
        }

        const [transactions, total, revenueResult] = await Promise.all([
            Appointment.find(query)
                .populate("patient", "name email")
                .populate("doctor", "name specialty")
                .sort({ updatedAt: -1 })
                .skip((pageNumber - 1) * pageSize)
                .limit(pageSize)
                .lean(),

            Appointment.countDocuments(query),

            Appointment.aggregate([
                { $match: { paymentStatus: "Paid" } },
                {
                    $group: {
                        _id: null,
                        totalRevenue: { $sum: "$consultationFee" }
                    }
                }
            ])
        ]);

        return res.status(200).json({
            success: true,
            transactions,
            totalRevenue: revenueResult[0]?.totalRevenue || 0,
            pagination: {
                total,
                page: pageNumber,
                limit: pageSize,
                totalPages: Math.ceil(total / pageSize)
            }
        });

    } catch (error) {
        console.error("Get transactions error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve payment records."
        });
    }
};

// Admin Analytics
exports.getAdminAnalytics = async (req, res) => {
    try {
        const [monthlyAppointments, doctorRatings, revenue] = await Promise.all([
            Appointment.aggregate([
                {
                    $match: {
                        status: { $ne: "Cancelled" }
                    }
                },
                {
                    $group: {
                        _id: {
                            year: { $year: "$appointmentDate" },
                            month: { $month: "$appointmentDate" }
                        },
                        totalAppointments: { $sum: 1 }
                    }
                },
                {
                    $project: {
                        _id: 0,
                        year: "$_id.year",
                        month: "$_id.month",
                        totalAppointments: 1
                    }
                },
                { $sort: { year: 1, month: 1 } }
            ]),

            Doctor.aggregate([
                {
                    $group: {
                        _id: "$_id",
                        doctorName: { $first: "$name" },
                        averageRating: { $avg: "$averageRating" },
                        totalReviews: { $sum: "$totalReviews" }
                    }
                },
                {
                    $project: {
                        _id: 1,
                        doctorName: 1,
                        averageRating: 1,
                        totalReviews: 1
                    }
                },
                { $sort: { averageRating: -1 } }
            ]),

            Appointment.aggregate([
                { $match: { paymentStatus: "Paid" } },
                {
                    $group: {
                        _id: null,
                        totalRevenue: { $sum: "$consultationFee" }
                    }
                }
            ])
        ]);

        return res.status(200).json({
            success: true,
            analytics: {
                monthlyAppointments,
                doctorRatings,
                totalRevenue: revenue[0]?.totalRevenue || 0
            }
        });

    } catch (error) {
        console.error("Admin analytics error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load admin analytics."
        });
    }
};

// Get all Contact Messages
exports.getAllContactMessages = async (req, res) => {
    try {
        const {
            status = "all",
            search = "",
            page = 1,
            limit = 10
        } = req.query;

        const pageNumber = Math.max(1, Number(page) || 1);
        const pageSize = Math.min(50, Math.max(1, Number(limit) || 10));

        const query = {};

        if (status !== "all") {
            if (!["New", "Reviewed", "Resolved"].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid message status."
                });
            }

            query.status = status;
        }

        if (search) {
            const safeSearch = String(search).replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );

            const regex = new RegExp(safeSearch, "i");

            query.$or = [
                { name: regex },
                { email: regex },
                { subject: regex },
                { message: regex }
            ];
        }

        const [messages, total] = await Promise.all([
            Contact.find(query)
                .sort({ createdAt: -1 })
                .skip((pageNumber - 1) * pageSize)
                .limit(pageSize)
                .lean(),

            Contact.countDocuments(query)
        ]);

        return res.status(200).json({
            success: true,
            messages,
            pagination: {
                total,
                page: pageNumber,
                limit: pageSize,
                totalPages: Math.ceil(total / pageSize)
            }
        });

    } catch (error) {
        console.error("Get contact messages error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve contact messages."
        });
    }
};


// Update Contact Message Status
exports.updateContactMessageStatus = async (req, res) => {
    try {
        const { status } = req.body;

        if (!["New", "Reviewed", "Resolved"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid message status."
            });
        }

        const message = await Contact.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true, runValidators: true }
        );

        if (!message) {
            return res.status(404).json({
                success: false,
                message: "Contact message not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Contact message status updated successfully.",
            contact: message
        });

    } catch (error) {
        console.error("Update contact message error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update contact message."
        });
    }
};