import fs from 'fs';
const q=(a,p)=>a.length?a.slice().sort((x,y)=>x-y)[Math.floor(p*(a.length-1))]:null;
for (const d of process.argv.slice(2)) {
  const l = JSON.parse(fs.readFileSync(d + '/log.json')); const E = l.events, S = l.samples, K = l.kills;
  const end = S.at(-1).t; console.log(`\n=== ${d} (t=${end}) maxWave ${Math.max(...S.map(s=>s.wave))} errors ${(l.errors||[]).length} FREEZE ${E.filter(e=>e.type==='FREEZE').length} console warn/err ${l.console.filter(m=>['warning','error','pageerror'].includes(m.type)).length}`);
  const waves=E.filter(e=>e.type==='wave'); console.log(' waves:', waves.map(e=>`${e.from}>${e.to}@${e.t}`).join(' '));
  console.log(' bosses:', E.filter(e=>e.type==='boss_start'||e.type==='boss_end').map(e=>e.type[5]+':'+(e.boss||'')+'@'+e.t).join(' '));
  // chain
  const gaps = K.map(k=>k.gap).filter(g=>g!==null); const gapsW = gaps.filter(g=>g<30);
  const best = Math.max(...K.map(k=>k.mult)), maxCount = Math.max(...K.map(k=>k.count));
  const breaks = []; let run=0; for (let i=0;i<K.length;i++){ if (K[i].gap===null || K[i].gap>2.5) { if (run>0) breaks.push(run); run=1; } else run++; } if(run) breaks.push(run);
  console.log(` kills ${K.length} (${(K.length/end*60).toFixed(1)}/min) | gap p10/p50/p75/p90 ${[.1,.5,.75,.9].map(p=>q(gapsW,p)).join('/')} | within 2.5s window: ${(gaps.filter(g=>g<=2.5).length/gaps.length*100).toFixed(0)}% | chain length (kills) median ${q(breaks,.5)} p90 ${q(breaks,.9)} max ${Math.max(...breaks)} | best mult x${best}`);
  console.log(' chains >=6 kills (x3):', breaks.filter(b=>b>=6).length, ' >=12 (x5):', breaks.filter(b=>b>=12).length, ' >=21 (x8):', breaks.filter(b=>b>=21).length, ' >=27 (x10):', breaks.filter(b=>b>=27).length, ' mult>=5 reached:', K.filter(k=>k.mult>=5).length?'yes':'no');
  const first = K.find(k=>k.mult>1); const first5=K.find(k=>k.mult>=5); console.log(` first x2 @${first?.t} first x5 @${first5?.t}`);
  const score = S.at(-1).score; const base = K.reduce((a,k)=>a+k.base,0), paid=K.reduce((a,k)=>a+k.paid,0); console.log(` kill base sum ${base}, paid ${paid} (x${(paid/base).toFixed(2)} avg), final score ${score}`);
  // dialogue requests collisions
  const R = l.requests; const chainReqs = R.filter(r=>/^x3|^x5|cocky|x10|Momentum/.test(r.text));
  console.log(' chain-line requests:', chainReqs.map(r=>`${r.t}s [${r.speaker}] "${r.text.slice(0,32)}" deferred=${r.deferred} cur="${(r.curText||'').slice(0,28)}"`).join(' | ')||'none');
  const shownChain = l.dialogue.filter(x=>/^x3|^x5|cocky|x10|Momentum/.test(x.text)); console.log(' chain-line shown:', shownChain.map(x=>`${x.start}→${x.end} (${x.dur}s)`).join(' ')||'none');
  console.log(' deferred requests', R.filter(r=>r.deferred).length, 'of', R.length, '; lines requested but never shown:', (()=>{const shown=new Set(l.dialogue.map(x=>x.text)); return R.filter(r=>!shown.has(r.text)).map(r=>r.text.slice(0,30)).join(' / ')||'none';})());
  // wingman
  const wm = E.filter(e=>e.type==='wingman'); const alive = S.filter(s=>s.wm&&!['none','ejected'].includes(s.wm)); const ev=alive.filter(s=>s.wm==='evade').length, cv=alive.filter(s=>s.wm==='cover').length, fm=alive.filter(s=>s.wm==='formation').length;
  const enters = wm.filter(e=>e.to==='evade'); const returns = []; for (let i=0;i<wm.length;i++) if (wm[i].to==='evade') { const r=wm.slice(i+1).find(e=>e.to!=='evade'); if (r) returns.push(+(r.t-wm[i].t).toFixed(1)); }
  const entersT = enters.map(e=>e.t); const intervals = entersT.slice(1).map((t,i)=>+(t-entersT[i]).toFixed(1));
  console.log(` wingman alive samples ${alive.length}: formation ${fm} cover ${cv} evade ${ev} => evade share ${(ev/alive.length*100).toFixed(1)}% | retreats ${enters.length} (${(enters.length/(alive.length/2/60)).toFixed(1)}/min) retreat duration median ${q(returns,.5)}s p90 ${q(returns,.9)}s | time between retreats median ${q(intervals,.5)}s min ${Math.min(...intervals)} | ejected ${wm.filter(e=>e.to==='ejected').map(e=>e.t).join(',')||'never'}`);
  const form = S.filter(s=>s.wm==='formation'&&s.wx!==null).map(s=>s.wx); const near=S.filter(s=>s.wm&&!['none','ejected'].includes(s.wm)&&s.wx!==null&&Math.abs(s.wx)<30&&Math.abs(s.wy)<30).length;
  console.log(` formation offset wx p10/p50/p90 ${[.1,.5,.9].map(p=>q(form,p)).join('/')} | within30px: formation-only ${(S.filter(s=>s.wm==='formation'&&s.wx!==null&&Math.abs(s.wx)<30&&Math.abs(s.wy)<30).length/form.length*100).toFixed(0)}%, all alive ${(near/alive.length*100).toFixed(0)}%`);
  const backLines = l.dialogue.filter(x=>/Back on the wing/.test(x.text)).length, backReq = R.filter(r=>/Back on the wing/.test(r.text)).length;
  console.log(` 'Back on the wing': requested ${backReq}, shown ${backLines} (returns ${returns.length})`);
  const wb = l.wmBolts; const burstSec = l.bursts.reduce((a,b)=>a+(b.end-b.start),0); const normSec = alive.length/2 - burstSec;
  console.log(` wingman bolts: burst ${wb.burst} over ${burstSec.toFixed(1)}s (${(wb.burst/Math.max(0.1,burstSec)).toFixed(1)}/s), normal ${wb.normal} over ${normSec.toFixed(0)}s (${(wb.normal/normSec).toFixed(2)}/s); bursts ${l.bursts.length}`);
  const kb = K.filter(k=>k.burst).length; console.log(` kills during burst windows ${kb} in ${burstSec.toFixed(1)}s (${(kb/Math.max(0.1,burstSec)).toFixed(2)}/s) vs overall ${(K.length/end).toFixed(2)}/s`);
  console.log(' grace: first hostile shot', E.find(e=>e.type==='first_hostile_shot')?.runClock, 'graceHostile', l.graceHostile, '| guns-live line', JSON.stringify(l.dialogue.filter(x=>/Guns are live/.test(x.text)).map(x=>[x.start,x.dur])));
  const whales = E.filter(e=>e.type==='whale'); console.log(` whales ${whales.length} first ${whales[0]?.t}s (w${whales[0]?.wave}) in waves<=4: ${whales.filter(e=>e.wave<=4).length}`);
  const st=E.filter(e=>e.type==='strategy'); const dur={}; for(let i=0;i<st.length;i++){const e2=st[i+1]?.t??end; dur[st[i].to]=+((dur[st[i].to]||0)+e2-st[i].t).toFixed(1);} console.log(' strategy s', JSON.stringify(dur));
  { const endT=S.at(-1).t; const lost=R.filter(r=>r.t<endT-8 && r.curText!==r.text && !E.some(x=>x.type==='line'&&x.speaker===r.speaker&&x.text===r.text&&x.t>=r.t-0.2&&x.t<=r.t+14)); const byP={}; R.forEach(r=>byP[r.pr]=(byP[r.pr]||0)+1);
  console.log(' LINES requested',R.length,'by priority',JSON.stringify(byP),'| deferred',R.filter(r=>r.deferred).length,'| LOST beats+taunts (never staged within 14s, excl. last 8s and same-text refresh):',lost.length, lost.map(r=>`${r.t}s[${r.speaker}/p${r.pr}] ${r.text.slice(0,28)}`).join(' ; '), '| shedSuspect', R.filter(r=>r.shedSuspect).length);
  const waits=R.filter(r=>r.deferred).map(r=>{const x=l.dialogue.find(x=>x.speaker===r.speaker&&x.text===r.text&&x.start>=r.t-0.2); return x?+(x.start-r.t).toFixed(2):null;}).filter(v=>v!==null); console.log(' queue wait (s) p50/p90/max', q(waits,.5), q(waits,.9), Math.max(...waits,0));
  const gl=E.filter(e=>e.type==='gloat'); console.log(' gloat events', gl.map(e=>e.t).join(','), '| milestone events', E.filter(e=>e.type==='milestone').map(e=>'x'+e.mult+'@'+e.t).join(' ')); console.log(' chain breaks (count>=3)', l.breaks.map(b=>`${b.t}:x${b.mult}`).join(' ')); }
  console.log(' base vs score at wave steps:', E.filter(e=>e.type==='wave').map(e=>{const s2=S.find(s=>s.t>=e.t); return `w${e.to}@${e.t} base${s2?.base} paid${s2?.score}`}).join(' | '));

  { const p2=R.filter(r=>r.pr===2); console.log(' PRIORITY-2 requests:', p2.map(r=>{const x=E.find(e=>e.type==='line'&&e.speaker===r.speaker&&e.text===r.text&&e.t>=r.t-0.1); return `${r.t}s "${r.text.slice(0,18)}" curText="${(r.curText||'').slice(0,18)}" age=${r.curAge} shownAfter=${x?(x.t-r.t).toFixed(2):'never'}s`}).join(' | ')||'none');
    const w=E.find(e=>e.type==='line'&&/Guns are live/.test(e.text)); const fh=E.find(e=>e.type==='first_hostile_shot'); console.log(' warning shown @', w?.t, 'first hostile @', fh?.t, 'LEAD', (w&&fh)?(fh.t-w.t).toFixed(2):null, 's');
    const ac=E.filter(e=>e.type==='act'); console.log(' acts:', ac.map(e=>`${e.act}@${e.t}(fill${e.fill}/auth${e.auth})`).join(' > ')||'none'); console.log(' recalls:', E.filter(e=>e.type==='recall').map(e=>`${e.act}@${e.t} fleeing${e.fleeing}/${e.total}`).join(' | ')||'none');
    const dec=S.at(-1).dec; console.log(` director decisions ${dec} (${(dec/(end/60)).toFixed(1)}/min)`);
    const ld=S.filter(x=>x.load!=null&&x.cap!=null); if(ld.length){ const over=ld.filter(x=>x.load>x.cap).length; console.log(` arena load/cap: max load ${Math.max(...ld.map(x=>x.load))} cap range ${Math.min(...ld.map(x=>x.cap))}-${Math.max(...ld.map(x=>x.cap))} | samples over cap ${over}/${ld.length} | max drones ${Math.max(...S.map(x=>x.drones))} | filler share of drones ${(S.reduce((a,x)=>a+(x.fill||0),0)/Math.max(1,S.reduce((a,x)=>a+x.drones,0))*100).toFixed(0)}%`);
      const byAct={}; S.forEach(x=>{ if(!x.act) return; (byAct[x.act] ||= {n:0,fill:0,auth:0,dr:0,empty:0}); const b=byAct[x.act]; b.n++; b.fill+=x.fill||0; b.auth+=x.auth||0; b.dr+=x.drones; if(x.drones===0) b.empty++; }); console.log(' per-act (samples@0.5s): '+Object.entries(byAct).map(([k,b])=>`${k}: ${b.n/2}s avg drones ${(b.dr/b.n).toFixed(1)} (auth ${(b.auth/b.n).toFixed(1)} filler ${(b.fill/b.n).toFixed(1)}) empty-sky ${(b.empty/b.n*100).toFixed(0)}%`).join(' || ')); }
  }
  console.log(' deaths', E.filter(e=>e.type==='mode'&&e.to==='results').length, 'restarts', E.filter(e=>e.type==='restart_pressed').length);
  console.log(' two-line overlap: time with both speakers up', (S.length?0:0));
}
