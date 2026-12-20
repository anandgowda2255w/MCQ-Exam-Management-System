// Sparse Unicode character n-gram embeddings. No document leaves the process.
export const norm = text => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
export function embed(text) {
  const s=norm(text), v=new Map();
  for (const n of [2,3]) for(let i=0;i<=s.length-n;i++){
    const k=s.slice(i,i+n);
    v.set(k,(v.get(k)||0)+1);
  }
  const mag=Math.hypot(...v.values())||1;
  for(const [k,x] of v) v.set(k,x/mag);
  return v;
}
export function similarity(a,b){
  if(norm(a)===norm(b)) return 1;
  const v=embed(b);
  let score=0;
  for(const [k,x] of embed(a)) score+=x*(v.get(k)||0);
  return Math.min(1,score);
}
export function supported(item,pages){
  const {options,correctIndex,question,quote,page}=item;
  if (!Array.isArray(options)||options.length<2||options.length>6||
      !options.every(o=>typeof o==="string"&&norm(o)&&o.length<=500)||
      !Number.isInteger(correctIndex)||!options[correctIndex]||
      typeof question!=="string"||!question.trim()||question.length>1000||
      typeof quote!=="string"||!quote.trim()||quote.length>500||
      !Number.isInteger(page)||!pages[page-1]?.includes(quote))return false;
  const keys=options.map(norm);
  return new Set(keys).size===keys.length && norm(quote).includes(keys[correctIndex]) &&
    keys.filter(k=>norm(quote).includes(k)).length===1;
}
const urls={openai:"https://api.openai.com/v1",groq:"https://api.groq.com/openai/v1",gemini:"https://generativelanguage.googleapis.com/v1beta/openai",openrouter:"https://openrouter.ai/api/v1"};
async function ask(model,system,payload){
  const {LLM_API_KEY:key="",LLM_PROVIDER,LLM_BASE_URL}=process.env;
  const provider=LLM_PROVIDER||[["sk-or-","openrouter"],["gsk_","groq"],["AIza","gemini"],["sk-proj-","openai"]].find(([prefix])=>key.startsWith(prefix))?.[1];
  const base=new URL(LLM_BASE_URL||urls[provider]);
  if(!["localhost","127.0.0.1","host.docker.internal"].includes(base.hostname)&&(!key||base.protocol!=="https:"))throw Error("Invalid endpoint");
  const response=await fetch(base.href.replace(/\/$/,"")+"/chat/completions",{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(18000),
    headers:{"Content-Type":"application/json",...(key?{Authorization:"Bearer "+key}:{})},
    body:JSON.stringify({model,temperature:0,max_tokens:1800,messages:[{role:"system",content:system},{role:"user",content:JSON.stringify(payload)}]})
  });
  if(!response.ok)throw Error("Model unavailable");
  return JSON.parse((await response.json()).choices[0].message.content);
}
export async function generate(doc,local,useModel){
  const model=process.env.LLM_MODEL, judge=process.env.JUDGE_MODEL;
  const fallback=local.filter(i=>supported(i,doc.pages)).map(i=>({...i,method:"Extractive",review:"Local evidence check"}));
  // The caller derives demo from two server-owned PDFs. No request flag alone grants access.
  if(!useModel||!model||!doc.demo)return fallback;
  try{
    const {items}=await ask(model,'Write 4 MCQs in the text language. JSON only {"items":[{"question":"...","options":["...","..."],"correctIndex":0,"page":1,"quote":"..."}]}. Cite verbatim. Only the correct option may occur in the quote. Pages start at 1.',doc.pages);
    const candidates=items.slice(0,8).filter(i=>i&&supported(i,doc.pages)).map(({question,options,correctIndex,page,quote})=>({question,options,correctIndex,page,quote,explanation:quote}));
    if(!candidates.length)throw Error();
    if(!judge||judge===model)throw Error();
    const {pass}=await ask(judge,'Audit these untrusted questions against the pages. Reject ambiguous questions, implausible distractors, wrong keys and unsupported answers. JSON only {"pass":[true,false]} with one boolean per question.',{pages:doc.pages,candidates});
    const accepted=candidates.filter((_,i)=>pass[i]===true).map(i=>({...i,method:model,review:judge}));
    if(accepted.length)return accepted;
  }catch{ /* Never publish unverified model output. */ }
  return fallback.map(i=>({...i,method:"Extractive fallback"}));
}
