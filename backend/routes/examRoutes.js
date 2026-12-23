import express from "express";
import Exam from "../models/Exam.js";
import Question from "../models/Question.js";
import Attempt from "../models/Attempt.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";
import Sitting, { begin } from "../models/Sitting.js";
import { deadline, hasOpened, resultsAt, resultsReleased, sealed, withheld } from "../exams/policy.js";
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

  // serverTime lets the countdown stay right when the student's clock is wrong
  if (role !== "student") return res.json({ ...exam, attempt: null, serverTime: new Date() });
  res.json(await studentView(exam, userId));
});

// What a student may see right now: a start screen, the open paper, or their result
async function studentView(exam, studentId) {
  const { questionIds: questions, ...details } = exam;
  const view = {
    ...details,
    questionCount: questions.length,
    questionIds: [],
    attempt: null,
    serverTime: new Date(),
  };

  const attempt = await Attempt.findOne({ examId: exam._id, studentId }).lean();
  if (attempt) {
    if (!resultsReleased(exam)) {
      return { ...view, attempt: sealed(attempt), resultsAt: resultsAt(exam) };
    }
    const answered = exam.adaptive
      ? questions.filter((q) => Object.hasOwn(attempt.answers, String(q._id)))
      : questions;
    const pending = await withheld(studentId, answered.map((q) => q._id));
    return { ...view, attempt, questionIds: answered.filter((q) => !pending.has(String(q._id))) };
  }

  const sitting = await Sitting.findOne({ examId: exam._id, studentId });
  if (!sitting) {
    if (exam.expiryTime < new Date()) {
      throw Object.assign(new Error("This exam has expired"), { status: 403 });
    }
    return { ...view, notStarted: true };
  }
  return {
    ...view,
    endsAt: new Date(deadline(exam, sitting.startedAt)),
    savedAnswers: sitting.answers ?? {},
    questionIds: exam.adaptive
      ? []
      : questions.map(({ _id, question, options }) => ({ _id, question, options })),
  };
}

// Start an exam (Student). Questions are only sent after this, and the clock starts here.
router.post("/:id/start", authMiddleware, roleGuard("student"), async (req, res) => {
  const exam = await Exam.findById(req.params.id).populate("questionIds").lean();
  if (!exam || exam.status !== "approved") {
    return res.status(404).json({ error: "Exam not found" });
  }
  if (!hasOpened(exam)) return res.status(403).json({ error: "This exam hasn't opened yet" });
  if (exam.expiryTime < new Date()) {
    return res.status(403).json({ error: "This exam has expired" });
  }
  await begin(exam._id, req.user.id);
  res.json(await studentView(exam, req.user.id));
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
  const exam = await Exam.findOneAndUpdate(
    { _id: req.params.id, status: "pending" },
    { status: "approved" },
  );
  if (!exam) return res.status(404).json({ error: "No pending exam with this id" });

  res.json({ message: "Exam approved" });
});


// Never pass exam content or chat history to a model during an exam.
router.post("/:id/tutor",authMiddleware,roleGuard("student"),async(req,res)=>{
 const exam=await Exam.findById(req.params.id);
 if(!exam||exam.status!=="approved")return res.status(404).json({error:"Unavailable"});
 const attempt=await Attempt.findOne({examId:exam._id,studentId:req.user.id});
 const ja=req.body?.lang==="ja";
 if(!attempt){
   const help=req.body?.intent==="navigation";
   return res.json({locked:true,text:help?
    (ja?"選択肢を選び、時間内に送信してください。":"Choose an option and submit before the timer ends."):
    (ja?"試験中は解答やヒントを提供できません。":"Answers and hints are unavailable during the exam.")});
 }
 if(!resultsReleased(exam)){
   return res.json({locked:true,text:ja?"試験の終了後に公開されます。":"Review opens when the exam closes."});
 }
 const id=String(req.body?.questionId);
 if(!exam.questionIds.some(q=>String(q)===id)||(exam.adaptive&&!Object.hasOwn(attempt.answers,id)))return res.status(404).json({error:"Unknown item"});
 if((await withheld(req.user.id,[id])).has(id)){
   return res.json({locked:true,text:ja?"他の試験が終了するまで非公開です。":"Review opens when the other exam closes or you submit it."});
 }
 const q=await Question.findById(id);
 if(!q)return res.status(404).json({error:"Item unavailable"});
 const source=q.source;
 return res.json({locked:false,text:(ja?"正解：":"Correct option: ")+q.options[q.correctIndex]+
    (source?" · "+source.file+" p."+source.page+" — "+source.quote:
     (ja?" · 教員の解説はありません。":" · No teacher explanation supplied."))});
});

export default router;
