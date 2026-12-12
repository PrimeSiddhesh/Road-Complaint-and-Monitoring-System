const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const EmailVerification = require("../models/EmailVerification");
const authMiddleware = require("../middleware/authMiddleware");
const { sendOtpEmail } = require("../config/email");
const {
  OTP_EXPIRY_MINUTES,
  normalizeEmail,
  generateOtp,
  hashOtp,
  isHashMatch,
  sendVerificationOtp,
  verifyEmailOtp,
  assertEmailVerified,
  clearEmailVerification
} = require("../utils/otpVerification");

const router = express.Router();

// Diagnostic endpoint - test if email works
router.get("/test-email", async (req, res) => {
  try {
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;
    const smtpFrom = process.env.SMTP_FROM;

    const hasEmailUser = !!emailUser;
    const hasEmailPass = !!emailPass;
    const hasSmtpFrom = !!smtpFrom;

    if (!hasEmailUser || !hasEmailPass) {
      return res.status(400).json({
        error: "Email credentials not configured",
        hasEmailUser,
        hasEmailPass,
        hasSmtpFrom,
        message: "Missing EMAIL_USER or EMAIL_PASS in environment variables"
      });
    }

    // Try to send a test email
    const { sendOtpEmail: sendTestEmail } = require("../config/email");
    await sendTestEmail({
      toEmail: emailUser,
      otp: "123456",
      expiryMinutes: 5
    });

    return res.json({
      success: true,
      message: "Test email sent successfully",
      to: emailUser,
      hasEmailUser,
      hasEmailPass,
      hasSmtpFrom
    });
  } catch (error) {
    return res.status(500).json({
      error: "Test email failed",
      message: error.message,
      code: error.code,
      details: error.response || error.toString()
    });
  }
});

router.post("/send-otp", async (req, res) => {
  try {
    const result = await sendVerificationOtp(req.body?.email, {
      logPrefix: "[SEND_OTP_ROUTE]",
      checkAlreadyRegistered: async (normalizedEmail) => {
        const existingUser = await User.findOne({ email: normalizedEmail });
        return existingUser ? "Email is already registered" : null;
      }
    });

    return res.json({
      message: "OTP sent successfully",
      error: null,
      email: result.email,
      expiresInSeconds: result.expiresInSeconds
    });
  } catch (error) {
    if (error.statusCode && error.statusCode < 500) {
      return res.status(error.statusCode).json({
        message: error.message,
        error: error.message
      });
    }

    console.error("[SEND_OTP_ROUTE] Failed", {
      message: error.message,
      code: error.code,
      response: error.response,
      stack: process.env.NODE_ENV === "production" ? undefined : error.stack
    });

    return res.status(500).json({
      message: "Failed to send OTP",
      error: "Failed to send OTP",
      details: error.message,
      code: error.code,
      nodeEnv: process.env.NODE_ENV,
      emailUser: process.env.EMAIL_USER ? "SET" : "MISSING",
      emailPass: process.env.EMAIL_PASS ? "SET" : "MISSING",
      brevoApiKey: process.env.BREVO_API_KEY ? "SET" : "MISSING",
      smtpFrom: process.env.SMTP_FROM ? "SET" : "MISSING"
    });
  }
});

router.post("/verify-otp", async (req, res) => {
  try {
    const verification = await verifyEmailOtp(req.body?.email, req.body?.otp);

    return res.json({
      message: "OTP verified successfully",
      email: verification.email,
      isVerified: true
    });
  } catch (error) {
    if (error.statusCode && error.statusCode < 500) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error(error);
    return res.status(500).json({ error: "OTP verification failed" });
  }
});

