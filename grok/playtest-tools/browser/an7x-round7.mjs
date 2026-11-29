import fs from 'fs';
const q=(a,p)=>a.length?a.slice().sort((x,y)=>x-y)[Math.floor(p*(a.length-1))]:null;
const f1=v=>v==null?'n/a':(+v).toFixed(1);
for (const d of process.argv.slice(2)) {
  const l = JSON.parse(fs.readFileSync(d + '/log.json')); const E=l.events,S=l.samples,R=l.requests,D=l.dialogue; const end=S.at(-1).t;
  console.log(`\n##### ${d} t=${end}`);
  // strategy mix by decisions + time
  const st=E.filter(e=>e.type==='strategy'); const dec={},tm={}; for(let i=0;i<st.length;i++){const nx=st[i+1]; const dd=(nx?nx.decisions:S.at(-1).dec)-st[i].decisions; const tt=(nx?nx.t:end)-st[i].t; dec[st[i].to]=(dec[st[i].to]||0)+dd; tm[st[i].to]=+((tm[st[i].to]||0)+tt).toFixed(1);}
  const totD=Object.values(dec).reduce((a,b)=>a+b,0)||1; console.log(' strategy mix by decisions:', Object.entries(dec).map(([k,v])=>`${k} ${(v/totD*100).toFixed(0)}%`).join(' '), `(${totD} dec, ${(totD/(end/60)).toFixed(1)}/min)`, '| by time s', JSON.stringify(tm));
  // boss windows
  const bs=E.filter(e=>e.type==='boss_start').map(e=>e.t), be=E.filter(e=>e.type==='boss_end').map(e=>e.t); const wins=bs.map((s,i)=>[s,be[i]??end]);
  const inFight=t=>wins.some(([a,b])=>t>=a&&t<=b+1);
  const bossReq=R.filter(r=>r.speaker==='boss');
  const bossLines=D.filter(x=>x.speaker==='boss');
  console.log(' boss fights:', wins.map(([a,b])=>`${a}-${b}(${(b-a).toFixed(0)}s)`).join(' ')||'none');
  for (const [a,b] of wins) { const ls=bossLines.filter(x=>x.start>=a-0.5&&x.start<=b+1).sort((x,y)=>x.start-y.start); const gaps=ls.slice(1).map((x,i)=>+(x.start-ls[i].start).toFixed(1)); const rq=bossReq.filter(r=>r.t>=a-0.5&&r.t<=b+1);
    const staged=new Set(ls.map(x=>x.text+'@'+x.start)); const lost=rq.filter(r=>!ls.some(x=>x.text===r.text&&x.start>=r.t-0.2&&x.start<=r.t+6));
    console.log(`  fight ${a}-${b}: boss requests ${rq.length} (p0 ${rq.filter(r=>r.pr===0).length} p1 ${rq.filter(r=>r.pr===1).length} p2 ${rq.filter(r=>r.pr===2).length}), staged ${ls.length}, gaps(s) start-to-start ${gaps.join(',')} (min ${Math.min(...gaps)||'-'}), expired/unstaged ${lost.length}: ${lost.map(r=>`${r.t}s p${r.pr} "${r.text.slice(0,24)}"`).join(' | ')}`);
    const waits=rq.filter(r=>r.deferred).map(r=>{const x=ls.find(x=>x.text===r.text&&x.start>=r.t-0.2); return x?+(x.start-r.t).toFixed(1):null}).filter(v=>v!=null); console.log(`   queued-then-staged waits ${waits.join(',')||'none'} (max ${Math.max(0,...waits)})`); }
  // lines eaten outside fights (non-wingman too)
  const out=R.filter(r=>!inFight(r.t)&&r.t<end-8&&r.curText!==r.text); const lostOut=out.filter(r=>!D.some(x=>x.speaker===r.speaker&&x.text===r.text&&x.start>=r.t-0.2&&x.start<=r.t+20));
  console.log(` OUTSIDE fights: requests ${out.length}, never staged within 20s ${lostOut.length}`, lostOut.map(r=>`${r.t}s[${r.speaker}/p${r.pr}] "${r.text.slice(0,30)}"`).join(' | '));
  const inf=R.filter(r=>inFight(r.t)&&r.t<end-8); const lostIn=inf.filter(r=>!D.some(x=>x.speaker===r.speaker&&x.text===r.text&&x.start>=r.t-0.2&&x.start<=r.t+20)); console.log(` IN fights: requests ${inf.length}, unstaged ${lostIn.length}`, lostIn.map(r=>`${r.t}s[${r.speaker}/p${r.pr}] "${r.text.slice(0,30)}"`).join(' | '));
  // taunt expiry anywhere (priority0 boss/wingman requests never staged in a 4.x s window)
  const exp=R.filter(r=>r.pr===0&&r.deferred&&r.t<end-8).filter(r=>!D.some(x=>x.speaker===r.speaker&&x.text===r.text&&x.start>=r.t-0.2&&x.start<=r.t+4.6)); console.log(' deferred p0 requests not staged within 4.6s:', exp.length, exp.map(r=>`${r.t}s[${r.speaker}] fight=${inFight(r.t)} "${r.text.slice(0,26)}"`).join(' | '));
  // quiet window
  const sp=(l.spawns||[]).slice().sort((a,b)=>a.t-b.t); const auth=sp.filter(s=>!s.f&&!s.boss), fill=sp.filter(s=>s.f);
  const land=[]; for(const a of auth){ if(!land.length||a.t-land.at(-1).t>1.0) land.push({t:a.t,k:a.k}); }
  const gapsQ=land.map(la=>{const nx=fill.find(f=>f.t>la.t+0.05); return nx?+(nx.t-la.t).toFixed(2):null}).filter(v=>v!=null);
  console.log(` QUIET: authored landings ${land.length}, filler spawns ${fill.length}; time from landing to next filler spawn p0/p10/p50/p90 ${[0,.1,.5,.9].map(p=>f1(q(gapsQ,p))).join('/')}s; <2.4s violations ${gapsQ.filter(g=>g<2.4).length}`, gapsQ.filter(g=>g<2.4).length?('viol '+gapsQ.filter(g=>g<2.4).join(',')):'');
  // filler share / cap
  const ld=S.filter(x=>x.load!=null&&x.cap!=null); if(ld.length){ const over=ld.filter(x=>x.load>x.cap); const act=S.filter(x=>x.act); const fs_=act.reduce((a,x)=>a+(x.fill||0),0), tot=act.reduce((a,x)=>a+(x.fill||0)+(x.auth||0),0); console.log(` FILLER (data only): filler share of sky ${(fs_/Math.max(1,tot)*100).toFixed(0)}% (filler ${fs_} / sky ${tot} drone-samples); load>cap ${(over.length/ld.length*100).toFixed(0)}% of samples (max load ${Math.max(...ld.map(x=>x.load))}, cap ${Math.min(...ld.map(x=>x.cap))}-${Math.max(...ld.map(x=>x.cap))})`); }
  // acts / Fog Belt group times
  const ac=E.filter(e=>e.type==='act'); console.log(' acts:', ac.map(e=>`${e.act}@${e.t}`).join(' > '));
  const grp=[]; let lastG=null; for(const s of S){ if(s.act==='fog_belt'){ if(s.grp!==lastG){ grp.push({t:s.t,g:s.grp}); lastG=s.grp; } } } console.log(' fog_belt group changes:', grp.map(g=>`g${g.g}@${g.t}`).join(' '));
  // grade
  const gs=E.filter(e=>e.type==='grade_show'), gh=E.filter(e=>e.type==='grade_hide'); console.log(' GRADE shows:', gs.map(e=>`@${e.t} ${e.act} ${e.grade} k${e.kills} x${e.bestMult} hit${e.hits} lived=${e.lived}`).join(' | ')||'none'); console.log(' GRADE hides:', gh.map(e=>`@${e.t} ${e.how} ${e.dur}s ${e.act}`).join(' | ')||'none'); console.log(' RUN GRADE:', JSON.stringify(E.filter(e=>e.type==='run_grade').map(e=>({t:e.t,grade:e.grade,kills:e.kills,x:e.bestMult,hits:e.hits,lived:e.lived}))));
  console.log(' PAYOFF:', E.filter(e=>e.type.startsWith('payoff')).map(e=>`${e.type}@${e.t}${e.dur?'('+e.dur+'s)':''}`).join(' ')||'none');
  const saved=E.filter(e=>e.type==='line'&&/watch my back too|on me\. Thanks|Saved by my own/.test(e.text)); console.log(' SAVE lines in play:', saved.map(e=>e.t).join(',')||'none');
  console.log(' FREEZE flags', E.filter(e=>e.type==='FREEZE').map(e=>`${e.t}`).join(',')||'none', '| errors', (l.errors||[]).length);
}
