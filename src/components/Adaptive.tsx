import {useState,useEffect,useCallback,useRef} from 'react';
import {request} from '../lib/api';

export function Tutor({examId,questionId}:{examId:string;questionId?:string}){
 const [text,setText]=useState('');
 async function help(intent:string){
  try{
   const r=await request<{text:string}>('POST','/exams/'+examId+'/tutor',{intent,questionId,lang:navigator.language.startsWith('ja')?'ja':'en'});
   setText(r.text)
  }catch{setText('Unavailable. Please refresh.')}
 }
 return <div className="tutor">
 <button type="button" className="btn btn-outline" onClick={()=>help(questionId?'review':'navigation')}>{questionId?'Review evidence':'Exam help'}</button>
 {!questionId&&<span> Hints unlock after submission · 解答は提出後</span>}
 {text&&<p role="status">{text}</p>}
 </div>
}

type Item={id:string;number:number;limit:number;question:string;options:string[];remaining:number;done?:boolean};
export function Adaptive({id,after}:{id:string;after:()=>Promise<void>}){
 const [item,show]=useState<Item>();
 const [error,fail]=useState('');
 const [busy,setBusy]=useState(false);
 const [seconds,setSeconds]=useState(0);
 const lock=useRef(false);
 const send=useCallback(async(body:object)=>{
  if(lock.current)return;
  lock.current=true;setBusy(true);fail('');
  try{
   const r=await request<Item>('POST','/adaptive/'+id,body);
   if(r.done){await after();return}
   setSeconds(Math.ceil(r.remaining/1000));show(r)
  }catch(e){fail((e as Error).message)}
  finally{lock.current=false;setBusy(false)}
 },[id,after]);
 useEffect(()=>{send({})},[send]);
 useEffect(()=>{
   if(!item)return;
   const end=Date.now()+item.remaining;
   const timer=setInterval(()=>{
    const remaining=Math.max(0,Math.ceil((end-Date.now())/1000));setSeconds(remaining);
    if(!remaining){clearInterval(timer);send({})}
   },500);
   return ()=>clearInterval(timer)
 },[send,item]);
 if(error)return <p role="alert">{error} <button className="btn btn-outline" onClick={()=>send({})}>Resume</button></p>
 if(!item)return <p>Loading…</p>;
 return <section className="studio">
 <small>ADAPTIVE · 適応型テスト　{item.number} / {item.limit}　·　{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</small>
 <h2>{item.question}</h2>
 <p>Select once to save and advance. Answers cannot be changed.</p>
 {item.options.map((o,i)=><button type="button" className="option-label" style={{width:'100%',marginBottom:10}} key={item.id+i} disabled={busy||!seconds} onClick={()=>send({id:item.id,answer:i})}>{String.fromCharCode(65+i)}　{o}</button>)}
 <Tutor examId={id}/>
 </section>
}