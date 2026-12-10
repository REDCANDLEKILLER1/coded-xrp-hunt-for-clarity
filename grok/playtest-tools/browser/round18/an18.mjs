import fs from 'fs';
const f = process.argv[2]; const L = JSON.parse(fs.readFileSync(f, 'utf8'));
const M = JSON.parse(fs.readFileSync('/workspace/coded-a1d9245/public/assets/audio/voice-manifest.json', 'utf8')).lines;
const R = L.r18; const plays = (L.Vp || L.V).plays; const out = {};
const base = (s) => (s || '').split('/').pop();
// --- scenes ---
out.scenes = R.scenes.map(s => ({ t0: s.t0, dur: s.t1 ? +(s.t1 - s.t0).toFixed(2) : null, boss: s.bossKey, n: s.n, first: s.first, firstText: s.firstText, ph: s.phase, cutOnOpen: s.prevPlaying.filter(x => /voice/.test(x)).map(base) }));
out.sceneLines = R.lines.map(l => {
  const src = base(M[l.speaker + '|' + l.text]); const p = plays.slice(Math.max(0, l.playIdx - 2)).find(p => base(p.src) === src);
  const full = p && p.how === 'ended'; const cut = p && (p.how === 'cut' || /reject/.test(p.how || ''));
  return { scene: l.sceneId, boss: l.bossKey, idx: l.idx, speaker: l.speaker, src, cause: l.cause, advClock: l.clockAtAdv, clip: p ? +(p.dur ?? 0).toFixed(2) : null, heard: p ? +(p.cur ?? 0).toFixed(2) : null, how: p ? p.how : 'NO-PLAY', startLag: p && p.tp != null ? +(p.tp - l.t0).toFixed(3) : null, faceBeforeVoice: p && p.tp != null && l.firstDraw != null ? l.firstDraw <= p.tp : null, img: l.drawImgOk, text: l.text, verdict: full ? 'FULL' : cut ? 'CUT' : (p ? 'OPEN' : 'NO-PLAY') };
});
out.sceneSummary = { lines: out.sceneLines.length, full: out.sceneLines.filter(x => x.verdict === 'FULL').length, cut: out.sceneLines.filter(x => x.verdict === 'CUT').map(x => `${x.src} ${x.heard}/${x.clip} cause=${x.cause}`), causes: out.sceneLines.reduce((a, x) => (a[x.cause] = (a[x.cause] || 0) + 1, a), {}), talkTaps: R.talkTaps, imgMissing: out.sceneLines.filter(x => x.img === false).length, faceLate: out.sceneLines.filter(x => x.faceBeforeVoice === false).length };
// --- presence ---
out.draws = R.draws; out.wmEvents = R.wmEvents.filter(e => ['down', 'ejected', 'evade', 'strafe'].includes(e.to) || e.from === 'down');
out.deaths = R.wmEvents.filter(e => e.to === 'down').map(e => ({ t: e.t, ph: e.ph, act: e.act, boss: e.boss }));
out.returns = R.wmEvents.filter(e => e.from === 'down').map(e => ({ t: e.t, ph: e.ph, act: e.act }));
out.phaseLog = R.phaseLog.filter(p => ['earth_entry', 'cloud_descent'].includes(p.ph) || ['earth_entry', 'cloud_descent'].includes(R.phaseLog[R.phaseLog.indexOf(p) - 1]?.ph));
out.descent = R.descent;
// --- strafe cadence ---
const st = R.wmEvents.filter(e => e.to === 'strafe'); out.strafe = { n: st.length, times: st.map(e => e.t), gaps: st.slice(1).map((e, i) => +(e.t - st[i].t).toFixed(1)) };
const ev = R.wmEvents.filter(e => e.to === 'evade'); out.evade = { n: ev.length };
// --- hits / mortality ---
out.hits = { n: L.hits.length, dmg: L.hits.reduce((a, h) => a + h.dmg, 0) };
out.repairs = R.repairs; out.shieldRegen = R.shieldRegen.slice(0, 40);
out.modes = L.events.filter(e => e.type === 'mode').map(e => [e.t, e.from, e.to, e.hp]);
out.acts = L.events.filter(e => e.type === 'act').map(e => [e.t, e.act]);
out.boss = L.events.filter(e => e.type === 'boss_start' || e.type === 'boss_end').map(e => [e.t, e.type, e.boss]);
out.bossFirst = R.bossFirst; out.done = L.events.find(e => e.type === 'act' && (e.act === 'boarding'))?.t ?? null;
// --- journal ---
const J = L.journal || []; const cnt = {}; for (const j of J) { const k = j.speaker + '|' + j.text; cnt[k] = (cnt[k] || 0) + 1; }
out.journalN = J.length; out.journalTop = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 30);
// --- in-fight voice ---
const vp = plays.filter(p => /voice/.test(p.src)); out.voice = { plays: vp.length, ended: vp.filter(p => p.how === 'ended').length, cut: vp.filter(p => p.how === 'cut').length, abort: vp.filter(p => /reject/.test(p.how || '')).length };
out.errors = L.errors; out.consoleErr = (L.console || []).filter(m => !['log', 'debug', 'info'].includes(m.type)).map(m => m.type + ':' + m.text.slice(0, 160));
out.freezes = L.events.filter(e => e.type === 'FREEZE').map(e => e.t);
fs.writeFileSync(f.replace(/log(A)?\.json$/, 'analysis18.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ sceneSummary: out.sceneSummary, scenes: out.scenes, draws: out.draws, deaths: out.deaths, returns: out.returns, strafe: out.strafe, evade: out.evade, hits: out.hits, voice: out.voice, done: out.done, acts: out.acts, boss: out.boss, bossFirst: out.bossFirst, errors: out.errors, consoleErr: out.consoleErr }, null, 0));
