const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
    {
        patient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        doctor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Doctor",
            required: true
        },

        appointmentDate: {
            type: Date,
            required: true
        },

        timeSlot: {
            type: String,
            required: true
        },

        consultationType: {
            type: String,
            enum: ["Online", "In-Person"],
            required: true
        },

        consultationFee: {
            type: Number,
            required: true,
            min: 0
        },

        status: {
            type: String,
            enum: [
                "Pending",
                "Confirmed",
                "In-Progress",
                "Completed",
                "Cancelled"
            ],
            default: "Pending"
        },

        paymentStatus: {
            type: String,
            enum: ["Unpaid", "Paid", "Refunded"],
            default: "Unpaid"
        }
    },
    { timestamps: true }
);

// Prevent duplicate active bookings
appointmentSchema.index(
    {
        doctor: 1,
        appointmentDate: 1,
        timeSlot: 1
    },
    {
        unique: true,
        partialFilterExpression: {
            status: {
                $in: ["Pending", "Confirmed", "In-Progress"]
            }
        }
    }
);

module.exports = mongoose.model("Appointment", appointmentSchema);