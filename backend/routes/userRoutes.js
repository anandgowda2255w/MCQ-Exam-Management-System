import express from "express";
import User from "../models/User.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";

const router = express.Router();

// Get all users (Admin)
router.get("/", authMiddleware, roleGuard("admin"), async (req, res) => {
  const users = await User.find({}, "-password");
  res.json(users);
});

// Approve user (Admin)
router.patch("/:id/approve", authMiddleware, roleGuard("admin"), async (req, res) => {
  await User.findByIdAndUpdate(req.params.id, { approved: true });
  res.json({ message: "User approved" });
});

// Delete user (Admin)
router.delete("/:id", authMiddleware, roleGuard("admin"), async (req, res) => {
  // Admins can't be deleted, so the last one is never locked out
  const { deletedCount } = await User.deleteOne({ _id: req.params.id, role: { $ne: "admin" } });
  if (!deletedCount) return res.status(404).json({ error: "User not found" });

  res.json({ message: "User deleted" });
});

export default router;