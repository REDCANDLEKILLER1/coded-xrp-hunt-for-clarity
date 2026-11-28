import fs from 'fs';
for (const d of process.argv.slice(2)) {
  const l = JSON.parse(fs.readFileSync(d + '/log.json')); const E = l.events, S = l.samples;
  const inv = E.find(e=>e.type==='invuln_off')?.t ?? 1e9;
  const waves = E.filter(e=>e.type==='wave'); const jumps = waves.filter(e=>e.to-e.from>=2).map(e=>`${e.from}->${e.to}@${e.t}`);
  const flips = waves.filter(e=>e.to<e.from).length;
  const wh = E.filter(e=>e.type==='whale'); const firstWhale = wh[0];
  const st = E.filter(e=>e.type==='strategy'); const dur={}; for (let i=0;i<st.length;i++){const end=st[i+1]?.t ?? S.at(-1).t; dur[st[i].to]=+((dur[st[i].to]||0)+end-st[i].t).toFixed(1);}
  const ej = E.filter(e=>e.type==='wingman'&&e.to==='ejected').map(e=>e.t);
  const firstEv = E.find(e=>e.type==='wingman'&&e.to==='evade')?.t;
  const evadeEnters = E.filter(e=>e.type==='wingman'&&e.to==='evade').length;
  const back = l.dialogue.filter(x=>/Back on the wing/.test(x.text)).length;
  const alive = S.filter(s=>s.wm&&!['none','ejected'].includes(s.wm)); const ev = alive.filter(s=>s.wm==='evade').length, cv = alive.filter(s=>s.wm==='cover').length;
  const near = alive.filter(s=>s.wx!==null && Math.abs(s.wx)<30 && Math.abs(s.wy)<30).length;
  const bossLines = l.dialogue.filter(x=>x.speaker==='boss'); const minDur = Math.min(...bossLines.map(x=>x.dur));
  const deaths = E.filter(e=>e.type==='mode'&&e.to==='results'); const tt = E.filter(e=>e.type==='restart_pressed').length;
  const bossStarts = E.filter(e=>e.type==='boss_start').map(e=>e.boss+'@'+e.t);
  const mercyLines = l.dialogue.filter(x=>/flying hurt|Easy, fleet/.test(x.text)).length;
  const heavyLines = l.dialogue.filter(x=>/One heavy|Feint\?/.test(x.text)).map(x=>`w${x.wave}`);
  const wave12 = E.filter(e=>e.type==='whale'&&e.wave<=4).length;
  console.log(`\n=== ${d}\n maxWave ${Math.max(...S.map(s=>s.wave))} lastT ${S.at(-1).t} | whales ${wh.length} first ${firstWhale?.t}s(w${firstWhale?.wave}) in-waves<=4: ${wave12} | strategy s ${JSON.stringify(dur)} mercyLines ${mercyLines}`);
  console.log(` wave jumps>=2: ${jumps.join(' ')||'none'} | wave backward flips ${flips} | bosses ${bossStarts.join(' ')}`);
  console.log(` wingman: first evade ${firstEv}s, evade entries ${evadeEnters}, 'Back on the wing' lines ${back}, ejected at ${ej.join(',')||'never'} | alive samples ${alive.length}: cover ${cv} evade ${ev} withinPlayer30px ${near}`);
  console.log(` boss-voice lines ${bossLines.length}, min on-screen ${minDur}s, wingman+boss simultaneous? | heavy-lines at waves ${heavyLines.join(',')||'-'}`);
  console.log(` deaths ${deaths.length} restarts ${tt} | errors ${(l.errors||[]).length} FREEZE ${E.filter(e=>e.type==='FREEZE').length} | console warn/err ${l.console.filter(m=>['warning','error','pageerror'].includes(m.type)).length}`);
  console.log(' time-to-death after restart:', deaths.map((x,i)=>{const r=E.filter(e=>e.type==='mode'&&e.to==='play'); return null}).filter(Boolean).join(''));
}
