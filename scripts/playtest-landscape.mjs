// Round 15 landscape playtest — Remy's in-engine run at the forced-
// landscape phone size (844x390), driving frame(dt) per the round-8
// lesson. Pilot = the established baseline (follow the lead drone,
// hold 260 below it, i-frames NOT held — survival is the measurement).
import { build } from 'esbuild';

const failures = [];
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
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 844, height: 390 }), setPointerCapture() {}, releasePointerCapture() {} });
globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
globalThis.Image = class {};
globalThis.requestAnimationFrame = () => 0;
globalThis.performance = globalThis.performance ?? { now: () => 0 };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.screen = { width: 844, height: 390, orientation: { angle: 90 } };
globalThis.devicePixelRatio = 1;
globalThis.document = { addEventListener() {}, removeEventListener() {}, querySelector: () => null, createElement: stubCanvas, body: { appendChild() {}, classList: { add() {}, remove() {}, contains: () => false } } };
globalThis.innerWidth = 844;
globalThis.innerHeight = 390;
globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true, setTimeout, clearTimeout,
  localStorage: globalThis.localStorage, devicePixelRatio: 1, innerWidth: 844, innerHeight: 390,
  visualViewport: { width: 844, height: 390, addEventListener() {}, removeEventListener() {} } };
globalThis.location = { search: '', pathname: '/' };

const { Game2A } = await load('src/game/core/Game2A.ts');
const { missionForPlanet } = await load('src/game/content/missions/index.ts');

const g = new Game2A(stubCanvas());
g.deployTestMode();
g.activePlanetKey = 'ledger_prime';
g.missionDirector.startAtAct(missionForPlanet('ledger_prime'), 'orbital_approach');
g.reset();
g.wave = g.missionDirector.currentActIndex + 1;
g.earthEncounterDirector.start('orbital_approach');

console.log(`canvas w=${g.w} h=${g.h} landscapeGate=${Boolean(globalThis.window.__codedLandscapeGate)}`);

const dt = 1 / 30;
const LIMIT = 60 * 25; // 25 game-minutes max
let frames = 0;
let peakDrones = 0;
let strafes = 0;
let wasStrafe = false;
let wingmanDeaths = 0;
let wasWingman = false;
let playerDiedAt = -1;
let actDoneAt = -1;
let maxShieldMax = 0;
const actIndex0 = g.missionDirector.currentActIndex;

let totalKills = 0;
let totalHits = 0;
let lastKills = 0;
let lastHits = 0;
for (; frames < LIMIT * 30; frames += 1) {
  const target = g.drones[0];
  if (target) { g.player.x = target.x; g.player.y = Math.min(g.h - 60, target.y + 260); }
  if (g.upgradeOffer && g.upgradeOffer.length > 0) g.applyUpgrade(g.upgradeOffer[0]);
  if (g.actGrade) g.dismissActGrade();
  g.frame(dt);
  // actStats resets at each act advance — accumulate across resets.
  const k = g.actStats.kills;
  const hts = g.actStats.hits;
  totalKills += k >= lastKills ? k - lastKills : k;
  totalHits += hts >= lastHits ? hts - lastHits : hts;
  lastKills = k;
  lastHits = hts;
  peakDrones = Math.max(peakDrones, g.drones.length);
  maxShieldMax = Math.max(maxShieldMax, g.shieldMax);
  const strafing = Boolean(g.wingman && g.wingman.mode === 'strafe');
  if (strafing && !wasStrafe) strafes += 1;
  wasStrafe = strafing;
  const hasWingman = Boolean(g.wingman);
  if (wasWingman && !hasWingman) wingmanDeaths += 1;
  wasWingman = hasWingman;
  if (playerDiedAt < 0 && (g.player.hp ?? 1) <= 0) playerDiedAt = frames * dt;
  if (actDoneAt < 0 && g.missionDirector.currentActIndex > actIndex0) actDoneAt = frames * dt;
  if (playerDiedAt >= 0 && frames * dt > playerDiedAt + 5) break;
}

const t = frames * dt;
console.log(`ran ${t.toFixed(0)}s game time (act index ${actIndex0} -> ${g.missionDirector.currentActIndex})`);
console.log(`first act completed at: ${actDoneAt >= 0 ? actDoneAt.toFixed(0) + 's' : 'no'}`);
console.log(`player died at: ${playerDiedAt >= 0 ? playerDiedAt.toFixed(0) + 's' : 'never'}  hits taken: ${totalHits}  kills: ${totalKills}`);
console.log(`peak concurrent drones: ${peakDrones}  max shieldMax: ${maxShieldMax}`);
console.log(`wingman breakaways: ${strafes}  wingman deaths: ${wingmanDeaths}  wingmanLost: ${g.actStats.wingmanLost}`);
console.log(`wingman tier now: ${g.wingmanTier()}  seekers alive: ${g.seekers.length}`);
{
  const journal = g.lineJournal ?? [];
  const counts = {};
  for (const e of journal) counts[e.text] = (counts[e.text] ?? 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  console.log(`lines voiced: ${journal.length}  unique: ${Object.keys(counts).length}  most repeated: ${top.map(([t, n]) => `${n}x "${t.slice(0, 34)}"`).join(' · ') || 'none'}`);
}
if (maxShieldMax > 3) failures.push(`shieldMax reached ${maxShieldMax} > 3`);
if (failures.length) { console.error('playtest flags:', failures); process.exit(1); }
console.log('landscape playtest: DONE');