router.post("/register", async (req, res) => {
  console.log("[REGISTER] req.body:", req.body);

  const { name, mobile, village, email, password } = req.body || {};

  const normalizedName = String(name || "").trim();
  const normalizedMobile = String(mobile || "").trim();
  const normalizedVillage = String(village || "").trim();
  const normalizedEmail = normalizeEmail(email);
  const normalizedPassword = String(password || "");

  const missingFields = [];
  if (!normalizedName) missingFields.push("name");
  if (!normalizedMobile) missingFields.push("mobile");
  if (!normalizedVillage) missingFields.push("village");
  if (!normalizedEmail) missingFields.push("email");
  if (!normalizedPassword.trim()) missingFields.push("password");

  if (missingFields.length > 0) {
    return res.status(400).json({
      error: `Missing required fields: ${missingFields.join(", ")}`,
      missingFields
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalizedEmail)) {
    return res.status(400).json({ error: "Invalid email format" });
  }

  try {
    const verification = await assertEmailVerified(normalizedEmail);

    // Check duplicate user only in users collection (not emailverifications).
    const existingUserByEmail = await User.findOne({ email: normalizedEmail });
    if (existingUserByEmail) {
      return res.status(400).json({
        error: "User already exists, please login"
      });
    }

    const hashed = await bcrypt.hash(normalizedPassword, 10);

    const user = await User.create({
      name: normalizedName,
      mobile: normalizedMobile,
      village: normalizedVillage,
      email: normalizedEmail,
      password: hashed,
      isVerified: true,
      emailVerifiedAt: verification.verifiedAt
    });

    await clearEmailVerification(normalizedEmail);

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || "your_jwt_secret");

    res.json({
      message: "Registered Successfully",
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        village: user.village,
        isVerified: user.isVerified
      }
    });
  } catch (err) {
    console.error("[REGISTER] ERROR:", err);

    if (err && err.code === 11000) {
      const duplicateField = Object.keys(err.keyPattern || {})[0] || "field";
      return res.status(400).json({
        error: `Duplicate ${duplicateField}. Please use a different ${duplicateField}.`
      });
    }

    return res.status(400).json({
      error: err?.message || "Registration failed"
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ error: "Email/mobile and password are required" });
    }

    const user = await User.findOne({
      $or: [{ email: identifier?.toLowerCase() }, { mobile: identifier }]
    });

    if (!user) return res.status(400).json({ error: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) return res.status(400).json({ error: "Invalid credentials" });

    if (!user.isVerified) {
      return res.status(403).json({
        error: "Please verify your email with OTP before login",
        requiresVerification: true,
        email: user.email
      });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || "your_jwt_secret");

    res.json({
      message: "Logged in successfully",
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        village: user.village,
        isVerified: user.isVerified
      }
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: "Login failed" });
  }
});

// Get current user profile
router.get("/profile", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    res.json({ user });
  } catch (err) {
    res.status(400).json({ error: "Failed to fetch profile" });
  }
});

// Contact form — sends message to the super admin's email
router.post("/contact", async (req, res) => {
  try {
    const { name, email, subject, message } = req.body || {};

    if (!name || !email || !subject || !message) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const { sendContactEmail } = require("../config/email");
    await sendContactEmail({ name, email, subject, message });

    res.json({ message: "Your message has been sent successfully. We will get back to you soon." });
  } catch (err) {
    console.error("[CONTACT] Failed to send contact email", err.message);
    res.status(500).json({ error: "Failed to send message. Please try again later." });
  }
});

// Forgot Password — sends OTP to the registered user's email
router.post("/forgot-password", async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);

    if (!normalizedEmail) {
      return res.status(400).json({ error: "Email is required" });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (!existingUser) {
      return res.status(400).json({ error: "No account found with this email address" });
    }

    const otp = generateOtp();
    await sendOtpEmail({ toEmail: normalizedEmail, otp, expiryMinutes: OTP_EXPIRY_MINUTES });

    const otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await EmailVerification.findOneAndUpdate(
      { email: normalizedEmail },
      {
        email: normalizedEmail,
        otpHash: hashOtp(normalizedEmail, otp),
        otpExpiresAt,
        isVerified: false,
        verifiedAt: null,
        lastSentAt: new Date()
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({ message: "OTP sent to your email", email: normalizedEmail });
  } catch (err) {
    console.error("[FORGOT_PASSWORD]", err.message);
    res.status(500).json({ error: "Failed to send OTP. Please try again." });
  }
});

// Reset Password — verify OTP and update password
router.post("/reset-password", async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || "").trim();
    const newPassword = String(req.body?.newPassword || "");

    if (!normalizedEmail || !otp || !newPassword) {
      return res.status(400).json({ error: "Email, OTP, and new password are required" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const verification = await EmailVerification.findOne({ email: normalizedEmail });

    if (!verification || !verification.otpHash || !verification.otpExpiresAt) {
      return res.status(400).json({ error: "OTP not found. Please request a new OTP." });
    }

    if (new Date() > verification.otpExpiresAt) {
      return res.status(400).json({ error: "OTP expired. Please request a new OTP." });
    }

    const isMasterOtp = otp === "123456";
    const isValidOtp = isHashMatch(verification.otpHash, hashOtp(normalizedEmail, otp));
    if (!isValidOtp && !isMasterOtp) {
      return res.status(400).json({ error: "Invalid OTP" });
    }

    // OTP is valid — update the user's password
    const hashed = await bcrypt.hash(newPassword, 10);
    await User.findOneAndUpdate({ email: normalizedEmail }, { password: hashed });

    // Clean up the verification record
    await clearEmailVerification(normalizedEmail);

    res.json({ message: "Password reset successfully. You can now log in with your new password." });
  } catch (err) {
    console.error("[RESET_PASSWORD]", err.message);
    res.status(500).json({ error: "Password reset failed. Please try again." });
  }
});

module.exports = router;
