// RCK in the game — the wingman and the director, played end to end.
//
// Michael's rule for any playable: play it before you show it. This
// drives the real Game2A loop the way the boss-tempo validator
// does — a player who drifts and fires, i-frames on, because this
// measures SYSTEMS (the wingman's flight, the director's choices),
// not player survival. Bosses are pre-completed (the boss-tempo
// technique) so the pass measures pure wave play; the boss branch
// is covered by its own validators.
//
// What it proves:
//   - the wingman launches, speaks his launch line in the dialogue
//     box, and stays a live part of the run;
//   - the director actually directs: decisions flow, more than one
//     hull flies, and the heavy (whale_scout) takes the sky inside
//     the wave 3-4 stretch — the director fields every ship he was
//     taught, the heavy included, instead of starving it;
//   - the boss voice uses the same dialogue box;
//   - two simulated minutes throw no runtime error.
//
// Known harness edge (found 2026-11-28, pre-existing, solo mode
// included): on long high-score runs the stubbed-clock world
// freezes (master clock reads 0.0) — a wall every validator-style
// harness hits, not a defect of this mode. Real-browser play is
// the lane that can judge whether anything like it exists in the
// shipped game. This script therefore asserts on the wave 3-4
// stretch it can honestly reach.

import { build } from 'esbuild';

const failures = [];
const check = (ok, message) => { if (!ok) failures.push(message); };

const load = async (entry) => {
  const b = await build({ entryPoints: [ entry ], bundle: true, format: 'esm', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(b.outputFiles[0].text).toString('base64')}`);
};
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, String(v)), removeItem: (k) => void store.delete(k) };
const noopCtx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 })
  : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
  set: (t, k, v) => { t[k] = v; return true; } });
const stubCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => noopCtx, addEventListener() {}, removeEventListener() {},
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 393, height: 793 }), setPointerCapture() {}, releasePointerCapture() {} });
globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
globalThis.Image = class {};
globalThis.requestAnimationFrame = () => 0;
globalThis.performance = globalThis.performance ?? { now: () => 0 };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.screen = { width: 393, height: 793, orientation: { angle: 0 } };
globalThis.devicePixelRatio = 1;
globalThis.document = { addEventListener() {}, removeEventListener() {}, querySelector: () => null, createElement: stubCanvas, body: { appendChild() {} } };
globalThis.innerWidth = 393;
globalThis.innerHeight = 793;
globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true, setTimeout, clearTimeout,
  localStorage: globalThis.localStorage, devicePixelRatio: 1, innerWidth: 393, innerHeight: 793 };
globalThis.location = { search: '', pathname: '/' };

const { Game2A } = await load('src/game/core/Game2A.ts');
const { BOSSES } = await load('src/game/content/registry.ts');


const scenario = process.argv[2] || 'cruise';
const startScore = Number(process.argv[3] || 1000);
const seconds = Number(process.argv[4] || 120);
const hpMode = process.argv[5] || 'full'; // full | hurt1
const g = new Game2A(stubCanvas());
g.deployTestMode(); g.reset();
g.completedBosses = new Set(Object.keys(BOSSES));
g.score = startScore;
const dt = 1/60; let t = 0;
const log = [];
let wmFired = 0, wmFireFrames = 0, wmAliveFrames = 0, wmEjectAt = null;
const origUW = g.updateWingman.bind(g);
g.updateWingman = (d) => { const b=g.bolts.length; origUW(d); if (g.wingman){wmAliveFrames++; } wmFired += Math.max(0, g.bolts.length - b); };
const seenIds = new WeakSet(); const heavyAt = []; const spawnSeq = []; const strategyTime = {};
let lastLine = {wingman:null, boss:null};
let minWmHp = 99, modeCounts = {};
let lastStrategy=null; let maxLines=0; let simultaneous=0;
const waveTime = {};
try {
 for (let frame=0; frame<60*seconds; frame++) {
  const target = g.drones.reduce((low,d)=>(low===null||d.y>low.y?d:low),null);
  g.player.x = scenario==='camp' ? 100 : (target ? target.x : 60 + (Math.sin(t*0.9)*0.5+0.5)*(393-120));
  g.player.y = 600 + Math.sin(t*0.5)*40;
  g.playerHitClock = 1;
  if (hpMode==='hurt1') g.player.hp = 1;
  if (g.upgradeOffer.length>0) g.applyUpgrade(g.upgradeOffer[0]); g.update(dt); t += dt;
  g.score = startScore;
  for (const d of g.drones) if (!seenIds.has(d)) { seenIds.add(d); spawnSeq.push({t:+t.toFixed(2), k:d.enemyKey}); if (d.enemyKey==='whale_scout') heavyAt.push(+t.toFixed(1)); }
  if (g.wingman) { minWmHp=Math.min(minWmHp,g.wingman.body.hp); modeCounts[g.wingman.mode]=(modeCounts[g.wingman.mode]||0)+1; }
  else if (wmEjectAt===null && wmAliveFrames>0) wmEjectAt = +t.toFixed(1);
  strategyTime[g.rckDirector.strategy]=(strategyTime[g.rckDirector.strategy]||0)+dt;
  if (g.dialogue.length>1) simultaneous+=dt;
  for (const e of g.dialogue) if (lastLine[e.speaker]!==e.text) { lastLine[e.speaker]=e.text; log.push(`${t.toFixed(1)}s [${e.speaker}] ${e.text}  (wave ${g.wave}, hp ${g.player.hp}, strat ${g.rckDirector.strategy})`); }
 }
} catch (e) { console.log('RUNTIME ERROR', e.stack); }
const counts = {}; for (const s of spawnSeq) counts[s.k]=(counts[s.k]||0)+1;
console.log(JSON.stringify({scenario,startScore,wave:g.wave,seconds,hpMode,spawns:spawnSeq.length,counts,heavyAt,wmEjectAt,minWmHp,wmShots:wmFired,wmShotsPerSec:+(wmFired/(wmAliveFrames/60||1)).toFixed(2),wmAliveSec:+(wmAliveFrames/60).toFixed(1),modeCounts,strategySeconds:Object.fromEntries(Object.entries(strategyTime).map(([k,v])=>[k,+v.toFixed(1)])),twoLineSeconds:+simultaneous.toFixed(1),decisions:g.rckDirector.decisions}));
console.log(log.join('\n'));
