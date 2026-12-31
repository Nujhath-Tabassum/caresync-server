const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID
);

// Generate JWT
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// Cookie configuration
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

// REGISTER USER OR OPERATOR
exports.register = async (req, res) => {
  try {
    const { name, email, password, role, profileImage } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all required fields."
      });
    }

    if (!["User", "Operator"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration role."
      });
    }

    if (
      typeof password !== "string" ||
      password.length < 6 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Password must contain at least 6 characters, including uppercase and lowercase letters."
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: existingUser.googleId && !existingUser.password
          ? "This account was created using Google. Please continue with Google."
          : "Email is already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const isOperator = role === "Operator";

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      profileImage: profileImage || "",
      role,
      isVerified: false,
      applicationStatus: isOperator ? "Pending" : "NotRequired"
    });

    // Operator applications require admin approval
    if (isOperator) {
      return res.status(201).json({
        success: true,
        message:
          "Your doctor/clinic application has been submitted. Please wait for admin approval.",
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          profileImage: user.profileImage,
          applicationStatus: user.applicationStatus
        }
      });
    }

    const token = generateToken(user._id);

    res.cookie("token", token, cookieOptions);

    return res.status(201).json({
      success: true,
      message: "Registration successful!",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage
      }
    });
  } catch (error) {
    console.error("Registration error:", error);

    return res.status(500).json({
      success: false,
      message: "Registration failed. Please try again."
    });
  }
};

// LOGIN WITH EMAIL AND PASSWORD
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({
      email: normalizedEmail
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    // Google-only accounts cannot use password login
    if (user.googleId && !user.password) {
      return res.status(403).json({
        success: false,
        message:
          "This account was created using Google. Please continue with Google."
      });
    }

    if (!user.password) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is suspended."
      });
    }

    if (
      user.role === "Operator" &&
      user.applicationStatus !== "Approved"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Your doctor/clinic application is awaiting admin approval."
      });
    }

    const token = generateToken(user._id);

    res.cookie("token", token, cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Login successful!",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage
      }
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed. Please try again."
    });
  }
};

// REGISTER OR LOGIN WITH GOOGLE
exports.googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential) {
      return res.status(400).json({
        success: false,
        message: "Google credential is required."
      });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({
        success: false,
        message: "Google authentication is not configured."
      });
    }

    // Verify Google ID token
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();

    if (
      !payload ||
      !payload.email ||
      !payload.email_verified ||
      !payload.sub
    ) {
      return res.status(401).json({
        success: false,
        message: "Google account verification failed."
      });
    }

    const googleId = payload.sub;
    const normalizedEmail = payload.email.toLowerCase().trim();

    // First, find an account already linked to this Google ID
    let user = await User.findOne({ googleId });

    if (!user) {
      // Check whether this email already belongs to an account
      user = await User.findOne({
        email: normalizedEmail
      });

      if (user) {
        // Link Google to the existing account.
        // Preserve its existing role, password and application status.
        if (user.googleId && user.googleId !== googleId) {
          return res.status(409).json({
            success: false,
            message: "This account is linked to another Google account."
          });
        }

        user.googleId = googleId;

        // Only use Google's profile image if the account has none
        if (!user.profileImage && payload.picture) {
          user.profileImage = payload.picture;
        }

        user.isVerified = true;

        await user.save();
      } else {
        // Create a new account for a first-time Google user
        user = await User.create({
          name: payload.name || normalizedEmail.split("@")[0],
          email: normalizedEmail,
          googleId,
          profileImage: payload.picture || "",
          role: "User",
          isVerified: true,
          applicationStatus: "NotRequired"
        });
      }
    }

    // Check account status
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is suspended."
      });
    }

    // Operators must be approved before accessing their account
    if (
      user.role === "Operator" &&
      user.applicationStatus !== "Approved"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Your doctor/clinic application is awaiting admin approval."
      });
    }

    // Create login session
    const token = generateToken(user._id);

    res.cookie("token", token, cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Google authentication successful!",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage
      }
    });

  } catch (error) {
    console.error("Google authentication error:", error);

    return res.status(401).json({
      success: false,
      message: "Google authentication failed."
    });
  }
};

// LOGOUT
exports.logout = (req, res) => {
  res.clearCookie("token", cookieOptions);

  return res.status(200).json({
    success: true,
    message: "Logged out successfully."
  });
};

// GET CURRENT USER
exports.getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      profileImage: req.user.profileImage,
      applicationStatus: req.user.applicationStatus
    }
  });
};
// UPDATE USER PROFILE
exports.updateProfile = async (req, res) => {
  try {
    const { name, profileImage } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Name cannot be empty."
        });
      }

      user.name = name.trim();
    }

    if (profileImage !== undefined) {
      if (
        typeof profileImage !== "string" ||
        profileImage.length > 2000
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid profile image."
        });
      }

      user.profileImage = profileImage.trim();
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
        applicationStatus: user.applicationStatus
      }
    });

  } catch (error) {
    console.error("Profile update error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update profile."
    });
  }
};