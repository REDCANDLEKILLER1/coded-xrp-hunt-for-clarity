import fs from 'fs';
const dir = process.argv[2]; const l = JSON.parse(fs.readFileSync(dir + '/log.json'));
const E = l.events;
const fmt = e => `${e.t}s ${e.type} ${e.to ?? e.text ?? e.n ?? e.kind ?? e.boss ?? ''} [w${e.wave} sc${e.score} hp${e.hp} ${e.mode}]${e.whp!==undefined?' whp'+e.whp:''}`;
console.log('== ', dir);
console.log('errors', l.errors);
console.log('console non-log:', l.console.filter(m => !['log','debug','info'].includes(m.type)).map(m=>m.type+': '+m.text.slice(0,300)));
console.log('maxWave', Math.max(...l.samples.map(s => s.wave)), 'final', JSON.stringify(l.samples.at(-1)));
const wh = E.filter(e => e.type === 'whale'); console.log('whales', wh.length, 'first', wh[0] && fmt(wh[0]), 'times', wh.map(e=>e.t+'(w'+e.wave+')').join(' '));
console.log('KEY EVENTS:\n' + E.filter(e => !['wingman','strategy','whale','line','bomb'].includes(e.type) || (e.type==='wingman' && ['evade','ejected','none'].includes(e.to))).map(fmt).join('\n'));
// strategy timeline durations
const st = E.filter(e => e.type === 'strategy'); const dur = {}; for (let i = 0; i < st.length; i++) { const end = st[i+1]?.t ?? l.samples.at(-1).t; dur[st[i].to] = +((dur[st[i].to] || 0) + end - st[i].t).toFixed(1); }
console.log('strategy seconds', JSON.stringify(dur), 'changes', st.length);
console.log('strategy timeline (compressed):', st.map(e => `${Math.round(e.t)}:${e.to[0]}`).join(' ').slice(0, 900));
const wmCover = l.samples.filter(s => s.wm === 'cover').length, wmAll = l.samples.filter(s => s.wm !== 'none' && s.wm !== 'ejected').length; console.log('wingman samples alive', wmAll, 'cover', wmCover, 'evade', l.samples.filter(s=>s.wm==='evade').length);
const overlap = l.samples.filter(s => s.wx !== null && Math.abs(s.wx) < 30 && Math.abs(s.wy) < 30).length; console.log('wingman within 30px of player (samples)', overlap);
console.log('DIALOGUE:'); for (const d of l.dialogue) console.log(`  ${d.start}s→${d.end}s (${d.dur}s) w${d.wave} [${d.speaker}] ${d.text}`);
