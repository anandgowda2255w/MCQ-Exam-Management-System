import crypto from "node:crypto";
import express from "express";
import Invite from "../models/Invite.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";

const router = express.Router();

// Get all invites (Admin)
router.get("/", authMiddleware, roleGuard("admin"), async (req, res) => {
  const invites = await Invite.find();
  res.json(invites);
});

// Create invite (Admin)
router.post("/", authMiddleware, roleGuard("admin"), async (req, res) => {
  const token = crypto.randomBytes(16).toString("hex");

  const invite = await Invite.create({ token });

  res.json(invite);
});

export default router;