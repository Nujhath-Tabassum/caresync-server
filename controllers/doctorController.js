const mongoose = require("mongoose");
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
        console.error("Get doctor by ID error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve doctor."
        });
    }
};

// Get logged-in Operator's professional profile
const getMyDoctorProfile = async (req, res) => {
    try {
        const doctor = await Doctor.findOne({
            user: req.user._id
        });

        const user = await User.findById(req.user._id)
            .select("applicationStatus");

        return res.status(200).json({
            success: true,
            doctorProfile: doctor || null,
            hasProfile: Boolean(doctor),
            applicationStatus: user?.applicationStatus || "Pending"
        });
    } catch (error) {
        console.error("Get my doctor profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve professional profile."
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
            qualifications.some(
                q => typeof q !== "string" || !q.trim()
            ) ||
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

        const currentUser = await User.findById(req.user._id);

        if (!currentUser) {
            return res.status(404).json({
                success: false,
                message: "Operator account not found."
            });
        }

        const existingDoctor = await Doctor.findOne({
            user: req.user._id
        });

        // Prevent resubmission while awaiting approval
        if (
            existingDoctor &&
            currentUser.applicationStatus === "Pending"
        ) {
            return res.status(409).json({
                success: false,
                message: "Your professional profile is already awaiting Admin approval."
            });
        }

        // Prevent changes after approval
        if (currentUser.applicationStatus === "Approved") {
            return res.status(403).json({
                success: false,
                message: "Your professional profile has already been approved."
            });
        }

        const doctorData = {
            user: req.user._id,
            name: currentUser.name,
            profileImage: currentUser.profileImage || "",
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

        currentUser.applicationStatus = "Pending";
        await currentUser.save();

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

// Save or remove a doctor from wishlist
const toggleSavedDoctor = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid doctor ID."
            });
        }

        const doctor = await Doctor.findOne({
            _id: id,
            isVerified: true
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: "Doctor not found."
            });
        }

        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const alreadySaved = user.savedDoctors.some(
            doctorId => doctorId.toString() === id
        );

        if (alreadySaved) {
            user.savedDoctors = user.savedDoctors.filter(
                doctorId => doctorId.toString() !== id
            );

            await user.save();

            return res.status(200).json({
                success: true,
                saved: false,
                message: "Doctor removed from saved specialists."
            });
        }

        user.savedDoctors.push(id);
        await user.save();

        return res.status(200).json({
            success: true,
            saved: true,
            message: "Doctor added to saved specialists."
        });

    } catch (error) {
        console.error("Toggle saved doctor error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update saved specialists."
        });
    }
};

// Get patient's saved doctors
const getSavedDoctors = async (req, res) => {
    try {
        const user = await User.findById(req.user._id)
            .populate({
                path: "savedDoctors",
                match: {
                    isVerified: true
                },
                populate: {
                    path: "user",
                    select: "email"
                }
            });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        return res.status(200).json({
            success: true,
            doctors: user.savedDoctors || []
        });

    } catch (error) {
        console.error("Get saved doctors error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve saved specialists."
        });
    }
};

// Check whether a doctor is saved
const checkSavedDoctor = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const saved = user.savedDoctors.some(
            doctorId => doctorId.toString() === req.params.id
        );

        return res.status(200).json({
            success: true,
            saved
        });

    } catch (error) {
        console.error("Check saved doctor error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to check saved specialist."
        });
    }
};

module.exports = {
    getDoctors,
    getDoctorById,
    getMyDoctorProfile,
    createDoctorProfile,
    toggleSavedDoctor,
    getSavedDoctors,
    checkSavedDoctor
};