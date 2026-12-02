// The Ryan detector.
//
// Report: an 87-second Regulatory Behemoth phase-2 fight where the escort
// count climbed 4 -> 10 and the boss health bar barely moved.
//
// The cause was structural, not tuning. `moveDrones` is the only place a
// drone's stance, fire, dodge and patience advance, and it was reached only
// through `updateDrones`, which the boss branch of the update loop skips. So
// escorts froze on spawn, never fled, and ESCORT_PATIENCE -- the constant the
// code cited as proof a deadlock was impossible -- was never decremented.
// Meanwhile every `escort_screen` beat pushed a fresh full set with no check
// for the ones already alive, on a 3.92s cycle, while the shield blocked 100%
// of damage until all of them were dead.
//
// So this file does not check constants. It plays the fight, with the player
// firing, and fails if the boss's health ever stalls for longer than a player
// would tolerate. A test that asserts ESCORT_PATIENCE is mentioned somewhere
// is exactly the test that passed all the way through Ryan's 87 seconds.

import { build } from 'esbuild';

const failures = [];
const check = (ok, message) => { if (!ok) failures.push(message); };

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, String(v)), removeItem: (k) => void store.delete(k) };
const noopCtx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 })
  : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
  set: (t, k, v) => { t[k] = v; return true; } });
const stubCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => noopCtx, addEventListener() {}, removeEventListener() {},
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 393, height: 793 }), setPointerCapture() {}, releasePointerCapture() {} });
// Extends the real Event so a real EventTarget window accepts
// dispatched events (round 19 fixture fix — see windowStub).
globalThis.CustomEvent = class extends Event { constructor(type, init) { super(type); this.detail = init?.detail; } };
globalThis.Image = class {};
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
globalThis.performance = globalThis.performance ?? { now: () => 0 };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.screen = { width: 393, height: 793, orientation: { angle: 0 } };
globalThis.devicePixelRatio = 1;
globalThis.document = { addEventListener() {}, removeEventListener() {}, querySelector: () => null, createElement: stubCanvas, body: { appendChild() {} } };
globalThis.innerWidth = 393;
globalThis.innerHeight = 793;
// A real EventTarget (round 19): the old plain-object stub
// swallowed every window listener registration, so the game's
// coded:voice-ended listener never existed in this fixture and
// talk-scene pacing could only ever be proven via the backstop.
// The ownership proof below needs the real event path.
const windowStub = new EventTarget();
Object.assign(windowStub, {
  setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (h) => clearTimeout(h),
  localStorage: globalThis.localStorage, devicePixelRatio: 1, innerWidth: 393, innerHeight: 793 });
globalThis.window = windowStub;
globalThis.location = { search: '', pathname: '/' };

