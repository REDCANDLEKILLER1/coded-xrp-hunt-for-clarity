import fs from 'fs';
for (const d of process.argv.slice(2)) { const l=JSON.parse(fs.readFileSync(d+'/log.json')); const E=l.events,D=l.dialogue,end=l.samples.at(-1).t;
 const bs=E.filter(e=>e.type==='boss_start').map(e=>e.t), be=E.filter(e=>e.type==='boss_end').map(e=>e.t); const wins=bs.map((s,i)=>[s,be[i]??end]);
 let fightT=0; for(const [a,b] of wins) fightT+=b-a; const outT=end-fightT;
 const ov=(x0,x1,a,b)=>Math.max(0,Math.min(x1,b)-Math.max(x0,a));
 let onIn=0,onOut=0; const bl=D.filter(x=>x.speaker==='boss'); for(const x of bl){ let inn=0; for(const [a,b] of wins) inn+=ov(x.start,x.end,a,b); onIn+=inn; onOut+=(x.end-x.start)-inn; }
 const nOut=bl.filter(x=>!wins.some(([a,b])=>x.start>=a&&x.start<=b)).length, nIn=bl.length-nOut;
 console.log(d.padEnd(34),`fight ${fightT.toFixed(0)}s / out ${outT.toFixed(0)}s | boss lines IN ${nIn} (${(nIn/Math.max(1,fightT)*60).toFixed(1)}/min, on-screen ${(onIn/Math.max(1,fightT)*100).toFixed(0)}%) OUT ${nOut} (${(nOut/Math.max(1,outT)*60).toFixed(1)}/min, on-screen ${(onOut/Math.max(1,outT)*100).toFixed(0)}%)`); }
