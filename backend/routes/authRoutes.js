import express from "express";
import bcrypt from "bcryptjs";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import User from "../models/User.js";
import Invite from "../models/Invite.js";
import { signToken } from "../middleware/authMiddleware.js";
import { loginSchema, registerSchema } from "../validation.js";

const router = express.Router();

// Counts failed logins per account and address, so a class sharing one IP isn't locked out
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) =>
    `${ipKeyGenerator(req.ip)}|${String(req.body?.email).trim().toLowerCase()}`,
  message: { error: "Too many failed logins. Try again in 15 minutes." },
});

// Login
router.post("/login", loginLimiter, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await User.findOne({ email });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  if (user.role === "trainer" && !user.approved) {
    return res.status(403).json({ error: "Account pending approval" });
  }

  res.json({
    token: signToken(user),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

// Register (students and trainers; an invite approves a trainer immediately)
router.post("/register", async (req, res) => {
  const { name, email, password, role, inviteToken } = registerSchema.parse(req.body);

  if (await User.exists({ email })) {
    return res.status(409).json({ error: "Email already exists" });
  }

  const hashed = await bcrypt.hash(password, 10);

  let invite = null;
  if (inviteToken && role === "trainer") {
    // Atomic, so one invite can't be used twice
    invite = await Invite.findOneAndUpdate(
      { token: inviteToken, used: false },
      { used: true }
    );
    if (!invite) {
      return res.status(400).json({ error: "Invite link is invalid or already used" });
    }
  }

  try {
    const user = await User.create({
      name,
      email,
      password: hashed,
      role,
      approved: role === "student" || Boolean(invite),
    });

    res.status(201).json({ message: "Registered successfully", userId: user._id });
  } catch (err) {
    if (invite) await Invite.updateOne({ _id: invite._id }, { used: false });
    if (err.code === 11000) {
      return res.status(409).json({ error: "Email already exists" });
    }
    throw err;
  }
});

export default router;
