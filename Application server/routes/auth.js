const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const config = require("config");

const User = require("../models/User");
const auth = require("../middleware/middleware");

const isValidEmail = (email = "") => /\S+@\S+\.\S+/.test(email);

const signToken = (payload) =>
  new Promise((resolve, reject) => {
    jwt.sign(payload, config.get("jwtSecret"), { expiresIn: "1h" }, (err, token) => {
      if (err) {
        return reject(err);
      }
      return resolve(token);
    });
  });

// ================= SIGNUP =================
router.post("/signup", async (req, res) => {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!name || !email || !password) {
      return res.status(400).json({ msg: "Name, email, and password are required." });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ msg: "Enter a valid email address." });
    }

    if (password.length < 6) {
      return res.status(400).json({ msg: "Password must be at least 6 characters." });
    }

    // check if user exists
    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ msg: "An account with this email already exists." });
    }

    // hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // create user
    user = new User({
      name,
      email,
      password: hashedPassword,
    });

    await user.save();

    res.status(201).json({ msg: "Account created successfully. Please sign in." });

  } catch (err) {
    console.error(err.message);
    res.status(500).json({ msg: "Unable to create account right now. Please try again." });
  }
});

// ================= LOGIN =================
router.post("/login", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!email || !password) {
      return res.status(400).json({ msg: "Email and password are required." });
    }

    // check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ msg: "Login failed. Check email and password." });
    }

    // compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ msg: "Login failed. Check email and password." });
    }

    // create JWT payload
    const payload = {
      user: {
        id: user.id,
      },
    };

    const token = await signToken(payload);
    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).json({ msg: "Unable to sign in right now. Please try again." });
  }
});

// ================= AUTH CHECK =================
router.get("/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res.status(404).json({ msg: "User not found." });
    }

    return res.json({
      id: user.id,
      name: user.name,
      email: user.email,
    });
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ msg: "Unable to fetch profile." });
  }
});

module.exports = router;
