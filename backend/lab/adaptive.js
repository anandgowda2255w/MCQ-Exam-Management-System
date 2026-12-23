import express from 'express';
import mongoose from 'mongoose';
import Exam from '../models/Exam.js';
import Attempt from '../models/Attempt.js';
import {authMiddleware,roleGuard} from '../middleware/authMiddleware.js';
import {choose,difficulty} from './irt.js';
import {check} from './lessons.js';
import {begin} from '../models/Sitting.js';
import {deadline,hasOpened} from '../exams/policy.js';

const Run=mongoose.model('AdaptiveRun',new mongoose.Schema({
  _id:String, step:{type:Number,default:0}, history:[Object], closed:Boolean
}));
const router=express.Router();
router.use(authMiddleware,roleGuard('student'));
router.post('/:id',async(req,res)=>{
 const exam=await Exam.findById(req.params.id).populate('questionIds').lean();
 check(exam?.adaptive&&exam.status==='approved','Unavailable exam',404);
 const filter={examId:exam._id,studentId:req.user.id};
 if(await Attempt.exists(filter))return res.json({done:true});
 check(hasOpened(exam),"This exam hasn't opened yet",403);
 const {startedAt}=await begin(exam._id,req.user.id);
 const ends=deadline(exam,startedAt);
 const key=req.user.id+':'+exam._id;
 let run=await Run.findOneAndUpdate({_id:key},{$setOnInsert:{step:0,history:[],closed:false}},{upsert:true,returnDocument:'after'});
 const limit=Math.min(10,exam.questionIds.length);
 const expired=Date.now()>=ends;
 if(!run.closed){
   const q=choose(exam.questionIds,run.history);
   if(expired||req.body?.id!==undefined){
     const history=[...run.history];
     if(!expired){
       const {id,answer}=req.body;
       check(id===String(q._id),'Stale item. Resume the exam.',409);
       check(Number.isInteger(answer)&&answer>=0&&answer<q.options.length,'Choose a listed answer');
       history.push({id,topic:q.topic,b:difficulty(q),answer,hit:answer===q.correctIndex});
     }
     run=await Run.findOneAndUpdate({_id:key,step:run.step,closed:false},
       {$set:{history,closed:expired||history.length>=limit},$inc:{step:1}},{returnDocument:'after'});
     check(run,'Already saved. Resume the exam.',409);
   }
 }
 if(run.closed){
    const answers=Object.fromEntries(run.history.map(h=>[h.id,h.answer]));
    try{await Attempt.create({...filter,answers,score:run.history.filter(h=>h.hit).length,total:limit});}
    catch(err){if(err.code!==11000)throw err;}
    return res.json({done:true});
 }
 const {_id,question,options}=choose(exam.questionIds,run.history);
 res.json({id:_id,question,options,number:run.history.length+1,limit,remaining:Math.max(0,ends-Date.now())});
});
export default router;
