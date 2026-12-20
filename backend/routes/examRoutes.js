import express from "express";
import Exam from "../models/Exam.js";
import Question from "../models/Question.js";
import Attempt from "../models/Attempt.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";
import { examSchema } from "../validation.js";

const router = express.Router();

// A completed test can share questions with another open assessment.
async function withheld(studentId, ids) {
  const submitted = await Attempt.distinct("examId", {studentId});
  const shared = await Exam.distinct("questionIds", {
    status:"approved", expiryTime:{$gte:new Date(Date.now()-60000)}, _id:{$nin:submitted},
    questionIds:{$in:ids}
  });
  return new Set(shared.map(String));
}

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

    if(exam.adaptive){
      exam.questionIds=attempt?exam.questionIds.filter(q=>Object.hasOwn(attempt.answers,String(q._id))):[];
    }
    if (attempt) {
      const pending = await withheld(userId,exam.questionIds.map(q=>q._id));
      exam.questionIds = exam.questionIds.filter(q=>!pending.has(String(q._id)));
    }
    if (!attempt) {
      if (!exam.adaptive && exam.expiryTime < new Date()) {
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
