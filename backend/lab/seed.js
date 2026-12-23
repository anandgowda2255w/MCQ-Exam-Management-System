import User from '../models/User.js';
import Exam from '../models/Exam.js';
import Question from '../models/Question.js';
import bcrypt from 'bcryptjs';
import {DEMO_PASSWORD} from '../config/seedAdmin.js';


export async function seed(){
 const password=await bcrypt.hash(DEMO_PASSWORD,10);
 const accounts={};
 for(const role of ['trainer','student']){
   const email=role+'@demo.invalid';
   accounts[role]=await User.findOneAndUpdate({email},{$setOnInsert:{email,name:'Demo '+role,password,role},$set:{approved:true}},{upsert:true,returnDocument:'after'});
 }
 const trainerId=accounts.trainer._id;
 const title='Adaptive field guide · 合成テスト';
 if(await Exam.exists({title,trainerId}))return;
 const questionIds=[];
 for(let i=0;i<16;i++){
   const x=4+i,y=2+(i%4),answer=x+y;
   const options=[answer-1,answer+1,answer+2,answer].map(String);
   const correctIndex=(i*3+1)%4;
   [options[correctIndex],options[3]]=[options[3],options[correctIndex]];
   const q=await Question.create({trainerId,question:x+' + '+y+' = ?',options,correctIndex,subject:'Synthetic',topic:'Addition',severity:['easy','medium','hard'][i%3]});
   questionIds.push(q._id);
 }
 await Exam.create({trainerId,title,questionIds,adaptive:true,practice:true,status:'approved',expiryTime:new Date(Date.now()+30*86400000)});
}
