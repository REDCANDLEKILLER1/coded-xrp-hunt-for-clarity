import fs from 'fs';
const q=(a,p)=>a.length?a.slice().sort((x,y)=>x-y)[Math.floor(p*(a.length-1))]:null;
for (const d of process.argv.slice(2)) { const l=JSON.parse(fs.readFileSync(d+'/log.json')); const E=l.events,D=l.dialogue,R=l.requests,S=l.samples,end=S.at(-1).t;
 const bs=E.filter(e=>e.type==='boss_start').map(e=>e.t), be=E.filter(e=>e.type==='boss_end').map(e=>e.t); const wins=bs.map((s,i)=>[s,be[i]??end]); const inF=t=>wins.some(([a,b])=>t>=a&&t<=b);
 const staged=(r)=>D.some(x=>x.speaker===r.speaker&&x.text===r.text&&x.start>=r.t-0.2&&x.start<=r.t+20);
 const rep=(label,f)=>{ const rq=R.filter(r=>r.speaker==='boss'&&f(r.t)&&r.t<end-20); const drop=rq.filter(r=>!staged(r)&&r.curText!==r.text); const bl=D.filter(x=>x.speaker==='boss'&&f(x.start)).sort((a,b)=>a.start-b.start); const gaps=bl.slice(1).map((x,i)=>+(x.start-bl[i].start).toFixed(1)); const g8=gaps.filter(g=>g<8);
  console.log(`  ${label}: boss requests ${rq.length}, dropped(never staged) ${drop.length}, lines staged ${bl.length}; start-to-start gaps p10/p50/p90 ${[.1,.5,.9].map(p=>q(gaps,p)).join('/')} min ${gaps.length?Math.min(...gaps):'-'}; gaps<8s ${g8.length} of ${gaps.length}; max boss queue depth seen in requests q1=${Math.max(0,...R.filter(r=>r.speaker==='boss'&&f(r.t)).map(r=>r.q1??0))}`); };
 console.log('##',d,`t=${end}`); rep('OUTSIDE fights',t=>!inF(t)); rep('IN fights',inF);
 // priority-0 only gaps outside fights
 const bl0=D.filter(x=>x.speaker==='boss'&&!inF(x.start)&&R.some(r=>r.speaker==='boss'&&r.pr===0&&r.text===x.text&&Math.abs(r.t-x.start)<7)).sort((a,b)=>a.start-b.start); const g0=bl0.slice(1).map((x,i)=>+(x.start-bl0[i].start).toFixed(1)); console.log(`  OUTSIDE decision(p0) lines ${bl0.length}, gaps p10/p50/p90 ${[.1,.5,.9].map(p=>q(g0,p)).join('/')} min ${g0.length?Math.min(...g0):'-'}`);
 const wq=Math.max(0,...R.filter(r=>r.speaker==='wingman').map(r=>r.q0??0)); const wdrop=R.filter(r=>r.speaker==='wingman'&&r.t<end-20&&!staged(r)&&r.curText!==r.text); console.log(`  wingman: requests ${R.filter(r=>r.speaker==='wingman').length}, dropped ${wdrop.length}: ${wdrop.map(r=>r.t+'s p'+r.pr+' '+r.text.slice(0,22)).join(' | ')}; max queue depth ${wq}`); }
