import {useCallback,useEffect,useState} from 'react';
import {request} from '../lib/api';
import {useData} from '../context/DataContext';

interface Draft {
 _id:string; exact:boolean; risk:number;
 source:{file:string;page:number;quote:string};
 item:{question:string;options:string[];correctIndex:number;method:string;review:string}
}
export default function Studio(){
 const [rows,setRows]=useState<Draft[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [useModel,setUseModel]=useState(false);
 const {refreshData}=useData();
 const reload=useCallback(async()=>setRows(await request<Draft[]>('GET','/studio')),[]);
 useEffect(()=>{reload().catch(e=>setError(e.message))},[reload]);
 async function run(job:()=>Promise<unknown>){
  setBusy(true);setError('');
  try{ await job();await reload();await refreshData() }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 function create(name:string,pdf?:string){
  return request('POST','/studio',{name,pdf,useModel:!pdf&&useModel})
 }
 async function upload(file:File){
  if(file.size>3000000)throw Error('Maximum PDF size is 3 MB');
  const value=await new Promise<string>((resolve,reject)=>{
   const reader=new FileReader();
   reader.onerror=()=>reject(Error('Cannot read file'));
   reader.onload=()=>resolve(String(reader.result).split(',')[1]);
   reader.readAsDataURL(file);
  });
  await create(file.name,value)
 }
 return <details className="studio">
  <summary>PDF question studio · 出題レビュー ({rows.length})</summary>
  <p>Extract text locally · 3 MB / 30 pages · Review each source before adding it to your bank.</p>
  <div className="lab-actions">
   <button className="btn btn-primary" disabled={busy} onClick={()=>run(()=>create('dev-ja'))}>日本語サンプル</button>
   <button className="btn btn-outline" disabled={busy} onClick={()=>run(()=>create('dev-en'))}>English sample</button>
   <input aria-label="Text PDF" type="file" accept="application/pdf" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)run(()=>upload(file));e.target.value=''}}/>
  </div>
  <label><input type="checkbox" checked={useModel} onChange={e=>setUseModel(e.target.checked)}/> Use configured generator and judge for synthetic samples only · provider fees may apply</label>
  {busy&&<p role="status">Processing…</p>}{error&&<p role="alert">{error}</p>}
  <div className="drafts">{rows.map(({_id,item,source,exact,risk})=><article key={_id}>
   <small>{source.file} · p.{source.page} · {item.method}</small>
   <h3>{item.question}</h3>
   {item.options.map((o,i)=><span key={i} className={i===item.correctIndex?'key-opt':'opt'}>{i===item.correctIndex?'✓ ':''}{o}</span>)}
   <blockquote>{source.quote}</blockquote>
   <small>{item.review} · Similarity {Math.round(100*risk)}%</small>
   {risk>=.72&&<p>{exact?'Exact match after normalization · 重複':'Possible duplicate · 類似問題を確認'}</p>}
   <div className="lab-actions">
    <button className="btn btn-primary" disabled={busy} onClick={()=>{
     if(risk>=.72&&!window.confirm('Add this similar question anyway?'))return;
     run(()=>request('POST','/studio/'+_id+'/approve',{confirmDuplicate:true}))
    }}>Approve</button>
    <button className="btn btn-outline" disabled={busy} onClick={()=>run(()=>request('DELETE','/studio/'+_id))}>Discard</button>
   </div>
  </article>)}</div>
 </details>
}