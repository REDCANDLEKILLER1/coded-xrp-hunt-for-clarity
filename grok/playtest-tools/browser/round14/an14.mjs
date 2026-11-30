import fs from 'fs';
const f = process.argv[2]; const L = JSON.parse(fs.readFileSync(f, 'utf8'));
const last = L.samples.at(-1);
console.log('file', f, 'samples', L.samples.length, 'last t', last?.t, 'act', last?.act, 'grp', last?.gl, 'hung?', !!L.hungFinal);
console.log('ACTS:'); for (const e of L.events.filter(e => e.type === 'act')) console.log('  ', e.t, e.act, 'idx', e.idx);
console.log('BOSS:'); for (const e of L.events.filter(e => e.type === 'boss_start' || e.type === 'boss_end')) console.log('  ', e.t, e.type, e.boss);
console.log('GRADES:'); for (const e of L.events.filter(e => e.type === 'grade_show' || e.type === 'grade_hide')) console.log('  ', e.t, e.type, e.act ?? '', e.grade ?? '', e.dur ?? '');
const gs = L.groups; console.log('GROUPS (' + gs.length + '):');
for (let i = 0; i < gs.length; i++) { const d = (gs[i + 1]?.t ?? last.t) - gs[i].t; console.log('  ', gs[i].t.toFixed(1).padStart(7), (gs[i].act ?? '').padEnd(20), String(gs[i].n).padStart(2), (gs[i].label ?? '').padEnd(28), 'dur', d.toFixed(1), d > 40 ? ' <== LONG' : ''); }
console.log('FREEZE events', L.events.filter(e => e.type === 'FREEZE').length, 'errors', (L.errors || []).length);
