import fs from 'fs';
const files = { 'baseline 5c415ac (no director)': '/workspace/coded-xrp-hunt-for-clarity/grok/playtest-logs/round6-BASELINE-5c415ac-campaign-cruise.json', 'round6 ffbfc2c': 'out6-campaign-cruise-1280x800/log.json', 'round7 e522be8': 'out7-campaign-cruise-1280x800/log.json', 'round8 ebf750e': 'out8b-campaign-cruise-1280x800/log.json' };
for (const [k, f] of Object.entries(files)) { const l = JSON.parse(fs.readFileSync(f)); const S = l.samples; const E = l.events;
  const acts = {}; const ac = E.filter(e => e.type === 'act'); const gradeT = E.filter(e=>e.type==='grade_show').map(e=>e.t);
  const fb = S.filter(s => s.act === 'fog_belt'); if (!fb.length) { console.log(k, 'no fog belt'); continue; }
  const t0 = fb[0].t; const out = []; let last = null; for (const s of fb) if (s.grp !== last) { out.push([+(s.t - t0).toFixed(1), s.grp]); last = s.grp; }
  const orb = ac.find(e=>e.act==='fog_belt')?.t, nextA = ac.find(e=>e.act==='regulatory_behemoth')?.t;
  console.log(k.padEnd(30), 'orbital→fog @', orb, '| fog belt last sample', fb.at(-1).t, 'dur', (fb.at(-1).t - t0).toFixed(0), 's | groups', out.length, '|', out.map(([t, g]) => `g${g}@${t}`).join(' '));
  const gaps = out.slice(1).map((o, i) => +(o[0] - out[i][0]).toFixed(1)); console.log('   inter-group gap s: mean', (gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1), 'min', Math.min(...gaps), 'max', Math.max(...gaps)); }
