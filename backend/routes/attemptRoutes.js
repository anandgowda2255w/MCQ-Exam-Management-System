import express from "express";
import Attempt from "../models/Attempt.js";
import Exam from "../models/Exam.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";
import Sitting, { handIn, saveAnswers } from "../models/Sitting.js";
import { deadline, resultsAt, resultsReleased, sealed, SUBMIT_GRACE_MS } from "../exams/policy.js";
import { answersSchema, attemptSchema } from "../validation.js";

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

  const attempts = await Attempt.find(filter).populate("studentId", "name").lean();
  if (req.user.role !== "student") return res.json(attempts);

  const exams = await Exam.find({ _id: { $in: attempts.map((a) => a.examId) } });
  const released = new Set(exams.filter((e) => resultsReleased(e)).map((e) => String(e._id)));
  res.json(attempts.map((a) => (released.has(String(a.examId)) ? a : sealed(a))));
});

// Keep only answers to this exam's questions
const relevant = (exam, answers) =>
  Object.fromEntries(
    exam.questionIds
      .map((q) => String(q._id ?? q))
      .filter((id) => Object.hasOwn(answers, id))
      .map((id) => [id, answers[id]]),
  );

// Save answers while the exam is running (Student). Send only what changed since the last save;
// the reply holds every saved answer, including those from another tab or device.
router.put("/:examId/answers", authMiddleware, roleGuard("student"), async (req, res) => {
  const { answers } = answersSchema.parse(req.body);
  const exam = await Exam.findById(req.params.examId);
  if (!exam || exam.status !== "approved" || exam.adaptive)
    return res.status(404).json({ error: "Exam not available" });

  const sitting = await Sitting.findOne({ examId: exam._id, studentId: req.user.id });
  if (!sitting) return res.status(403).json({ error: "Start the exam first" });
  if (deadline(exam, sitting.startedAt) + SUBMIT_GRACE_MS < Date.now())
    return res.status(400).json({ error: "Time is up for this exam" });

  const saved = await saveAnswers(exam._id, req.user.id, relevant(exam, answers));
  if (!saved) return res.status(409).json({ error: "Already submitted" });
  res.json({ answers: saved.answers ?? {} });
});

// Submit attempt (Student). The saved answers are graded, plus any changes sent along.
router.post("/", authMiddleware, roleGuard("student"), async (req, res) => {
  const { examId, answers } = attemptSchema.parse(req.body);

  const exam = await Exam.findById(examId).populate("questionIds");

  if (!exam || exam.status !== "approved")
    return res.status(400).json({ error: "Exam not available" });

  if(exam.adaptive)return res.status(409).json({error:"Use adaptive submission"});
  if (await Attempt.exists({ examId, studentId: req.user.id }))
    return res.status(409).json({ error: "Already attempted" });

  const sitting = await Sitting.findOne({ examId, studentId: req.user.id });
  if (!sitting) return res.status(403).json({ error: "Start the exam first" });
  if (deadline(exam, sitting.startedAt) + SUBMIT_GRACE_MS < Date.now())
    return res.status(400).json({ error: "Time is up for this exam" });

  const final = await handIn(examId, req.user.id, relevant(exam, answers));
  const graded = relevant(exam, final.answers ?? {});
  const score = exam.questionIds.filter((q) => graded[q._id] === q.correctIndex).length;

  try {
    const attempt = await Attempt.create({
      examId,
      studentId: req.user.id,
      answers: graded,
      score,
      total: exam.questionIds.length,
    });

    res.status(201).json(
      resultsReleased(exam) ? attempt : { ...sealed(attempt), resultsAt: resultsAt(exam) },
    );
  } catch (err) {
    // Two submissions at the same moment: the unique index keeps the first
    if (err.code === 11000) {
      return res.status(409).json({ error: "Already attempted" });
    }
    throw err;
  }
});

export default router;
