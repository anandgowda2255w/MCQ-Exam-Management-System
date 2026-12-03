import express from "express";
import Exam from "../models/Exam.js";
import Question from "../models/Question.js";
import Attempt from "../models/Attempt.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";
import { examSchema } from "../validation.js";

const router = express.Router();

// Get exams
router.get("/", authMiddleware, async (req, res) => {
  let filter = {};

  if (req.user.role === "trainer") {
    filter = { trainerId: req.user.id };
  } else if (req.user.role === "student") {
    filter = { status: "approved" };
  }

  res.json(await Exam.find(filter));
});

// Get single exam with its questions.
// Students only receive the correct answers after they have submitted.
router.get("/:id", authMiddleware, async (req, res) => {
  const { id: userId, role } = req.user;
  const exam = await Exam.findById(req.params.id).populate("questionIds").lean();

  if (
    !exam ||
    (role === "trainer" && exam.trainerId.toString() !== userId) ||
    (role === "student" && exam.status !== "approved")
  ) {
    return res.status(404).json({ error: "Exam not found" });
  }

  let attempt = null;
  if (role === "student") {
    attempt = await Attempt.findOne({ examId: exam._id, studentId: userId });

    if (!attempt) {
      if (exam.expiryTime < new Date()) {
        return res.status(403).json({ error: "This exam has expired" });
      }
      exam.questionIds = exam.questionIds.map(({ _id, question, options }) => ({
        _id,
        question,
        options,
      }));
    }
  }

  // serverTime lets the countdown stay right when the student's clock is wrong
  res.json({ ...exam, attempt, serverTime: new Date() });
});

// Create exam (Trainer)
router.post("/", authMiddleware, roleGuard("trainer"), async (req, res) => {
  const data = examSchema.parse(req.body);

  const owned = await Question.countDocuments({
    _id: { $in: data.questionIds },
    trainerId: req.user.id,
  });
  if (owned !== data.questionIds.length) {
    return res.status(400).json({ error: "Some selected questions don't exist" });
  }

  const exam = await Exam.create({
    ...data,
    trainerId: req.user.id,
    status: "pending",
  });

  res.status(201).json(exam);
});

// Approve exam (Admin)
router.patch("/:id/approve", authMiddleware, roleGuard("admin"), async (req, res) => {
  const exam = await Exam.findByIdAndUpdate(req.params.id, { status: "approved" });
  if (!exam) return res.status(404).json({ error: "Exam not found" });

  res.json({ message: "Exam approved" });
});

export default router;
