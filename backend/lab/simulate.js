import {prob,estimate,choose} from './irt.js';
export function simulate(){
 let seed=225;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const bank=Array.from({length:60},(_,i)=>({_id:String(i),topic:i%4,truth:(i%15-7)*.4}));
 // Independent calibration cohort, with known simulated abilities.
 for(const q of bank){
  let n=0;const group=Array.from({length:400},()=>random()*5-2.5);
  for(const a of group)n+=random()<prob(a,q.truth);
  let lo=-5,hi=5;
  for(let i=0;i<20;i++){
   const mid=(lo+hi)/2;
   if(group.reduce((s,a)=>s+prob(a,mid),0)>n)lo=mid;else hi=mid;
  }
  q.b=(lo+hi)/2;
 }
 const stats={fixed:0,adaptive:0};
 for(let i=0;i<1000;i++){
  const theta=random()*5-2.5, outcomes=bank.map(q=>random()<prob(theta,q.truth));
  for(const mode of Object.keys(stats)){
   const history=[];
   for(let j=0;j<10;j++){
    const q=mode==='fixed'?bank[j*7%60]:choose(bank,history);
    history.push({id:q._id,b:q.b,topic:q.topic,hit:outcomes[q._id]});
   }
   stats[mode]+=(estimate(history).theta-theta)**2;
  }
 }
 return Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,Math.sqrt(v/1000)]));
}
