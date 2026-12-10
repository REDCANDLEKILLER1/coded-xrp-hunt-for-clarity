import fs from 'fs';
const man = JSON.parse(fs.readFileSync('logs14/manifest-check.json', 'utf8')); const clip = {}; for (const c of man.clips) clip[c.speaker + '|' + c.text] = c;
const bySrc = {}; for (const c of man.clips) bySrc[c.src] = c;
for (const f of process.argv.slice(2)) {
  const L = JSON.parse(fs.readFileSync(f, 'utf8')); const V = L.V; if (!V) { console.log(f, 'no V'); continue; }
  const staged = V.staged; const plays = V.plays;
  const stagedKeys = staged.map(s => s.speaker + '|' + s.text);
  const inMan = stagedKeys.filter(k => clip[k]).length;
  const notInMan = [...new Set(stagedKeys.filter(k => !clip[k]))];
  // map plays to staged line by src
  const rows = staged.map(s => { const c = clip[s.speaker + '|' + s.text]; if (!c) return { ...s, status: 'NO-CLIP' }; const p = plays.filter(p => p.src.endsWith(c.src) && Math.abs(p.t0 - s.t) < 1.5).sort((a, b) => Math.abs(a.t0 - s.t) - Math.abs(b.t0 - s.t))[0]; if (!p) return { ...s, id: c.src, status: 'NOT-PLAYED', clipDur: c.dur }; const played = p.cur ?? null; const frac = p.how === 'ended' ? 1 : (played && c.dur ? played / c.dur : null); return { ...s, id: c.src, clipDur: c.dur, how: p.how, played, frac, status: p.how === 'ended' ? 'HEARD' : (p.how || '').startsWith('reject') || (p.how || '').startsWith('error') ? 'FAIL:' + p.how : (frac !== null && frac < 0.6 ? 'CUT<60%' : (p.how === 'cut' ? 'CUT>=60%' : 'PLAYING?')) }; });
  const cnt = {}; for (const r of rows) cnt[r.status] = (cnt[r.status] || 0) + 1;
  console.log(f, 'staged', staged.length, 'in-manifest', inMan, 'plays', plays.length, JSON.stringify(cnt));
  console.log(' staged-not-in-manifest:', notInMan.length, notInMan.slice(0, 20));
  const bad = rows.filter(r => !['HEARD'].includes(r.status)); for (const r of bad.slice(0, 60)) console.log('  ', r.t, r.speaker, r.status, r.id ?? '', (r.frac != null ? (r.frac * 100).toFixed(0) + '%' : ''), '|', r.text.slice(0, 50));
  console.log(' net non-200:', (L.net || []).filter(n => n.status !== 200 && n.status !== 206 && n.status !== 304).length, 'of', (L.net || []).length);
  const texts = Object.keys(V.texts); const hits = texts.filter(t => man.clips.some(c => t.includes(c.text) || c.text.includes(t))); console.log(' canvas texts>=12ch:', texts.length, 'matching any voiced line:', hits.length, hits.slice(0, 5));
  const uniqHeard = new Set(rows.filter(r => r.status === 'HEARD').map(r => r.id)); console.log(' unique clips heard fully:', uniqHeard.size, 'unique staged', new Set(stagedKeys).size);
  fs.writeFileSync(f.replace(/log(\.partial)?\.json$/, 'voice-rows.json'), JSON.stringify(rows, null, 1));
}
