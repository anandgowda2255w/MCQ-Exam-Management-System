import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {lesson,cloze} from "../lab/lessons.js";
import {generate,similarity,norm,supported} from "../lab/quality.js";
test("locked PDF and duplicate benchmark",async()=>{
 const pairs=JSON.parse(await readFile(new URL("../fixtures/pairs.json",import.meta.url)));
 const results={};
 for(const [name,predict] of Object.entries({exact:(a,b)=>norm(a)===norm(b),grams:(a,b)=>similarity(a,b)>=.72})){
   results[name]=pairs.filter(([a,b,y])=>predict(a,b)===!!y).length;
 }
 for(const lang of ["en","ja"]){
   const pdf=await readFile(new URL("../fixtures/test-"+lang+".pdf",import.meta.url));
   const doc=await lesson("locked.pdf",pdf.toString("base64"));
   const out=await generate(doc,cloze(doc),true);
   results[lang]=out.length;
   assert.ok(out.length>0);
   for(const i of out){
    assert.ok(supported(i,doc.pages));
    assert.equal(supported({...i,correctIndex:(i.correctIndex+1)%i.options.length},doc.pages),false);
   }
 }
 console.log("LOCKED",JSON.stringify(results));
});
test("one key, two model calls, no remote upload",async t=>{
 const doc=await lesson("dev-en"), item=cloze(doc)[0];
 const before={...process.env};
 Object.assign(process.env,{LLM_API_KEY:"gsk_fake",LLM_MODEL:"author",JUDGE_MODEL:"reviewer"});
 t.after(()=>{process.env=before});
 const calls=[];
 t.mock.method(globalThis,"fetch",async(url,opts)=>{
   calls.push(JSON.parse(opts.body).model);
   const payload=calls.length===1?{items:[item]}:{pass:[true]};
   return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(payload)}}]})};
 });
 assert.equal((await generate(doc,[item],true))[0].review,"reviewer");
 await generate({...doc,demo:false},[item],true);
 assert.deepEqual(calls,["author","reviewer"]);
});