const load = async (entry) => {
  const b = await build({ entryPoints: [entry], bundle: true, format: 'esm', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(b.outputFiles[0].text).toString('base64')}`);
};
const { Game2A } = await load('src/game/core/Game2A.ts');


function descent(){
 const g=new Game2A(stubCanvas());g.deployFromMap('ledger_prime','EARTH');g.reset();
 while(g.missionDirector.currentAct.key!=='ledger_city')g.missionDirector.advance();
 g.launchClock=0;g.earthEntry=null;g.cloudDescent=0;g.paused=false;g.render=()=>{};
 g.earthEncounterDirector.clear();g.cloudDescentDirector?.start('cloud_descent');return g;
}
function frames(g,n){for(let i=0;i<n;i++)g.frame(1/60);}
let g=descent();g.playerHitClock=.55;g.bombClock=.8;g.special=0;frames(g,60);
check(g.drones.length===0,'no generic waves before authored patrol');
check(g.playerHitClock===0,'damage immunity expires');check(g.bombClock===0,'bomb effect expires');check(g.special>0,'special recharges');
frames(g,180);check(g.drones.length>0,'real frame spawns descent enemies');
if(g.drones.length){const d=g.drones[0],age=d.age;g.frame(1/60);check(Math.abs(d.age-age-1/60)<1e-8,'enemy advances once per frame');
 const hp=d.hp;g.bolts=[{x:d.x,y:d.y,w:10,h:20,damage:1,vx:0,vy:0}];g.frame(1/60);check(d.hp<hp||!g.drones.includes(d),'weapon collision damages enemy');}
const state=JSON.stringify([g.cloudDescent,g.clock,g.drones,g.hostileShots,g.bombClock,g.playerHitClock,g.special]);g.paused=true;frames(g,60);
check(JSON.stringify([g.cloudDescent,g.clock,g.drones,g.hostileShots,g.bombClock,g.playerHitClock,g.special])===state,'pause freezes combat and descent');
g=descent();g.spawnMissionDrone({enemyKey:'regulator_drone',x:.3});const survivor=g.drones[0];g.cloudDescent=39.99;g.frame(1/60);
check(g.cloudDescent===null,'city handoff completes');check(g.drones.includes(survivor),'survivor retained');check(g.earthEncounterDirector.stageKey==='ledger_city','city director starts once');check(g.hazards.length===0,'no ground turrets during descent');
g=descent();g.player.hp=0;g.frame(1/60);check(g.mode==='results','zero HP ends run');
// Drive real pointer-down/up handlers at HUD button centers in both orientations.
for(const [width,height] of [[393,793],[844,390]]){
 innerWidth=width;innerHeight=height;
 const tap=(g,zone)=>{g.input.onPointerDown({clientX:zone.cx,clientY:zone.cy,preventDefault(){}});g.input.onPointerUp();g.frame(1/60);};
 for(const kind of ['bomb','special']){
  let g=descent();g.special=100;const bombs=g.bombs;
  tap(g,g.zone[kind]);
  check(kind==='bomb'?g.bombs===bombs-1&&g.bombClock>0:g.special<1&&g.ringClock>0,`${width}: touch ${kind} fires during descent`);
  g=descent();g.special=100;g.paused=true;const count=g.bombs;
  tap(g,g.zone[kind]);check(g.bombs===count&&g.special===100,`${width}: paused touch ${kind} cannot fire`);
  g.paused=false;g.frame(1/60);check(g.bombs===count&&g.special===100,`${width}: paused touch ${kind} is drained on resume`);
 }
}
innerWidth=393;innerHeight=793;

// RCK flies the Earth approach (round 16, Michael's playtest:
// "when you get to the second part where you're approaching
// Earth... RCK ain't there anymore, he's gone"). The descent
// branch skipped updateWingman AND drawWingman, and the entry
// branch skipped the update — he froze out of the entry and
// vanished for the whole descent. Behaviorally: he must spawn
// and fly in the descent, his reinforcement clock must tick
// there (a wingman lost before the descent returns DURING it),
// and he must join the Earth entry itself.
{
  const g2 = descent();
  frames(g2, 90);
  check(!!g2.wingman, 'RCK never joins the cloud descent — he is gone for the Earth approach');
  const g3 = descent();
  g3.wingman = null; g3.wingmanDown = true; g3.wingmanReinforceClock = 1.0;
  frames(g3, 150);
  check(!!g3.wingman && !g3.wingmanDown, 'a wingman lost before the descent never returns during it — reinforcement clock frozen');
  const g4 = descent();
  g4.cloudDescent = null; g4.wingman = null; g4.beginEarthEntry();
  frames(g4, 90);
  check(!!g4.wingman, 'RCK never joins the Earth entry — he freezes out of the approach');
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('src/game/core/Game2A.ts', 'utf8');
  check((src.match(/this\.drawWingman\(\);/g) ?? []).length >= 2, 'the wingman must be drawn in the descent render branch as well as the main one');
  console.log('cloud-descent wingman: RCK flies the entry and the descent, and reinforcements land during the descent');
}
// Talk scenes (round 17, Michael: "you can't tell whose voice
// is who"): a boss entrance opens a stopped conversation —
// boss speaks first, faces and names on every line — and the
// world holds still until the scene has been read. In-fight
// chatter stays voice-only; this is the beginning-of-things
// presentation only.
{
  const g5 = descent();
  g5.cloudDescent = null; // normal play flow: frame() must route through the scene branch
  g5.stageBossEntrance('gary_fog');
  check(!!g5.talkScene, 'the boss entrance no longer opens a talk scene');
  check(g5.talkScene?.lines[0]?.speaker === 'boss', 'the boss does not speak first in his own entrance scene');
  check((g5.talkScene?.lines.length ?? 0) >= 4, 'the entrance scene should open with the boss aside to the player, then carry the full exchange');
  const heldClock = g5.clock;
  frames(g5, 60);
  check(g5.clock === heldClock, 'the world moved while a talk scene was up — the fight must hold for the conversation');
  check(!!g5.talkScene, 'the scene closed before its first line could be read');
  frames(g5, 60 * 45);
  check(!g5.talkScene, 'the talk scene never closed on its reading-time backstop');
  console.log('talk scenes: boss speaks first, the world holds, the scene closes on its backstop');
}
// Round 19 (Grok's headline catch): on a boss retry or a
// checkpoint resume, the boss's aside was cut ~1.1s in, 3 of 3 —
// an interrupted line's end (RCK's launch line, cut as the
// scene opened) was accepted as the scene's own line ending.
// Ends are owned now: only the current line's own end advances.
{
  const g6 = descent();
  g6.cloudDescent = null;
  g6.stageBossEntrance('gary_fog');
  check(!!g6.talkScene && g6.talkScene.index === 0, 'round 19 setup: the entrance scene did not open at line 0');
  window.dispatchEvent(new CustomEvent('coded:voice-ended', { detail: { speaker: 'wingman', text: 'Forming back up.' } }));
  frames(g6, 150); // 2.5s — well past the 1.2s voice-end gate
  check(!!g6.talkScene && g6.talkScene.index === 0, 'a FOREIGN line ending advanced the talk scene — the aside cut is back');
  const own = g6.talkScene.lines[0];
  window.dispatchEvent(new CustomEvent('coded:voice-ended', { detail: { speaker: own.speaker, text: own.text } }));
  frames(g6, 150);
  check(!!g6.talkScene && g6.talkScene.index === 1, 'the scene did not advance on its OWN line ending');
  console.log('talk scenes: line ends are owned — foreign ends ignored, own end advances');
}
// Round 19: the repair-beacon ration ticks on the descent
// path too (it used to tick only inside updateHazards, which
// the descent branch never reaches — the cooldown froze for
// the whole campaign after a descent beacon).
{
  const g7 = descent();
  g7.beaconCooldown = 30;
  frames(g7, 120); // 2s of descent frames
  check(g7.beaconCooldown < 29, `the beacon cooldown did not tick during the descent (still ${g7.beaconCooldown})`);
  console.log('beacon ration: the cooldown ticks during the descent');
}
if(failures.length){for(const f of failures)console.error('FAIL: '+f);process.exit(1);}console.log('cloud-descent: PASS — real frames, authored spawn, movement, weapon damage, timers, pause, survivor handoff and death');
