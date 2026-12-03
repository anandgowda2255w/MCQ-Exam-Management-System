import express from "express";
import Question from "../models/Question.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";

const router = express.Router();

// Get questions — trainer sees own, admin/student sees all
router.get("/", authMiddleware, async (req, res) => {
  const filter = req.user.role === "trainer" ? { trainerId: req.user.id } : {};
  const questions = await Question.find(filter);
  res.json(questions);
});

// Create question (Trainer)
router.post("/", authMiddleware, roleGuard("trainer"), async (req, res) => {
  const question = await Question.create({
    ...req.body,
    trainerId: req.user.id,
  });

  res.json(question);
});

// Update question (Trainer)
router.put("/:id", authMiddleware, roleGuard("trainer"), async (req, res) => {
  const question = await Question.findOneAndUpdate(
    { _id: req.params.id, trainerId: req.user.id },
    req.body,
    { new: true }
  );

  res.json(question);
});

// Delete question (Trainer)
router.delete("/:id", authMiddleware, roleGuard("trainer"), async (req, res) => {
  await Question.findOneAndDelete({
    _id: req.params.id,
    trainerId: req.user.id,
  });

  res.json({ message: "Question deleted" });
});

export default router;