import fs from 'fs'; const P = JSON.parse(fs.readFileSync('logs14/wingman-pools.json')); const sp = new Set(P.strafe), rp = new Set(P.strafeReturn);
let allEntries = 0, allRet = 0, total10 = 0, secs = 0, b2b = 0, kills = 0, retB2B = 0, noLine = 0, noRet = 0;
const lines = []; 
for (const f of process.argv.slice(2)) {
  const L = JSON.parse(fs.readFileSync(f)); const staged = L.V.staged.filter(s => s.speaker === 'wingman'); const S = L.strafe; secs += L.samples.at(-1).t;
  const entries = S.filter(s => s.to === 'strafe'); let prev = null, prevR = null;
  for (const e of entries) { allEntries++; const cand = staged.filter(s => sp.has(s.text) && s.t >= e.t - 2 && s.t <= e.t + 1.5).sort((a, b) => Math.abs(a.t - e.t) - Math.abs(b.t - e.t))[0]; if (!cand) noLine++; else { lines.push(cand.text); if (prev === cand.text) b2b++; prev = cand.text; }
    const nxt = S.find(s => s.t > e.t && s.from === 'strafe'); if (nxt) { const r = staged.filter(s => rp.has(s.text) && s.t >= nxt.t - 1 && s.t <= nxt.t + 2.5)[0]; if (r) { allRet++; if (prevR === r.text) retB2B++; prevR = r.text; } else noRet++; } }
  console.log(f.split('/')[0], 'entries', entries.length, 'in', L.samples.at(-1).t.toFixed(0), 's');
}
console.log({ allEntries, secs, per10min: +(allEntries / secs * 600).toFixed(2), lineMatched: allEntries - noLine, noLine, returnsSpoken: allRet, noRet, breakAwayLineB2B: b2b, returnLineB2B: retB2B }); console.log(lines);
