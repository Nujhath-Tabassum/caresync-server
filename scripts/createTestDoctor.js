require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const Doctor = require("../models/Doctor");

const createTestDoctor = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        let user = await User.findOne({
            email: "testdoctor@example.com"
        });

        if (!user) {
            const hashedPassword = await bcrypt.hash("Doctor@123", 12);

            user = await User.create({
                name: "Dr. Test Ahmed",
                email: "testdoctor@example.com",
                password: hashedPassword,
                role: "Operator"
            });
        } else if (user.role !== "Operator") {
            throw new Error("Test doctor email already belongs to a non-operator account.");
        }

        let doctor = await Doctor.findOne({ user: user._id });

        if (!doctor) {
            doctor = await Doctor.create({
                user: user._id,
                name: "Dr. Test Ahmed",
                specialty: "Cardiology",
                qualifications: ["MBBS", "MD"],
                experience: 8,
                consultationFee: 1000,
                location: "Sylhet",
                hospital: "CareSync Test Clinic",
                bio: "Test doctor profile for appointment booking.",
                languages: ["English", "Bangla"],
                isVerified: true,
                isAvailable: true
            });
        }

        console.log("Test doctor created successfully!");
        console.log("Doctor ID:", doctor._id);

    } catch (error) {
        console.error(error.message);
    } finally {
        await mongoose.disconnect();
    }
};

createTestDoctor();