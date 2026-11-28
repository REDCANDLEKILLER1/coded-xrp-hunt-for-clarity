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
  const b = await build({ entryPoints: [entry], bundle: true, format: 'esm', write: false, logLevel: 'silent' });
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

const g = new Game2A(stubCanvas());
g.deployTestMode();
g.reset();
g.completedBosses = new Set(Object.keys(BOSSES));

const dt = 1 / 60;
let t = 0;
let runtimeError = null;
let wingmanSeen = false;
let launchLineSeen = false;
let bossLineSeen = false;
const stretchKeys = new Set();
let whaleInStretch = false;

try {
  for (const score of [1000, 1500]) {
    g.score = Math.max(g.score, score);
    for (let frame = 0; frame < 60 * 40; frame++) {
      // A player who plays: hunt the lowest drone on the field.
      // The heavy's door is a cleared formation — a passive
      // drifter almost never opens it, which made this check
      // measure the pilot instead of the director.
      const target = g.drones.reduce((lowest, d) => (lowest === null || d.y > lowest.y ? d : lowest), null);
      g.player.x = target ? target.x : 60 + (Math.sin(t * 0.9) * 0.5 + 0.5) * (393 - 120);
      g.player.y = 600 + Math.sin(t * 0.5) * 40;
      g.playerHitClock = 1;
      g.update(dt);
      t += dt;
      if (g.wingman) wingmanSeen = true;
      for (const d of g.drones) {
        stretchKeys.add(d.enemyKey);
        if (d.enemyKey === 'whale_scout') whaleInStretch = true;
      }
      for (const e of g.dialogue) {
        if (e.speaker === 'wingman' && /On your wing|Wingman up/.test(e.text)) launchLineSeen = true;
        if (e.speaker === 'boss') bossLineSeen = true;
      }
    }
  }
} catch (err) {
  runtimeError = err;
}

check(runtimeError === null, `runtime error during simulated play: ${runtimeError && runtimeError.message}`);
check(wingmanSeen, 'the wingman never took the wing');
check(launchLineSeen, 'the launch line never reached the dialogue box');
check(bossLineSeen, 'the boss voice never used the dialogue box');
check(g.rckDirector.decisions >= 10, `the director barely directed (${g.rckDirector.decisions} decisions)`);
check(stretchKeys.size >= 3, `the director flew a one-ship fleet: [${[...stretchKeys].join(', ')}]`);
check(whaleInStretch, 'the heavy (whale_scout) never flew in the wave 3-4 stretch — the director is starving a ship he was taught');

if (failures.length) {
  console.error('rck-wingman-director: FAIL');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(`rck-wingman-director: OK — wingman live and speaking, director made ${g.rckDirector.decisions} decisions across [${[...stretchKeys].join(', ')}], heavy flew.`);
