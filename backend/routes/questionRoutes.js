import express from "express";
import Question from "../models/Question.js";
import Exam from "../models/Exam.js";
import Attempt from "../models/Attempt.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";
import { questionSchema } from "../validation.js";

const router = express.Router();

// Get questions — trainer sees own, admin sees all.
// Students get questions through GET /exams/:id, without the answers.
router.get("/", authMiddleware, roleGuard("trainer", "admin"), async (req, res) => {
  const filter = req.user.role === "trainer" ? { trainerId: req.user.id } : {};
  res.json(await Question.find(filter));
});

// Create question (Trainer)
router.post("/", authMiddleware, roleGuard("trainer"), async (req, res) => {
  const question = await Question.create({
    ...questionSchema.parse(req.body),
    trainerId: req.user.id,
  });

  res.status(201).json(question);
});

// Update question (Trainer)
router.put("/:id", authMiddleware, roleGuard("trainer"), async (req, res) => {
  const data = questionSchema.parse(req.body);

  // Changing a question students already answered would make their scores wrong
  const examIds = await Exam.find({ questionIds: req.params.id }).distinct("_id");
  // and an admin approved the exam with these exact questions
  if (await Exam.exists({ _id: { $in: examIds }, status: "approved" }) || await Attempt.exists({ examId: { $in: examIds } })) {
    return res
      .status(409)
      .json({ error: "This question belongs to an approved exam or a submitted attempt" });
  }

  const question = await Question.findOneAndUpdate(
    { _id: req.params.id, trainerId: req.user.id },
    { $set:data, $unset:{source:1} },
    { returnDocument: "after" }
  );
  if (!question) return res.status(404).json({ error: "Question not found" });

  res.json(question);
});

// Delete question (Trainer)
router.delete("/:id", authMiddleware, roleGuard("trainer"), async (req, res) => {
  if (await Exam.exists({ questionIds: req.params.id })) {
    return res
      .status(409)
      .json({ error: "This question is used in an exam, so it can't be deleted" });
  }

  const question = await Question.findOneAndDelete({
    _id: req.params.id,
    trainerId: req.user.id,
  });
  if (!question) return res.status(404).json({ error: "Question not found" });

  res.json({ message: "Question deleted" });
});

export default router;
