const mongoose = require("mongoose");

const doctorSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        profileImage: {
            type: String,
            default: ""
        },

        specialty: {
            type: String,
            required: true,
            trim: true
        },

        qualifications: {
            type: [String],
            required: true
        },

        experience: {
            type: Number,
            required: true,
            min: 0
        },

        consultationFee: {
            type: Number,
            required: true,
            min: 0
        },

        location: {
            type: String,
            required: true,
            trim: true
        },

        hospital: {
            type: String,
            default: ""
        },

        bio: {
            type: String,
            default: ""
        },

        languages: {
            type: [String],
            default: ["English"]
        },

        isVerified: {
            type: Boolean,
            default: false
        },

        isAvailable: {
            type: Boolean,
            default: true
        },

        averageRating: {
            type: Number,
            default: 0,
            min: 0,
            max: 5
        },

        totalReviews: {
            type: Number,
            default: 0
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Doctor", doctorSchema);