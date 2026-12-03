import express from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

const router = express.Router();

// Login
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  // Hardcoded admin
  if (email === "admin" && password === "admin123") {
    return res.json({
      user: {
        id: "admin",
        name: "Admin",
        email: "admin",
        role: "admin",
      },
    });
  }

  const user = await User.findOne({ email });

  if (!user) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const valid = await bcrypt.compare(password, user.password);

  if (!valid) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  if (user.role === "trainer" && !user.approved) {
    return res.status(403).json({ error: "Account pending approval" });
  }

  res.json({
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

// Register (both student and trainer)
router.post("/register", async (req, res) => {
  const { name, email, password, role } = req.body;

  const hashed = await bcrypt.hash(password, 10);

  try {
    const user = await User.create({
      name,
      email,
      password: hashed,
      role,
      approved: role === "student",
    });

    res.json({
      message: "Registered successfully",
      userId: user._id,
    });
  } catch (err) {
    res.status(400).json({ error: "Email already exists" });
  }
});

export default router;