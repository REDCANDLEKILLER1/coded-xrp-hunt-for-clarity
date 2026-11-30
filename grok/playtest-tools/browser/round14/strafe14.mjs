import fs from 'fs';
for (const f of process.argv.slice(2)) {
  const L = JSON.parse(fs.readFileSync(f, 'utf8')); const S = L.strafe, K = L.kills14 || []; const staged = L.V?.staged || [];
  const dur = L.samples.at(-1).t; const entries = S.filter(s => s.to === 'strafe');
  console.log(f, 'run secs', dur.toFixed(0), 'strafe entries', entries.length, ' per 10 min:', (entries.length / dur * 600).toFixed(1));
  const rows = []; for (const e of entries) { const nxt = S.find(s => s.t > e.t && s.from === 'strafe'); const end = nxt ? nxt.t : e.t + 4.5; const ks = K.filter(k => k.t >= e.t && k.t <= end + 0.5); const line = staged.find(s => s.speaker === 'wingman' && Math.abs(s.t - e.t) < 0.6); const ret = nxt ? staged.find(s => s.speaker === 'wingman' && s.t >= nxt.t - 0.3 && s.t < nxt.t + 1.2) : null; rows.push({ t: e.t, dur: +(end - e.t).toFixed(1), kills: ks.length, wmKills: ks.filter(k => k.wm).length, line: line?.text ?? null, ret: ret?.text ?? null, toMode: nxt?.to }); }
  for (const r of rows) console.log('  ', r.t.toFixed(1), 'dur', r.dur, 'kills', r.kills, 'wm', r.wmKills, '|', r.line, '| ->', r.toMode, '|', r.ret);
  const withLine = rows.filter(r => r.line); let b2b = 0; for (let i = 1; i < withLine.length; i++) if (withLine[i].line === withLine[i - 1].line) b2b++;
  console.log('  total kills in strafes', rows.reduce((a, r) => a + r.kills, 0), 'avg per break-away', (rows.reduce((a, r) => a + r.kills, 0) / Math.max(1, rows.length)).toFixed(1), 'back-to-back repeated break-away lines', b2b);
  const modes = {}; for (const s of S) { const k = (s.from ?? '-') + '>' + s.to; modes[k] = (modes[k] || 0) + 1; } console.log('  transitions', JSON.stringify(modes));
}
