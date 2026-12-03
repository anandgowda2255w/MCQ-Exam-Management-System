import express from "express";
import Exam from "../models/Exam.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";

const router = express.Router();

// Get exams
router.get("/", authMiddleware, async (req, res) => {
  let filter = {};

  if (req.user.role === "trainer") {
    filter = { trainerId: req.user.id };
  } else if (req.user.role === "student") {
    filter = { status: "approved" };
  }

  const exams = await Exam.find(filter);
  res.json(exams);
});

// Get single exam with questions populated
router.get("/:id", authMiddleware, async (req, res) => {
  const exam = await Exam.findById(req.params.id).populate("questionIds");
  res.json(exam);
});

// Create exam (Trainer)
router.post("/", authMiddleware, roleGuard("trainer"), async (req, res) => {
  const exam = await Exam.create({
    ...req.body,
    trainerId: req.user.id,
    status: "pending",
  });

  res.json(exam);
});

// Approve exam (Admin)
router.patch("/:id/approve", authMiddleware, roleGuard("admin"), async (req, res) => {
  await Exam.findByIdAndUpdate(req.params.id, { status: "approved" });

  res.json({ message: "Exam approved" });
});

export default router;