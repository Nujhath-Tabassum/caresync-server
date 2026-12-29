const Doctor = require("../models/Doctor");

// @desc    Get all verified doctors with search and filters
// @route   GET /api/doctors
// @access  Public
const getDoctors = async (req, res) => {
    try {
        const {
            specialty,
            location,
            minFee,
            maxFee,
            page = 1,
            limit = 9,
            sort = "newest"
        } = req.query;

        const filter = {
            isVerified: true,
            isAvailable: true
        };

        if (specialty) {
            filter.specialty = {
                $regex: specialty,
                $options: "i"
            };
        }

        if (location) {
            filter.location = {
                $regex: location,
                $options: "i"
            };
        }

        if (minFee || maxFee) {
            filter.consultationFee = {};

            if (minFee) {
                filter.consultationFee.$gte = Number(minFee);
            }

            if (maxFee) {
                filter.consultationFee.$lte = Number(maxFee);
            }
        }

        const sortOptions = {
            newest: { createdAt: -1 },
            feeLow: { consultationFee: 1 },
            feeHigh: { consultationFee: -1 },
            rating: { averageRating: -1 }
        };

        const currentPage = Math.max(1, Number(page) || 1);
        const perPage = Math.min(50, Math.max(1, Number(limit) || 9));

        const doctors = await Doctor.find(filter)
            .sort(sortOptions[sort] || sortOptions.newest)
            .skip((currentPage - 1) * perPage)
            .limit(perPage)
            .populate("user", "email");

        const totalDoctors = await Doctor.countDocuments(filter);

        res.status(200).json({
            success: true,
            totalDoctors,
            currentPage,
            totalPages: Math.ceil(totalDoctors / perPage),
            doctors
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to retrieve doctors.",
            error: error.message
        });
    }
};

// @desc    Get one doctor by ID
// @route   GET /api/doctors/:id
// @access  Public
const getDoctorById = async (req, res) => {
    try {
        const doctor = await Doctor.findOne({
            _id: req.params.id,
            isVerified: true
        }).populate("user", "email");

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: "Doctor not found."
            });
        }

        res.status(200).json({
            success: true,
            doctor
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to retrieve doctor.",
            error: error.message
        });
    }
};

module.exports = {
    getDoctors,
    getDoctorById
};