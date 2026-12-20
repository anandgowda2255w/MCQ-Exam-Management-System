// Rasch (1PL) responses with a standard normal ability prior.
export const prob=(theta,b)=>1/(1+Math.exp(b-theta));
export const difficulty=q=>q.b??({easy:-1.4,medium:0,hard:1.4}[q.severity]??0);
export function estimate(history){
  let theta=0, info=1;
  for(let i=0;i<10;i++){
    let gradient=-theta;
    info=1;
    for(const {b,hit} of history){
      const p=prob(theta,b);
      gradient+=Number(hit)-p;
      info+=p*(1-p);
    }
    theta=Math.max(-4,Math.min(4,theta+gradient/info));
  }
  return {theta,se:1/Math.sqrt(info)};
}
export function choose(bank,history){
  const {theta}=estimate(history);
  const seen=new Set(history.map(h=>h.id));
  const topics=new Set(history.map(h=>h.topic));
  const remaining=bank.filter(q=>!seen.has(String(q._id)));
  const fresh=remaining.filter(q=>!topics.has(q.topic));
  return (fresh.length?fresh:remaining).sort((a,b)=>Math.abs(difficulty(a)-theta)-Math.abs(difficulty(b)-theta))[0];
}
