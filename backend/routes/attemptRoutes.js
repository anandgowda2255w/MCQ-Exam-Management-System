import express from "express";
import Attempt from "../models/Attempt.js";
import Exam from "../models/Exam.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";
import { attemptSchema } from "../validation.js";

const router = express.Router();

// Exams submit themselves when time runs out, so allow for a slow network
const SUBMIT_GRACE_MS = 60 * 1000;

// Get attempts
router.get("/", authMiddleware, async (req, res) => {
  let filter = {};

  if (req.user.role === "student") {
    filter = { studentId: req.user.id };
  } else if (req.user.role === "trainer") {
    const trainerExams = await Exam.find({ trainerId: req.user.id });
    filter = { examId: { $in: trainerExams.map((e) => e._id) } };
  }

  res.json(await Attempt.find(filter).populate("studentId", "name"));
});

// Submit attempt (Student)
router.post("/", authMiddleware, roleGuard("student"), async (req, res) => {
  const { examId, answers } = attemptSchema.parse(req.body);

  const exam = await Exam.findById(examId).populate("questionIds");

  if (!exam || exam.status !== "approved")
    return res.status(400).json({ error: "Exam not available" });

  if(exam.adaptive)return res.status(409).json({error:"Use adaptive submission"});
  if (exam.expiryTime.getTime() + SUBMIT_GRACE_MS < Date.now())
    return res.status(400).json({ error: "Exam expired" });

  if (await Attempt.exists({ examId, studentId: req.user.id }))
    return res.status(409).json({ error: "Already attempted" });

  // Keep only answers to this exam's questions
  const graded = {};
  let score = 0;

  for (const q of exam.questionIds) {
    const id = q._id.toString();
    if (!Object.hasOwn(answers, id)) continue;
    graded[id] = answers[id];
    if (answers[id] === q.correctIndex) score++;
  }

  try {
    const attempt = await Attempt.create({
      examId,
      studentId: req.user.id,
      answers: graded,
      score,
      total: exam.questionIds.length,
    });

    res.status(201).json(attempt);
  } catch (err) {
    // Two submissions at the same moment: the unique index keeps the first
    if (err.code === 11000) {
      return res.status(409).json({ error: "Already attempted" });
    }
    throw err;
  }
});

export default router;
