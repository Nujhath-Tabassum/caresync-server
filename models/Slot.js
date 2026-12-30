const mongoose = require("mongoose");

const slotSchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },

    date: {
      type: Date,
      required: true,
    },

    startTime: {
      type: String,
      required: true,
    },

    endTime: {
      type: String,
      required: true,
    },

    consultationFee: {
      type: Number,
      required: true,
      min: 1,
    },

    consultationType: {
      type: String,
      enum: ["Online", "In-Person"],
      required: true,
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

slotSchema.index(
  {
    doctor: 1,
    date: 1,
    startTime: 1,
    endTime: 1,
  },
  { unique: true }
);

module.exports = mongoose.model("Slot", slotSchema);