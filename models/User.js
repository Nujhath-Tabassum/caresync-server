const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        password: {
            type: String,
            required: function () {
                return !this.googleId;
            },
            minlength: 6
        },
        googleId: {
            type: String,
            default: null
        },
        profileImage: {
            type: String,
            default: ""
        },
        role: {
            type: String,
            enum: ["User", "Operator", "Admin"],
            default: "User"
        },
        isVerified: {
            type: Boolean,
            default: false
        },
        isActive: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);