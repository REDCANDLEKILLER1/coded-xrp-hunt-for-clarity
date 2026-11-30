import fs from 'fs';
for (const f of process.argv.slice(2)) {
  const L = JSON.parse(fs.readFileSync(f, 'utf8')); const T = L.samples.at(-1).t;
  const types = {}; for (const e of L.events) types[e.type] = (types[e.type] || 0) + 1;
  console.log('==', f, 'T', T, 'keys', Object.keys(L).join(','));
  console.log(' event types', JSON.stringify(types));
  const H = L.hits || []; const real = H.filter(h => h.hp1 < h.hp0 || h.sh1 < h.sh0);
  const hullLost = H.reduce((a, h) => a + Math.max(0, h.hp0 - h.hp1), 0); const shLost = H.reduce((a, h) => a + Math.max(0, (h.sh0||0) - (h.sh1||0)), 0);
  console.log(' damagePlayer calls', H.length, 'per min', (H.length / T * 60).toFixed(2), 'that cost hull/shield', real.length, 'hull lost', hullLost.toFixed(2), 'per min', (hullLost / T * 60).toFixed(2), 'shield lost', shLost.toFixed(2), 'iframe-blocked', H.filter(h => h.ic0 > 0).length);
  const byAct = {}; for (const h of H) { const a = byAct[h.act] ||= { calls: 0, hull: 0 }; a.calls++; a.hull += Math.max(0, h.hp0 - h.hp1); } console.log(' hits by act', JSON.stringify(byAct));
  console.log(' beacons', JSON.stringify(L.beacons || []));
  for (const e of L.events.filter(e => /over|death|dead|restart|retry|checkpoint|FREEZE|beacon|heal|pickup/i.test(e.type))) console.log('  ev', e.t, e.type, e.mode, 'hp', e.hp, JSON.stringify(e).slice(0, 160));
  console.log(' errors', JSON.stringify(L.errors || []).slice(0, 300), 'console', JSON.stringify(L.console || L.consoleMsgs || '').slice(0, 400));
}
