import express from "express";
import Attempt from "../models/Attempt.js";
import Exam from "../models/Exam.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";

const router = express.Router();

// Get attempts
router.get("/", authMiddleware, async (req, res) => {
  let filter = {};

  if (req.user.role === "student") {
    filter = { studentId: req.user.id };
  } else if (req.user.role === "trainer") {
    const trainerExams = await Exam.find({ trainerId: req.user.id });
    filter = { examId: { $in: trainerExams.map((e) => e._id) } };
  }

  const attempts = await Attempt.find(filter).populate("examId studentId");

  res.json(attempts);
});

// Submit attempt (Student)
router.post("/", authMiddleware, roleGuard("student"), async (req, res) => {
  const { examId, answers } = req.body;

  const exam = await Exam.findById(examId).populate("questionIds");

  if (!exam || exam.status !== "approved")
    return res.status(400).json({ error: "Exam not available" });

  if (new Date(exam.expiryTime) < new Date())
    return res.status(400).json({ error: "Exam expired" });

  const existing = await Attempt.findOne({
    examId,
    studentId: req.user.id,
  });

  if (existing)
    return res.status(400).json({ error: "Already attempted" });

  let score = 0;

  exam.questionIds.forEach((q) => {
    if (answers[q._id.toString()] === q.correctIndex) score++;
  });

  const attempt = await Attempt.create({
    examId,
    studentId: req.user.id,
    answers,
    score,
    total: exam.questionIds.length,
  });

  res.json(attempt);
});

export default router;