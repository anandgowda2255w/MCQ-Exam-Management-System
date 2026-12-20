import {generate,similarity,norm} from "./quality.js";
import express from "express";
import mongoose from "mongoose";
import Question from "../models/Question.js";
import { authMiddleware, roleGuard } from "../middleware/authMiddleware.js";
import { questionSchema } from "../validation.js";
import { lesson, cloze, check } from "./lessons.js";
const Draft = mongoose.model(
  "SourceDraft",
  new mongoose.Schema(
    { owner: String, exact:Boolean, risk:Number, item: Object, source: Object },
    { timestamps: true },
  ),
);
const router = express.Router();
router.use(authMiddleware, roleGuard("trainer"));
router.get("/", async (req, res) =>
  res.json(
    await Draft.find({ owner: req.user.id }).sort({ createdAt: -1 }).limit(40),
  ),
);
router.post("/", async (req, res) => {
  const doc = await lesson(req.body.name, req.body.pdf);
  const items = await generate(doc,cloze(doc),req.body.useModel===true);
  check(
    items.length,
    "Need at least two distinct factual sentences with different terms",
  );
  const bank=await Question.find({trainerId:req.user.id}).select("question").lean();
  const drafts = items.map((item,index) => ({
    exact: bank.concat(items.slice(0,index)).some(q=>norm(q.question)===norm(item.question)),
    risk: Math.max(0,...bank.concat(items.slice(0,index)).map(q=>similarity(item.question,q.question))),
    owner: req.user.id,
    item,
    source: {
      file: doc.name,
      hash: doc.hash,
      page: item.page,
      quote: item.quote,
      explanation: item.explanation,
    },
  }));
  res.status(201).json(await Draft.insertMany(drafts));
});
router.delete("/:id", async (req, res) => {
  const d = await Draft.findOneAndDelete({
    _id: req.params.id,
    owner: req.user.id,
  });
  check(d, "Draft unavailable", 404);
  res.json({ discarded: true });
});
router.post("/:id/approve", async (req, res) => {
  const d = await Draft.findOne({ _id: req.params.id, owner: req.user.id });
  check(d, "Draft unavailable", 404);
  check(d.risk<0.72 || req.body.confirmDuplicate===true,"Review similar question first",409);
  const fields = questionSchema.parse({
    ...d.item,
    topic: req.body.topic || "Reading",
    subject: req.body.subject || "PDF",
    severity: req.body.severity || "medium",
  });
  const q = await Question.create({
    ...fields,
    _id: d._id,
    trainerId: req.user.id,
    source: { ...d.source, approvedAt: new Date(), approvedBy: req.user.id },
  });
  await Draft.deleteOne({ _id: d._id });
  res.status(201).json(q);
});
export default router;
