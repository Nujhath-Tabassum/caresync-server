const Doctor = require("../models/Doctor");
const User = require("../models/User");

// Get all verified doctors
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
            filter.specialty = { $regex: specialty, $options: "i" };
        }

        if (location) {
            filter.location = { $regex: location, $options: "i" };
        }

        if (minFee || maxFee) {
            filter.consultationFee = {};

            if (minFee) filter.consultationFee.$gte = Number(minFee);
            if (maxFee) filter.consultationFee.$lte = Number(maxFee);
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

        return res.status(200).json({
            success: true,
            totalDoctors,
            currentPage,
            totalPages: Math.ceil(totalDoctors / perPage),
            doctors
        });
    } catch (error) {
        console.error("Get doctors error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve doctors."
        });
    }
};

// Get one verified doctor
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

        return res.status(200).json({
            success: true,
            doctor
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve doctor."
        });
    }
};

// Create or update Operator professional profile
const createDoctorProfile = async (req, res) => {
    try {
        const {
            specialty,
            qualifications,
            experience,
            consultationFee,
            location,
            hospital,
            bio,
            languages
        } = req.body;

        if (
            !specialty?.trim() ||
            !Array.isArray(qualifications) ||
            qualifications.length === 0 ||
            qualifications.some(q => typeof q !== "string" || !q.trim()) ||
            experience === undefined ||
            consultationFee === undefined ||
            !location?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required professional details."
            });
        }

        const numericExperience = Number(experience);
        const numericFee = Number(consultationFee);

        if (
            !Number.isFinite(numericExperience) ||
            numericExperience < 0 ||
            !Number.isFinite(numericFee) ||
            numericFee < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Experience and consultation fee must be valid non-negative numbers."
            });
        }

        const existingDoctor = await Doctor.findOne({
            user: req.user._id
        });

        const doctorData = {
            user: req.user._id,
            name: req.user.name,
            profileImage: req.user.profileImage || "",
            specialty: specialty.trim(),
            qualifications: qualifications.map(q => q.trim()),
            experience: numericExperience,
            consultationFee: numericFee,
            location: location.trim(),
            hospital: hospital?.trim() || "",
            bio: bio?.trim() || "",
            languages: Array.isArray(languages) && languages.length
                ? languages
                : ["English"],
            isVerified: false
        };

        const doctor = existingDoctor
            ? await Doctor.findOneAndUpdate(
                { user: req.user._id },
                { $set: doctorData },
                { new: true, runValidators: true }
            )
            : await Doctor.create(doctorData);

        await User.findByIdAndUpdate(req.user._id, {
            applicationStatus: "Pending"
        });

        return res.status(200).json({
            success: true,
            message: "Professional profile submitted. Please wait for Admin approval.",
            doctor
        });

    } catch (error) {
        console.error("Doctor profile creation error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to submit professional profile."
        });
    }
};

module.exports = {
    getDoctors,
    getDoctorById,
    createDoctorProfile
};