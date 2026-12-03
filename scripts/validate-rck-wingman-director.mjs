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
// The "freeze" question is CLOSED (Grok's playtest, 2026-11-28):
// what long harness runs stall on is the level-up card waiting
// for a pick the harness never makes — the game is paused by
// design, not frozen. This script asserts on the wave 3-4 stretch
// it can honestly reach, and unit-proves the playtest fixes
// below the loop pass:
//
//   - mercy is REACHABLE on a discrete hull (1/3, not 0.30) and
//     never fields a heavy, however due one is;
//   - press (wingman down) still gets its per-wave heavy opener;
//   - hunt taunts actually speak (they were muted by a guard);
//   - a swarm decision sends a count, not a single hull;
//   - the wingman repairs while evading and RETURNS to the wing
//     ("Back on the wing" is a line that can play now), and he
//     steps toward his target's column instead of waiting for
//     the sky to cross his gun;
//   - a dialogue line holds the stage for its minimum beat
//     before the same speaker may replace it.
//
// Round 4 (Grok's re-play of the feel batch) adds:
//   - the opening grace is keyed to the run CLOCK, not the
//     wave: a score that steps the wave in the first seconds
//     no longer cancels it, the warning plays 2 s early, and
//     fire ramps from 0.35 to full over 10 s instead of
//     switching on as a cliff;
//   - the dialogue queue never eats a line: FIFO within a
//     rank, beats (chain callouts, warnings) ahead of taunts;
//   - the chain is retuned to the game's real kill density
//     (2.5 s window, a step every 3 kills) and its pay no
//     longer drives the wave clock (base score does);
//   - the wingman bails deeper (0.25) and less often (6 s
//     return grace), and his comeback burst lasts 3.5 s.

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
const { WINGMAN_LINES } = await load('src/game/core/WingmanPilot.ts');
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
      // The score is PINNED at the stretch target each frame:
      // waves are score-derived, and a harness pilot kills at a
      // superhuman rate — unpinned, the run churned waves 3→10
      // in 80 seconds, every wave change forcing a fresh heavy
      // opener, and the check ended up measuring wave churn
      // instead of the wave 3-4 director it claims to measure.
      // A human wave lasts minutes; this stretch holds one wave
      // still and watches the director work inside it.
      g.score = score;
      g.baseScore = score;
      // A real player PICKS the level-up card. The harness used
      // to leave it open — and the game waits on the pick by
      // design, so whole stretches ran frozen on the card (this
      // is also Grok's "freeze" verdict from real play: the card,
      // waiting). Picking it is what makes the stretch a stretch
      // of PLAY instead of a portrait of a menu.
      if (g.upgradeOffer.length > 0) g.applyUpgrade(g.upgradeOffer[0]);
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
        if (e.speaker === 'wingman' && WINGMAN_LINES.launch.includes(e.text)) launchLineSeen = true;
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

// ---- Unit pass: Grok's playtest findings, proven at the root ----
// The director and the pilot are pure modules; their defects were
// arithmetic and priority bugs, so they get arithmetic proofs.
const { buildShipBook, createDirector, directorDecide, directorBossLine } = await load('src/game/core/RckDirector.ts');
const { createWingman, stepWingman, pickLine } = await load('src/game/core/WingmanPilot.ts');
const { ENEMIES } = await load('src/game/content/registry.ts');
const { availableEnemyKeys } = await load('src/game/content/WaveDirector.ts');
const book = buildShipBook(ENEMIES);
// Mirrors Game2A.formationCost for the four fleet hulls (light 1,
// medium 2, heavy 4 + a two-light wing at 1 each = 6).
const COST = { regulator_drone: 1, fog_raider: 2, rug_fighter: 2, whale_scout: 6 };
const costOf = (key) => COST[key] ?? 1;
const world = (over) => ({ wave: 4, playerHull: 0.9, killsThisWave: 0, escapedThisWave: 0, wingmanAlive: true, fieldCount: 2, ...over });

// Mercy reachable on the starter ship's last hit point (1/3).
{
  const d = directorDecide(createDirector(), book, world({ playerHull: 1 / 3 }), 10, costOf, availableEnemyKeys(ENEMIES, 4));
  check(d.strategy === 'mercy', `mercy did not fire at hull 1/3 (got ${d.strategy}) — the 0.30 line is unreachable on a 3-hp ship`);
}
// Mercy never fields a heavy, even a due one.
{
  const s = createDirector();
  let heavyUnderMercy = false;
  let spoke = 0;
  for (let i = 0; i < 40; i += 1) {
    const d = directorDecide(s, book, world({ playerHull: 0.2 }), 10, costOf, availableEnemyKeys(ENEMIES, 4));
    if (d.key && book[d.key].hull === 'heavy') heavyUnderMercy = true;
    if (d.key) spoke += 1;
  }
  check(!heavyUnderMercy, 'a heavy launched under mercy — lighten means lighten');
  check(spoke >= 20, `mercy stalled the sky (${spoke}/40 decisions sent) — lightening is not stopping`);
}
// Press keeps the per-wave heavy opener.
{
  const d = directorDecide(createDirector(), book, world({ wingmanAlive: false, wave: 3 }), 10, costOf, availableEnemyKeys(ENEMIES, 3));
  check(d.key === 'whale_scout', `press lost its heavy opener (first pick was ${d.key}) — the wingman dies most runs, and the heavy left the game with him`);
}
// Hunt taunts speak.
{
  const d = directorDecide(createDirector(), book, world({ wave: 2, killsThisWave: 8 }), 6, costOf, availableEnemyKeys(ENEMIES, 2));
  check(d.strategy === 'hunt' && typeof d.say === 'string' && d.say.length > 0, 'the hunt taunt never spoke — the announcement guard muted a whole strategy');
}
// A swarm sends a count.
{
  const s = createDirector();
  let swarm = null;
  for (let i = 0; i < 6; i += 1) {
    const d = directorDecide(s, book, world({ wave: 1 }), 6, costOf, availableEnemyKeys(ENEMIES, 1));
    if (d.strategy === 'swarm') swarm = d;
  }
  check(swarm !== null && swarm.count >= 2, `the swarm sent a single hull (count ${swarm && swarm.count}) — a queue at a faster clock is not a swarm`);
}
// The reserve: a badly-due medium makes him hold the slot a
// beat instead of spending it on the only thing that fits.
{
  const s = createDirector();
  s.decisions = 22; // strategyFor default lane (hunt), off the swarm/feint cycle beats
  s.openedWave = 4; // this wave's heavy opener already spent
  s.heavySentAt = 22; // the heavy just flew — not due, not the reserve's business
  s.lastSentAt = { whale_scout: 22, regulator_drone: 21 }; // mediums never sent — badly due
  const waited = directorDecide(s, book, world({ wave: 4 }), 1, costOf, availableEnemyKeys(ENEMIES, 4));
  check(waited.key === null, `the director spent a one-slot room on a drone while a medium was badly due (sent ${waited.key}) — the slot-trickle starves every hull but the cheapest`);
  let launched = null;
  for (let i = 0; i < 3 && !launched; i += 1) {
    const d = directorDecide(s, book, world({ wave: 4 }), 2, costOf, availableEnemyKeys(ENEMIES, 4));
    if (d.key && book[d.key].hull === 'medium') launched = d.key;
  }
  check(launched !== null, 'when the second slot freed, the due medium still did not launch — the reserve holds for nothing');
}
// The rotation: given room to choose, every taught hull flies.
// The director is deterministic, so this is an exact proof, not
// a sample — the guarantee the in-loop variety check points at.
{
  const s = createDirector();
  const flown = new Set();
  for (let i = 0; i < 48; i += 1) {
    const d = directorDecide(s, book, world({ wave: 4, killsThisWave: 8 }), 8, costOf, availableEnemyKeys(ENEMIES, 4));
    if (d.key) flown.add(d.key);
  }
  for (const key of ['regulator_drone', 'fog_raider', 'whale_scout', 'rug_fighter']) {
    check(flown.has(key), `the rotation never flew ${key} in 48 decisions with room to choose — a taught hull is being cut from the show`);
  }
}
// The wingman repairs in evade and returns to the wing.
{
  const wm = createWingman({ x: 200, y: 600 }, { w: 26, h: 26 }, 10);
  wm.body.hp = 1; // 10% — deep damage, the common focus-fire case
  const w = { player: { x: 200, y: 600, hp: 3 }, playerTarget: null, boss: null, foes: [], hostile: [], width: 393, laneTop: 60, laneBottom: 700 };
  let returned = false;
  let backLine = false;
  for (let i = 0; i < 60 * 14; i += 1) {
    const step = stepWingman(wm, w, 1 / 60);
    if (step.say && WINGMAN_LINES.recovered.includes(step.say)) backLine = true;
    if (wm.mode === 'formation' && wm.body.hp >= 5.4) { returned = true; break; }
  }
  check(returned, `the wingman never returned from evade (mode ${wm.mode}, hp ${wm.body.hp.toFixed(1)}) — evade was a one-way door`);
  check(backLine, 'no recovered-pool line played on his return to the wing');
  // Round 19: the strafe RETURN line completes the breakaway
  // beat even when he spoke a moment ago. SAY_GAP is 6s and
  // the strafe lasts 4.5s, so a gap-gated return almost never
  // fired — Grok counted 0 return lines in 125 breakaways.
  {
    const rm = createWingman({ x: 200, y: 600 }, { w: 26, h: 26 }, 12);
    rm.mode = 'strafe';
    rm.strafeClock = 0.001;
    rm.sayClock = 0; // he JUST spoke — the old gate's failing case
    const rw = { player: { x: 200, y: 600, hp: 3 }, playerTarget: null, boss: null, foes: [{ x: 200, y: 200, hp: 5 }], hostile: [], width: 393, laneTop: 60, laneBottom: 700 };
    const rStep = stepWingman(rm, rw, 1 / 60);
    check(rm.mode === 'formation' && typeof rStep.say === 'string' && WINGMAN_LINES.strafeReturn.includes(rStep.say),
      `the breakaway ended silent (say: ${rStep.say ?? 'none'}) — the return line must complete the beat regardless of the say gap`);
  }
}
// The wingman steps toward his target's column and fires —
// on HIS side of the sky.
{
  const wm = createWingman({ x: 200, y: 600 }, { w: 26, h: 26 }, 10);
  const foe = { x: 90, y: 300, w: 26, h: 26, hp: 3 };
  const w = { player: { x: 200, y: 600, hp: 3 }, playerTarget: null, boss: null, foes: [foe], hostile: [], width: 393, laneTop: 60, laneBottom: 700 };
  let fired = false;
  for (let i = 0; i < 60 * 3; i += 1) {
    const step = stepWingman(wm, w, 1 / 60);
    if (step.fire) fired = true;
  }
  check(wm.body.x < 120, `the wingman held his anchor instead of stepping to the shot (x ${wm.body.x.toFixed(0)} vs anchor 142)`);
  check(fired, 'the wingman never fired at a foe on his own side — his gun only spoke when the sky crossed it');
}
// And he never stacks on the player: a foe deep in the
// player's lane draws a lean to the boundary, not a merger
// (Grok's round 2, N1 — the round-1 leash crossed him over).
{
  const wm = createWingman({ x: 200, y: 600 }, { w: 26, h: 26 }, 10);
  const foe = { x: 340, y: 300, w: 26, h: 26, hp: 3 };
  const w = { player: { x: 200, y: 600, hp: 3 }, playerTarget: null, boss: null, foes: [foe], hostile: [], width: 393, laneTop: 60, laneBottom: 700 };
  for (let i = 0; i < 60 * 3; i += 1) stepWingman(wm, w, 1 / 60);
  check(wm.body.x > 148 && wm.body.x <= 168, `the wingman stacked on the player or refused to lean (x ${wm.body.x.toFixed(0)}; the boundary is 160, the player at 200)`);
}
// A dialogue line holds its beat before its speaker replaces it.
{
  const g2 = new Game2A(stubCanvas());
  g2.deployTestMode();
  g2.reset();
  g2.setDialogue('boss', 'LINE ONE');
  g2.setDialogue('boss', 'LINE TWO');
  for (let i = 0; i < 30; i += 1) g2.updateWingman(1 / 60);
  const early = g2.dialogue.find((e) => e.speaker === 'boss');
  check(early && early.text === 'LINE ONE', `a taunt was overwritten inside its first beat (showing "${early && early.text}")`);
  for (let i = 0; i < 60 * 2; i += 1) g2.updateWingman(1 / 60);
  const later = g2.dialogue.find((e) => e.speaker === 'boss');
  check(later && later.text === 'LINE TWO', `the held line never took the stage (showing "${later && later.text}")`);
}

// ---- Round 2 (Grok's re-play of the round-1 build) ----
// Mercy is "one hit from death" on EVERY hull: a 2-hp ship at
// 1 hp sits at a hull fraction of 0.5, above any 1/3 line.
{
  const d = directorDecide(createDirector(), book, world({ playerHull: 0.5, playerHp: 1 }), 8, costOf, availableEnemyKeys(ENEMIES, 4));
  check(d.strategy === 'mercy', `mercy did not fire at 1 hp on a 2-hp hull (got ${d.strategy}) — the fraction line cannot see one-hit-from-death above 1/3`);
  const control = directorDecide(createDirector(), book, world({ playerHull: 0.5, playerHp: 2 }), 8, costOf, availableEnemyKeys(ENEMIES, 4));
  check(control.strategy !== 'mercy', 'mercy fired at 2 hp on a 2-hp hull — half a hull is hurt, not dying');
}
// Press is a beat, not a life sentence: it holds for its span
// after the wingman falls, then the rotation resumes.
{
  const s = createDirector();
  const strategies = [];
  for (let i = 0; i < 40; i += 1) {
    strategies.push(directorDecide(s, book, world({ wave: 4, wingmanAlive: false }), 8, costOf, availableEnemyKeys(ENEMIES, 4)).strategy);
  }
  const earlyPress = strategies.slice(1, 26).filter((x) => x === 'press').length;
  check(earlyPress >= 20, `press barely held after the wingman fell (${earlyPress}/25 decisions) — the grief beat is gone`);
  const latePress = strategies.slice(27).filter((x) => x === 'press').length;
  check(latePress === 0, `press never let go (${latePress} press decisions after its span) — one strategy ate the whole run again`);
}
// The feint line only speaks when a heavy actually launches.
{
  const s = createDirector();
  let lied = false;
  for (let i = 0; i < 21; i += 1) {
    const d = directorDecide(s, book, world({ wave: 1 }), 8, costOf, availableEnemyKeys(ENEMIES, 1));
    if (d.say && /heavy/i.test(d.say)) lied = true;
  }
  check(!lied, 'the "One heavy thing" line played at wave 1, where no heavy exists — the director lied to the player');
  const opener = directorDecide(createDirector(), book, world({ wave: 3 }), 8, costOf, availableEnemyKeys(ENEMIES, 3));
  check(opener.key === 'whale_scout' && typeof opener.say === 'string' && /heavy/i.test(opener.say),
    `the wave-3 opener lost its line or its whale (key ${opener.key}, say ${JSON.stringify(opener.say)}) — the promise should land WITH the heavy`);
}
// The wave clock steps, never teleports — and never runs
// backward. In-game: pin a score that earns wave 6 and watch
// the wave climb 1,2,3,4,5,6 through play, then drop the score
// (escape penalties) and watch it hold.
{
  const g3 = new Game2A(stubCanvas());
  g3.deployTestMode();
  g3.reset();
  g3.completedBosses = new Set(Object.keys(BOSSES));
  const wavesSeen = new Set([g3.wave]);
  let frames = 0;
  let t3 = 0;
  while (g3.wave < 6 && frames < 60 * 40) {
    g3.score = 2600;
    g3.baseScore = 2600;
    if (g3.upgradeOffer.length > 0) g3.applyUpgrade(g3.upgradeOffer[0]);
    const target = g3.drones.reduce((lowest, d) => (lowest === null || d.y > lowest.y ? d : lowest), null);
    g3.player.x = target ? target.x : 200;
    g3.player.y = 600;
    g3.playerHitClock = 1;
    g3.update(1 / 60);
    t3 += 1 / 60;
    frames += 1;
    wavesSeen.add(g3.wave);
  }
  check(g3.wave === 6, `the wave never reached what the score earned (stuck at ${g3.wave})`);
  check([1, 2, 3, 4, 5, 6].every((w) => wavesSeen.has(w)), `the wave teleported (visited: ${[...wavesSeen].join(', ')}) — bands of the game are being skipped again`);
  for (let i = 0; i < 90; i += 1) {
    g3.score = 400;
    g3.baseScore = 400;
    g3.playerHitClock = 1;
    g3.update(1 / 60);
  }
  check(g3.wave === 6, `the wave ran backward when the score dropped (now ${g3.wave}) — penalties cost score, not ground`);
}
// The wave clock reads BASE score only: a mountain of paid
// score (a hot chain, bonuses) with no base earnings behind
// it must not pull a single wave forward (round 4, C2 — the
// chain dragged the first boss to 16 s on the mobile run).
{
  const g8 = new Game2A(stubCanvas());
  g8.deployTestMode();
  g8.reset();
  g8.completedBosses = new Set(Object.keys(BOSSES));
  for (let i = 0; i < 60 * 5; i += 1) {
    g8.score = 100000;
    // Base is pinned too: the wingman's own kills in these five
    // seconds are REAL base earnings, and an unpinned run let a
    // lucky five seconds step the wave and fail this check at
    // random (the ~2% flake Grok measured in round 5).
    g8.baseScore = 0;
    g8.playerHitClock = 1;
    g8.update(1 / 60);
  }
  check(g8.wave === 1, `paid score alone dragged the wave to ${g8.wave} — the wave clock is reading the chain's pay again`);
}
// Boss-fight reinforcements are the director's orders — and
// mercy reaches into the boss fight: no pressure whales over
// a player on one hit point.
{
  const g4 = new Game2A(stubCanvas());
  g4.deployTestMode();
  g4.reset();
  g4.wave = 3;
  const pressureKeys = [];
  for (let i = 0; i < 12; i += 1) {
    g4.drones = [];
    g4.bossSpawnClock = 0;
    g4.bossPressure(0);
    for (const d of g4.drones) pressureKeys.push(d.enemyKey);
  }
  check(pressureKeys.length >= 10, `boss pressure barely trickled through the director (${pressureKeys.length}/12 ticks sent)`);
  check(pressureKeys.every((k) => k in book), `boss pressure sent a hull outside the director's book: [${pressureKeys.join(', ')}]`);
  g4.player.hp = 1;
  const mercyKeys = [];
  for (let i = 0; i < 16; i += 1) {
    g4.drones = [];
    g4.bossSpawnClock = 0;
    g4.bossPressure(0);
    for (const d of g4.drones) mercyKeys.push(d.enemyKey);
  }
  check(mercyKeys.length >= 8, `boss pressure stalled under mercy (${mercyKeys.length}/16 ticks sent) — lightening is not stopping`);
  check(!mercyKeys.includes('whale_scout'), `a pressure whale launched over a 1-hp player during a boss fight: [${mercyKeys.join(', ')}] — mercy stops at the boss door no longer`);
}

// ---- Feel batch (Grok's game-feel verdict, Michael's go) ----
// The chain: kills close together raise the multiplier, a
// lull breaks it, milestones are marked. Round 4 retuned it
// to the game's real kill density: a step every 3 kills and
// a 2.5 s window (at 4/1.5 s, x5 was never reached in 800 s
// of bot play and the median chain was a single kill).
{
  const { createChain, chainKill, chainTick, chainFraction } = await load('src/game/core/Chain.ts');
  const c = createChain();
  let r = chainKill(c);
  check(r.mult === 1 && r.milestone === null, 'the first kill of a chain paid above x1');
  check(chainFraction(c) === 1, 'the chain decay bar did not start full on a fresh kill');
  chainKill(c);
  r = chainKill(c);
  check(r.mult === 2, `three chained kills should pay x2 (got x${r.mult})`);
  chainKill(c); chainKill(c);
  r = chainKill(c);
  check(r.mult === 3 && r.milestone === 3, `six chained kills should reach the x3 milestone (got x${r.mult}, milestone ${r.milestone})`);
  check(chainTick(c, 2.4) === 0 && c.mult === 3, 'the chain broke inside its own window');
  check(Math.abs(chainFraction(c) - 0.04) < 0.001, `the decay bar misread the window (fraction ${chainFraction(c)} at 2.4 s of 2.5)`);
  check(chainTick(c, 0.2) === 3 && c.mult === 1 && c.count === 0, 'the chain survived a lull — the risk half of risk-for-reward is missing');
}
// The evade rework: fallbacks are a REAL ABSENCE (round 20 —
// at the round-16 repair rate the whole cycle took ~1.4s and
// Michael watched RCK "die" and reappear within a second;
// repairs now take ~5s at game scale), a return is protected
// by a grace, and only a near-death hull may bail inside that
// grace.
{
  const wm = createWingman({ x: 200, y: 600 }, { w: 26, h: 26 }, 10);
  const w = { player: { x: 200, y: 600, hp: 3 }, playerTarget: null, boss: null, foes: [], hostile: [], width: 393, laneTop: 60, laneBottom: 700 };
  wm.body.hp = 4.5;
  stepWingman(wm, w, 1 / 60);
  check(wm.mode === 'formation', 'the wingman bailed at 45% hull — above the round-16 bail line he stays in the fight');
  wm.body.hp = 3.9;
  stepWingman(wm, w, 1 / 60);
  check(wm.mode === 'evade', 'the wingman did not fall back below the round-16 bail line (40%) — round 16 reversed round 4 on Michael\'s word: he was suffering at death\'s door before bailing');
  let evadeSeconds = 0;
  while (wm.mode === 'evade' && evadeSeconds < 8) { stepWingman(wm, w, 1 / 60); evadeSeconds += 1 / 60; }
  check(wm.mode === 'formation' && evadeSeconds > 3.5 && evadeSeconds < 7, `a fallback lasted ${evadeSeconds.toFixed(1)}s — round 20 wants a real absence (~5s at game scale), not the ~1.4s dip Michael flagged, and not a disappearance either`);
  check(wm.burst > 3 && wm.returnGrace > 5, `the return carried a short burst or grace (burst ${wm.burst.toFixed(1)}s, grace ${wm.returnGrace.toFixed(1)}s) — round 4 set 3.5 s and 6 s`);
  wm.body.hp = 2.3;
  stepWingman(wm, w, 1 / 60);
  check(wm.mode === 'formation', 'the wingman bailed at 23% hull inside his grace — just above the round-8 desperate line he should hold');
  wm.body.hp = 2;
  stepWingman(wm, w, 1 / 60);
  check(wm.mode === 'evade', 'the wingman held at 20% hull inside his grace — round 8 widened the desperate band to 0.22 so a burst like the round-7 boss-fight losses bails him in time');
}
// The opening grace: a parked player takes NO fire during
// the run's first seconds — then the guns come live (on the
// round-4 ramp, so the hit window runs longer) and the same
// parked player starts getting hit.
{
  const g5 = new Game2A(stubCanvas());
  g5.deployTestMode();
  g5.reset();
  g5.completedBosses = new Set(Object.keys(BOSSES));
  const fullHp = g5.player.hp;
  let graceClean = true;
  let hitAfterGrace = false;
  for (let frame = 0; frame < 60 * 45; frame += 1) {
    g5.score = 0;
    g5.baseScore = 0;
    if (g5.upgradeOffer.length > 0) g5.applyUpgrade(g5.upgradeOffer[0]);
    g5.player.x = 200;
    g5.player.y = 600;
    g5.update(1 / 60);
    if (frame < 60 * 18 && g5.player.hp < fullHp) graceClean = false;
    if (frame >= 60 * 18 && g5.player.hp < fullHp) hitAfterGrace = true;
  }
  check(graceClean, 'the parked player took damage during the opening grace — the run still opens with live guns');
  check(hitAfterGrace, 'the parked player was never hit after the grace ended — the guns never came live');
}
// Round 4, G1/G2: the grace belongs to the CLOCK, not the
// wave. Pin earnings that step the wave within seconds: no
// hostile shot may exist before 18 s anyway, the warning
// must be on stage before the guns, and the ramp curve is
// the exact shape specced (0 silent, 0.35 at the gate, 1 at
// +10 s).
{
  const g9 = new Game2A(stubCanvas());
  g9.deployTestMode();
  g9.reset();
  g9.completedBosses = new Set(Object.keys(BOSSES));
  const fullHp = g9.player.hp;
  let shotsEarly = false;
  let hurtEarly = false;
  let warned = false;
  for (let frame = 0; frame < 60 * 18; frame += 1) {
    g9.score = 2600;
    g9.baseScore = 2600;
    if (g9.upgradeOffer.length > 0) g9.applyUpgrade(g9.upgradeOffer[0]);
    g9.player.x = 200;
    g9.player.y = 600;
    g9.update(1 / 60);
    if (g9.hostileShots.length > 0) shotsEarly = true;
    if (g9.player.hp < fullHp) hurtEarly = true;
    if (g9.dialogue.some((e) => /Guns are live/.test(e.text))) warned = true;
  }
  check(g9.wave >= 2, `the setup never stepped the wave (still ${g9.wave}) — the G1 proof would be vacuous`);
  check(!shotsEarly, 'a hostile shot existed before 18 s with the wave already stepped — the grace is still wired to the wave counter');
  check(!hurtEarly, 'the parked player took damage inside a clock-keyed grace');
  check(warned, 'the "Guns are live" warning never reached the stage before the guns — it must play 2 s early, as a beat');
  const rampAt = (clock) => { g9.runClock = clock; return g9.openingRamp(); };
  check(rampAt(10) === 0 && Math.abs(rampAt(18) - 0.35) < 1e-9 && Math.abs(rampAt(23) - 0.675) < 1e-9 && rampAt(28) === 1 && rampAt(90) === 1,
    'the opening ramp is off its curve (want 0 before 18 s, 0.35 at 18, 0.675 at 23, 1 from 28)');
}
// Round 4, C1: the dialogue queue eats nothing. Crowd one
// beat with two taunts and a beat: every line stages, the
// beat jumps the taunts, the taunts keep their order.
{
  const g7 = new Game2A(stubCanvas());
  g7.deployTestMode();
  g7.reset();
  g7.setDialogue('boss', 'STAGED');
  g7.setDialogue('boss', 'TAUNT ONE');
  g7.setDialogue('boss', 'TAUNT TWO');
  g7.setDialogue('boss', 'CHAIN BEAT', 1);
  check(g7.dialogueQueue.boss.length === 3, `the queue did not hold all three waiting lines (holds ${g7.dialogueQueue.boss.length})`);
  const stagedOrder = [];
  let lastText = null;
  for (let i = 0; i < 60 * 14; i += 1) {
    g7.updateWingman(1 / 60);
    const entry = g7.dialogue.find((e) => e.speaker === 'boss');
    const text = entry ? entry.text : null;
    if (text && text !== lastText) { stagedOrder.push(text); lastText = text; }
  }
  check(stagedOrder.join('|') === 'STAGED|CHAIN BEAT|TAUNT ONE|TAUNT TWO',
    `lines were eaten or reordered (staged: ${stagedOrder.join(' | ') || 'nothing'}) — the pending-slot overwrite is back`);
  // A full queue of beats sheds an arriving taunt, not a beat.
  const g10 = new Game2A(stubCanvas());
  g10.deployTestMode();
  g10.reset();
  g10.setDialogue('wingman', 'ON STAGE');
  g10.setDialogue('wingman', 'BEAT ONE', 1);
  g10.setDialogue('wingman', 'BEAT TWO', 1);
  g10.setDialogue('wingman', 'BEAT THREE', 1);
  g10.setDialogue('wingman', 'LATE TAUNT', 0);
  const queued = g10.dialogueQueue.wingman.map((item) => item.text).join('|');
  check(queued === 'BEAT ONE|BEAT TWO|BEAT THREE', `a taunt displaced a beat in a full queue (queue: ${queued})`);
}
// Kill score runs through the chain in the real game object
// — and feeds baseScore at the printed value (round 4, C2).
{
  const g6 = new Game2A(stubCanvas());
  g6.deployTestMode();
  g6.reset();
  const pays = [g6.chainKillScore(100), g6.chainKillScore(100), g6.chainKillScore(100), g6.chainKillScore(100)];
  check(pays.join(',') === '100,100,200,200', `kill score did not run through the retuned chain (paid ${pays.join(',')})`);
  check(g6.baseScore === 400, `base score did not accrue the printed value (got ${g6.baseScore}) — the wave clock's input is wrong`);
}

// Round 5 fixes: a priority-2 line (the guns-live warning,
// the chain-break gloat) CUTS a held line instead of waiting
// out the hold. (The narrowed desperate band is proven in the
// evade section above, both ways.)
{
  const g11 = new Game2A(stubCanvas());
  g11.deployTestMode();
  g11.reset();
  g11.setDialogue('boss', 'HELD TAUNT');
  g11.updateWingman(0.5);
  g11.setDialogue('boss', 'CUT IN', 2);
  const onStage = g11.dialogue.find((e) => e.speaker === 'boss');
  check(onStage && onStage.text === 'CUT IN', 'a priority-2 line did not cut the held line — the warning/gloat still waits out the hold');
  check(g11.dialogueQueue.boss.length === 0, 'the cutting line also queued itself — it should be on stage, not in line');
}
// Round 6 fixes: the feint override is bounded (it held 56%
// of campaign time), the boss voice holds an 8 s gap between
// decision lines in a boss fight, the campaign director
// defers when an authored group lands over the cap, and a
// bailing wingman gets a break-off burn.
{
  const s = createDirector();
  let feints = 0;
  let other = 0;
  for (let i = 0; i < 30; i += 1) {
    const d = directorDecide(s, book, world({ wave: 4, killsThisWave: 0 }), 3, costOf, availableEnemyKeys(ENEMIES, 4));
    if (d.strategy === 'feint') feints += 1; else other += 1;
  }
  check(feints <= 12, `with the heavy priced out, feint held ${feints}/30 decisions — the override is unbounded again`);
  check(other >= 10, `the rotation never breathed under a priced-out heavy (${other}/30 non-feint decisions)`);
  let heavy = false;
  for (let i = 0; i < 12 && !heavy; i += 1) {
    const d = directorDecide(s, book, world({ wave: 4, killsThisWave: 0 }), 10, costOf, availableEnemyKeys(ENEMIES, 4));
    if (d.key === 'whale_scout') heavy = true;
  }
  check(heavy, 'when room finally opened the heavy never launched — bounding the feint killed the opener');
}
{
  const g12 = new Game2A(stubCanvas());
  g12.deployTestMode();
  g12.reset();
  g12.wave = 3;
  g12.boss = { state: 'fight', hp: 100, maxHp: 100, x: 200, y: 80, w: 40, h: 40, bossKey: 'stub' };
  const bossTexts = () => new Set([
    ...g12.dialogue.filter((e) => e.speaker === 'boss').map((e) => e.text),
    ...g12.dialogueQueue.boss.map((item) => item.text),
  ]);
  g12.drones = []; g12.bossSpawnClock = 0; g12.bossPressure(0);
  const afterFirst = bossTexts().size;
  check(afterFirst >= 1, 'the boss voice never spoke on the first pressure decision');
  g12.player.hp = 1;
  g12.drones = []; g12.bossSpawnClock = 0; g12.bossPressure(0);
  check(bossTexts().size === afterFirst, 'a second boss line landed inside the 8 s gap — the flagship is narrating his fight again');
  g12.bossSayGap = 0;
  g12.player.hp = 3;
  g12.drones = []; g12.bossSpawnClock = 0; g12.bossPressure(0);
  check(bossTexts().size > afterFirst, 'after the gap the boss voice stayed silent — the gate never reopens');
}
{
  const g13 = new Game2A(stubCanvas());
  g13.deployTestMode();
  g13.reset();
  g13.updateWingman(1 / 60);
  check(Boolean(g13.wingman), 'the wingman never launched for the break-off proof');
  g13.wingman.body.hp = 1;
  g13.updateWingman(1 / 60);
  check(g13.wingman.mode === 'evade', 'the hurt wingman did not break off');
  check(g13.wingmanHitClock >= 1, `the break-off carried no burn (hit clock ${g13.wingmanHitClock.toFixed(2)}) — he can still be shot dead in the doorway`);
}
{
  const { missionForPlanet } = await load('src/game/content/missions/index.ts');
  const gd = new Game2A(stubCanvas());
  gd.deployTestMode();
  gd.activePlanetKey = 'ledger_prime';
  gd.missionDirector.startAtAct(missionForPlanet('ledger_prime'), 'orbital_approach');
  gd.reset();
  gd.wave = gd.missionDirector.currentActIndex + 1;
  gd.earthEncounterDirector.start('orbital_approach');
  gd.directorCount = 1;
  for (let i = 0; i < 12; i += 1) gd.spawnFormation('regulator_drone', true);
  const cap = gd.arenaEnemyCap();
  check(gd.arenaLoad() > cap, `the deference proof is vacuous: staged load ${gd.arenaLoad()} <= cap ${cap}`);
  gd.updateAuthoredFlight(0.016);
  const fleeing = gd.drones.filter((d) => d.filler && d.stance === 'fleeing').length;
  const holding = gd.drones.filter((d) => d.filler && d.stance !== 'fleeing').length;
  check(fleeing >= 2, `a sky over the cap pulled back ${fleeing} filler hulls — the director does not defer to authored beats`);
  check(holding >= 1, 'deference recalled everything — it should yield only the excess over the cap');
}
// Round 7 (Grok's design spec, Michael's go): the quiet
// window, queued-taunt expiry, the x10 payoff, the save
// combo, the act grade, and the dead-air trims.
{
  const { EARTH_FLIGHT_ENCOUNTERS } = await load('src/game/content/EarthFlightEncounters.ts');
  for (const [actKey, encounter] of Object.entries(EARTH_FLIGHT_ENCOUNTERS)) {
    for (const group of encounter.groups) {
      check(group.restBefore <= 2, `${actKey}/${group.label} still waits ${group.restBefore}s before it lands — dead air over the 2 s cap`);
    }
  }
}
{
  const g14 = new Game2A(stubCanvas());
  g14.deployTestMode();
  g14.reset();
  const baseVolley = g14.currentVolley().length;
  for (let i = 0; i < 27; i += 1) g14.chainKillScore(10);
  check(g14.chain.mult === 10, `27 chained kills should top the chain at x10 (got x${g14.chain.mult})`);
  check(g14.chainPayoffClock > 4 && g14.payoffFlash > 0, 'reaching x10 paid nothing out — no flash, no payoff clock');
  check(g14.currentVolley().length === baseVolley + 2, `the payoff spread is not wider (${g14.currentVolley().length} vs ${baseVolley} base)`);
  g14.chainPayoffClock = 2;
  g14.chainKillScore(10);
  check(g14.chainPayoffClock <= 2, 'a kill while already at x10 refreshed the payoff — it must pay once per climb');
  g14.chainPayoffClock = 0;
  check(g14.currentVolley().length === baseVolley, 'the volley stayed wide after the payoff ended');
}
{
  const g15 = new Game2A(stubCanvas());
  g15.deployTestMode();
  g15.reset();
  g15.boss = { state: 'fight', hp: 100, maxHp: 100, x: 200, y: 80, w: 40, h: 40, bossKey: 'stub' };
  g15.sayBoss('HELD LINE', 1);
  g15.sayBoss('TAUNT ONE', 0);
  g15.sayBoss('TAUNT TWO', 0);
  const staged = new Set();
  for (let i = 0; i < 300; i += 1) {
    g15.updateWingman(1 / 60);
    for (const entry of g15.dialogue) if (entry.speaker === 'boss') staged.add(entry.text);
  }
  check(staged.has('TAUNT ONE'), 'the first queued taunt never staged — expiry is eating fresh lines');
  check(!staged.has('TAUNT TWO'), 'a boss taunt that waited over 4 s still staged — stale lines must expire');
  check(g15.dialogueQueue.boss.length === 0, 'the boss queue still holds the expired taunt');
}
{
  const g16 = new Game2A(stubCanvas());
  g16.deployTestMode();
  g16.reset();
  g16.updateWingman(1 / 60);
  check(Boolean(g16.wingman), 'the wingman never launched for the save-combo proof');
  g16.spawnFormation('regulator_drone', false);
  const threat = g16.drones[g16.drones.length - 1];
  g16.wingmanThreat = threat;
  threat.lastHitByWingman = false;
  const queuedBefore = g16.dialogueQueue.wingman.length;
  g16.registerKill(threat);
  check(g16.wingman.burst > 3, `the save combo paid no burst (burst ${g16.wingman.burst})`);
  check(g16.dialogueQueue.wingman.length > queuedBefore || g16.dialogue.some((e) => e.speaker === 'wingman' && e.text.includes('Noted')), 'the save combo drew no thanks');
  check(g16.wingmanThreat === null, 'the threat tag survived its own kill');
  g16.wingman.burst = 0;
  g16.saveComboClock = 0;
  g16.spawnFormation('regulator_drone', false);
  const hisKill = g16.drones[g16.drones.length - 1];
  g16.wingmanThreat = hisKill;
  hisKill.lastHitByWingman = true;
  const queuedNow = g16.dialogueQueue.wingman.length;
  g16.registerKill(hisKill);
  check(g16.wingman.burst === 0 && g16.dialogueQueue.wingman.length === queuedNow, 'the combo paid out on the WINGMAN\'S OWN kill — the save has to be the player\'s');
}
{
  const { missionForPlanet } = await load('src/game/content/missions/index.ts');
  const g17 = new Game2A(stubCanvas());
  g17.deployTestMode();
  g17.activePlanetKey = 'ledger_prime';
  g17.missionDirector.startAtAct(missionForPlanet('ledger_prime'), 'orbital_approach');
  g17.reset();
  g17.wave = g17.missionDirector.currentActIndex + 1;
  g17.earthEncounterDirector.start('orbital_approach');
  // The quiet window: step until the first authored group
  // lands, then confirm no new filler spawns for ~1.7 s.
  let landed = false;
  for (let i = 0; i < 3600 && !landed; i += 1) {
    g17.update(1 / 60);
    landed = g17.drones.some((d) => !d.filler);
  }
  check(landed, 'the first authored group never landed in the quiet-window proof');
  check(g17.campaignFillerClock >= 1.5, `no quiet window after the authored landing (filler clock ${g17.campaignFillerClock.toFixed(2)})`);
  const fillerAtLanding = g17.drones.filter((d) => d.filler).length;
  for (let i = 0; i < 100; i += 1) g17.update(1 / 60);
  check(g17.drones.filter((d) => d.filler).length <= fillerAtLanding, 'filler spawned inside the quiet window');
  // The grade: a clean act grades S and holds the advance
  // until the card is dismissed.
  const actIndex = g17.missionDirector.currentActIndex;
  g17.actStats = { kills: 12, hits: 1, bestMult: 8, wingmanLost: false };
  g17.completeMissionFlightAct();
  check(g17.actGrade && g17.actGrade.grade === 'S', `a clean act should grade S (got ${g17.actGrade?.grade})`);
  check(g17.missionDirector.currentActIndex === actIndex, 'the act advanced before the grade card was dismissed');
  g17.dismissActGrade();
  check(g17.missionDirector.currentActIndex === actIndex + 1, 'dismissing the grade never advanced the act');
  check(g17.actStats.kills === 0, 'the act counters did not reset for the next act');
  const g18 = new Game2A(stubCanvas());
  g18.deployTestMode();
  g18.activePlanetKey = 'ledger_prime';
  g18.missionDirector.startAtAct(missionForPlanet('ledger_prime'), 'orbital_approach');
  g18.reset();
  g18.actStats = { kills: 3, hits: 6, bestMult: 2, wingmanLost: true };
  g18.completeMissionFlightAct();
  check(g18.actGrade && g18.actGrade.grade === 'C', `a rough act with the wingman lost should grade C (got ${g18.actGrade?.grade})`);
  const g18Index = g18.missionDirector.currentActIndex;
  g18.actGrade.clock = 0.01;
  g18.update(1 / 60);
  check(g18.actGrade === null && g18.missionDirector.currentActIndex === g18Index + 1, 'the grade card never timed out into the advance');
}
// Round 8 (Grok's round-7 asks, Michael's go): the boss
// voice's gap travels outside boss fights, DESPERATE_HULL
// widens to 0.22 on the hurt-run evidence, and the grade
// card gets its polish.
{
  const g19 = new Game2A(stubCanvas());
  g19.deployTestMode();
  g19.reset();
  check(!g19.boss, 'the gap-everywhere proof must run outside a boss fight');
  const bossText = () => g19.dialogue.some((e) => e.speaker === 'boss') || g19.dialogueQueue.boss.length > 0;
  let spoke = false;
  for (let i = 0; i < 60 && !spoke; i += 1) { g19.askDirector(10); spoke = bossText(); }
  check(spoke, 'the director never spoke in the gap proof — the ration has nothing to ration');
  check(g19.bossSayGap > 7, `a spoken decision line outside a boss fight set no gap (gap ${g19.bossSayGap})`);
  g19.dialogue = [];
  g19.dialogueQueue.boss = [];
  let spokeAgain = false;
  for (let i = 0; i < 60; i += 1) { g19.askDirector(10); if (bossText()) spokeAgain = true; }
  check(!spokeAgain, 'decision lines kept landing inside the gap — the arcade voice is still unrationed');
  g19.bossSayGap = 0;
  let lifted = false;
  for (let i = 0; i < 60 && !lifted; i += 1) { g19.askDirector(10); lifted = bossText(); }
  check(lifted, 'the boss voice never spoke again after the gap ran out');
}
{
  const { missionForPlanet } = await load('src/game/content/missions/index.ts');
  const g20 = new Game2A(stubCanvas());
  g20.deployTestMode();
  g20.activePlanetKey = 'ledger_prime';
  g20.missionDirector.startAtAct(missionForPlanet('ledger_prime'), 'orbital_approach');
  g20.reset();
  g20.actStats = { kills: 9, hits: 2, bestMult: 5, wingmanLost: false };
  g20.completeMissionFlightAct();
  check(g20.actGrade && g20.actGrade.title === 'ACT COMPLETE', 'a flight act graded under the wrong title');
  const idx = g20.missionDirector.currentActIndex;
  g20.tapActGrade();
  check(g20.actGrade !== null && g20.missionDirector.currentActIndex === idx, 'a tap in the grade card\'s first 0.4 s dismissed it — the killing tap skips the reward');
  g20.actGrade.clock = 2.7;
  g20.tapActGrade();
  check(g20.actGrade === null && g20.missionDirector.currentActIndex === idx + 1, 'a tap after the guard window did not dismiss the grade');
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/game/core/Game2A.ts', import.meta.url), 'utf8');
  check(src.includes("advanceFromGuardian(guardianPlan), 'GUARDIAN DOWN'"), 'guardian kills do not grade under the GUARDIAN DOWN title');
}
// Campaign (round 5 wiring): the director commands the
// general traffic in a campaign flight act — decisions happen,
// his filler flies around the authored spine, the authored
// groups still fly, and when the encounter completes he
// recalls the filler so the act can close.
{
  const { missionForPlanet } = await load('src/game/content/missions/index.ts');
  const mission = missionForPlanet('ledger_prime');
  check(Boolean(mission), 'the Earth campaign mission is missing');
  const gc = new Game2A(stubCanvas());
  gc.deployTestMode();
  gc.activePlanetKey = 'ledger_prime';
  gc.missionDirector.startAtAct(mission, 'orbital_approach');
  gc.reset();
  gc.wave = gc.missionDirector.currentActIndex + 1;
  gc.earthEncounterDirector.start('orbital_approach');
  let fillerFrames = 0;
  let authoredFrames = 0;
  for (let frame = 0; frame < 30 * 180; frame += 1) {
    gc.playerHitClock = 1;
    if (gc.upgradeOffer.length > 0) gc.applyUpgrade(gc.upgradeOffer[0]);
    const target = gc.drones[0];
    if (target) { gc.player.x = target.x; gc.player.y = Math.min(gc.h - 60, target.y + 260); }
    gc.update(1 / 30);
    if (gc.drones.some((d) => d.filler)) fillerFrames += 1;
    if (gc.drones.some((d) => !d.filler)) authoredFrames += 1;
  }
  check(gc.rckDirector.decisions >= 3, `the director made ${gc.rckDirector.decisions} decisions in a campaign act — he is still silent in campaign`);
  check(fillerFrames > 30, `director filler was almost never on the campaign field (${fillerFrames} frames)`);
  check(authoredFrames > 30, `authored groups almost never flew in the campaign act (${authoredFrames} frames) — the filler broke the authored spine`);
  if (!gc.drones.some((d) => d.filler)) gc.spawnFormation('regulator_drone', true);
  gc.updateCampaignFiller(0.1, true);
  const fillerDrones = gc.drones.filter((d) => d.filler);
  check(fillerDrones.length > 0 && fillerDrones.every((d) => d.stance === 'fleeing'),
    'on encounter completion the director did not recall his filler — the act gate would be held open');
}

// --- Round 15 addendum: a ton more dialogue, living lines -------
// Michael: "They need a ton more dialogue" — and every
// playthrough, RCK gets a chance to change a line or make it
// better. Pools carry several variants per situation now, the
// picker weights by lifetime hearings (persisted across
// sessions), and every voiced line lands in a journal the
// playtest loop reads to find the lines that land flat.
{
  for (const [pool, lines] of Object.entries(WINGMAN_LINES)) {
    if (!Array.isArray(lines) || lines.length < 3) failures.push(`addendum: wingman pool ${pool} has ${Array.isArray(lines) ? lines.length : '?'} lines (< 3)`);
  }
  if (!Array.isArray(WINGMAN_LINES.quiet) || WINGMAN_LINES.quiet.length < 4) failures.push('addendum: quiet-stretch pool missing or thin');
  const pool = ['line A', 'line B', 'line C'];
  const st = { lastLine: null, sayClock: 0, lineUse: { 'line A': 50 } };
  const tally = { 'line A': 0, 'line B': 0, 'line C': 0 };
  const firstTally = { 'line A': 0, 'line B': 0, 'line C': 0 };
  let prev = null; let repeated = false;
  for (let i = 0; i < 300; i += 1) {
    const line = pickLine(pool, st);
    if (line === prev) repeated = true;
    prev = line;
    tally[line] += 1;
    if (i < 40) firstTally[line] += 1;
  }
  // Early, the fresh variants must lead: the over-heard line
  // weighs 1/51 against their 1/1 (uniform would give it ~13 of
  // 40). Over a long run the counts LEVEL (that is the design —
  // he rotates through everything, favoring whatever has been
  // heard least), so the full-run assertion is reach, not
  // dominance. Thresholds carry wide margins — this proves a
  // weighted picker, not a distribution.
  if (firstTally['line A'] > 8) failures.push(`addendum: over-heard line led early (${firstTally['line A']}/40)`);
  if (firstTally['line B'] < 10 || firstTally['line C'] < 10) failures.push(`addendum: fresh variants did not surface early (${JSON.stringify(firstTally)})`);
  if (tally['line A'] < 60 || tally['line B'] < 60 || tally['line C'] < 60) failures.push(`addendum: rotation never reached every line (${JSON.stringify(tally)})`);
  if (repeated) failures.push('addendum: picker repeated the line just spoken');
  const counted = Object.values(st.lineUse).reduce((a, b) => a + b, 0);
  if (counted !== 350) failures.push(`addendum: lineUse counted ${counted}, expected 350 (50 seed + 300 picks)`);
  const d = createDirector({});
  const said = directorBossLine(d, false);
  if (!said || (d.lineUse[said] ?? 0) !== 1) failures.push('addendum: director boss line did not register in lineUse');
  if (!Array.isArray(g.lineJournal) || g.lineJournal.length === 0) failures.push('addendum: line journal empty after a speaking run');
  else if (!g.lineJournal.every((e) => typeof e.text === 'string' && typeof e.speaker === 'string')) failures.push('addendum: journal entries malformed');
}

// Round 17 talk scenes: the opening conversation exists, is a
// real back-and-forth between RCK and XRPMan only (the boss
// gets his own scenes), and every line it can speak — plus
// every boss entrance line — has a voice clip in the manifest.
// A talk scene with a silent line is the round-13 failure in a
// new coat, so the manifest check is part of the contract.
{
  const { OPENING_EXCHANGE, BOSS_BANTER, BOSS_BANTER_ALT } = await load('src/game/content/BossBanter.ts');
  const { readFileSync: readJson } = await import('node:fs');
  const manifest = JSON.parse(readJson('public/assets/audio/voice-manifest.json', 'utf8'));
  const voiced = (speaker, text) => typeof manifest.lines?.[`${speaker}|${text}`] === 'string';
  if (!Array.isArray(OPENING_EXCHANGE) || OPENING_EXCHANGE.length < 5) failures.push('round 17: the opening conversation is missing or too short to be a conversation');
  else {
    const speakers = new Set(OPENING_EXCHANGE.map((l) => l.speaker));
    if (!speakers.has('wingman') || !speakers.has('xrpman') || speakers.has('boss')) failures.push('round 17: the opening must be RCK and XRPMan talking to each other, nobody else');
    for (const line of OPENING_EXCHANGE) if (!voiced(line.speaker, line.text)) failures.push(`round 17: opening line has no voice clip: "${line.text.slice(0, 40)}"`);
  }
  for (const book of [BOSS_BANTER, BOSS_BANTER_ALT]) {
    for (const [key, beats] of Object.entries(book ?? {})) {
      for (const line of beats?.entrance ?? []) if (!voiced(line.speaker, line.text)) failures.push(`round 17: ${key} entrance line has no voice clip: "${line.text.slice(0, 40)}"`);
    }
  }
  // Round 18: every boss has an aside to the player (his
  // send-out-the-squads / come-and-get-me beat), boss-voiced,
  // and every aside line has a clip.
  const { BOSS_ASIDES } = await load('src/game/content/BossBanter.ts');
  for (const key of ['gary_fog', 'regulatory_behemoth', 'clarity_destroyer', 'regulatory_warship']) {
    const aside = BOSS_ASIDES?.[key];
    if (!Array.isArray(aside) || aside.length < 1) { failures.push(`round 18: ${key} has no aside to the player`); continue; }
    for (const line of aside) {
      if (line.speaker !== 'boss') failures.push(`round 18: ${key} aside is not the boss speaking`);
      if (!voiced(line.speaker, line.text)) failures.push(`round 18: ${key} aside line has no voice clip: "${line.text.slice(0, 40)}"`);
    }
  }
  // Round 19: the chain callouts and the chain-break gloat are
  // living pools now (they were the journal's most-repeated
  // single lines), every member voiced; the wingman-hurt
  // exchanges grew past the two takes Grok heard wear thin.
  const { CHAIN_CALLOUTS, CHAIN_BREAK_GLOATS, WINGMAN_HURT_EXCHANGES } = await load('src/game/content/BossBanter.ts');
  for (const tier of ['x3', 'x5', 'x8', 'x10']) {
    const pool = CHAIN_CALLOUTS?.[tier];
    if (!Array.isArray(pool) || pool.length < 5) { failures.push(`round 19: chain pool ${tier} has ${pool?.length ?? 0} lines — the flat-line fix needs at least 5`); continue; }
    for (const line of pool) if (!voiced(line.speaker, line.text)) failures.push(`round 19: chain ${tier} line has no voice clip: "${line.text.slice(0, 40)}"`);
  }
  if (!Array.isArray(CHAIN_BREAK_GLOATS) || CHAIN_BREAK_GLOATS.length < 5) failures.push('round 19: the chain-break gloat pool is missing or thin');
  for (const line of CHAIN_BREAK_GLOATS ?? []) if (!voiced(line.speaker, line.text)) failures.push(`round 19: gloat line has no voice clip: "${line.text.slice(0, 40)}"`);
  if (!Array.isArray(WINGMAN_HURT_EXCHANGES) || WINGMAN_HURT_EXCHANGES.length < 4) failures.push('round 19: wingman-hurt exchanges should carry at least 4 variants');
  console.log('round 17 talk content: opening conversation voiced, every entrance line voiced');
}

// Round 15 (Michael's playtest: "hard and easy at the same time" —
// the player soaked ~20 hits, RCK died constantly and never broke
// away). The fixes, pinned as contracts so they cannot silently
// regress: the breakaway is CHARGED by combat, not gated on a
// healthy hull; his hull is 12 with any one hit capped at 3; his
// weapon mirrors the player's upgrades (tier 2 hotter bolts,
// tier 3 his own seeker at 280 — faster than enemy ordnance at
// 235, slower than the player's 400); breakaway kills burst with
// his own bigger blast; and a full player shield + hull is worth
// exactly 6 light hits, not 20.
{
  // The charge fills in combat even at a third of his hull —
  // the old 55% gate is exactly what Michael never saw fire.
  const wm = createWingman({ x: 200, y: 600 }, { w: 26, h: 26 }, 12);
  wm.body.hp = 4; // 33%: below the old gate, above the evade line
  wm.strafeCooldown = 0;
  const foe = { x: 90, y: 300, w: 26, h: 26, hp: 3 };
  const w = { player: { x: 200, y: 600, hp: 3 }, playerTarget: null, boss: null, foes: [foe], hostile: [], width: 393, laneTop: 60, laneBottom: 700 };
  let strafedAt = -1;
  let strafeLine = null;
  for (let i = 0; i < 60 * 40; i += 1) {
    const step = stepWingman(wm, w, 1 / 60);
    if (wm.mode === 'strafe') { strafedAt = i / 60; strafeLine = step.say; break; }
  }
  // The 40s bound is the passive-only worst case: a full
  // repair at the round-20 rate (~6s) plus the 30s passive
  // charge. Live combat fills the meter faster (player hits
  // and his own kills feed it) — Grok measured ~25s gaps.
  check(strafedAt > 0 && strafedAt <= 40, `the charged breakaway never fired at 33% hull (strafedAt ${strafedAt.toFixed(1)}s) — the round-15 regression is back`);
  check(typeof strafeLine === 'string' && strafeLine.length > 0, 'the breakaway fired silent — Michael wants the cool line with it');
  check(wm.strafeMeter === 0, 'the breakaway did not spend its charge');
  // And an empty sky charges nothing.
  const idle = createWingman({ x: 200, y: 600 }, { w: 26, h: 26 }, 12);
  idle.strafeCooldown = 0;
  const empty = { ...w, foes: [] };
  for (let i = 0; i < 60 * 35; i += 1) stepWingman(idle, empty, 1 / 60);
  check(idle.strafeMeter === 0 && idle.mode !== 'strafe', 'the breakaway charged on an empty sky — idling earns the special');
}
{
  const g21 = new Game2A(stubCanvas());
  g21.deployTestMode();
  g21.reset();
  for (let i = 0; i < 60 * 10 && !g21.wingman; i += 1) { g21.playerHitClock = 1; g21.update(1 / 60); }
  check(Boolean(g21.wingman), 'the wingman never launched for the round-15 proofs');
  if (g21.wingman) {
    check(g21.wingman.maxHp === 12, `the wingman hull is ${g21.wingman.maxHp} — round 15 set 12 (at 6, one heavy shot one-shot him)`);
    // One heavy hit (7) lands as 3, never a one-shot. The shot
    // is re-placed on him each frame until one connects: the
    // collisions pass checks shots against the PLAYER's box
    // before his, and a shot placed on a wingman hovering at
    // his formation anchor is sometimes eaten by the player's
    // box first (the flake this fixes — ~1 run in 6 read the
    // cost as 0). Arena fire is cleared per frame so the only
    // shot that can land is the test shot.
    g21.wingmanHitClock = 0;
    const hpBefore = g21.wingman.body.hp;
    let capCost = 0;
    for (let i = 0; i < 30 && capCost === 0 && g21.wingman; i += 1) {
      g21.hostileShots.length = 0;
      g21.hostileShots.push({ x: g21.wingman.body.x, y: g21.wingman.body.y, w: 6, h: 6, vx: 0, vy: 0, damage: 7, projectileKey: 'enemy_missile', life: 999 });
      g21.playerHitClock = 1;
      g21.update(1 / 60);
      if (g21.wingman) capCost = hpBefore - g21.wingman.body.hp;
    }
    check(g21.wingman && capCost === 3, `a 7-damage hit cost the wingman ${g21.wingman ? capCost : 'his life'} — the per-hit cap is 3`);
    // Tier parity, ladder side: xp 3 -> his tier 2 (bolts at 2),
    // xp 5 -> his tier 3 (his own seeker, 280).
    g21.spawnFormation('regulator_drone', false);
    g21.xpLevel = 3;
    check(g21.wingmanTier() === 2, `xp level 3 should put the wingman at tier 2 (got ${g21.wingmanTier()})`);
    let bolt = null;
    for (let i = 0; i < 60 * 12 && !bolt; i += 1) { g21.playerHitClock = 1; g21.update(1 / 60); bolt = g21.bolts.find((b) => b.fromWingman && !b.fromStrafe) ?? null; }
    check(Boolean(bolt) && bolt.damage === 2, `the tier-2 wingman bolt should hit for 2 (got ${bolt ? bolt.damage : 'no bolt'})`);
    g21.xpLevel = 5;
    check(g21.wingmanTier() === 3, `xp level 5 should put the wingman at tier 3 (got ${g21.wingmanTier()})`);
    g21.wingmanRocketClock = 0;
    let rocket = null;
    for (let i = 0; i < 60 * 5 && !rocket; i += 1) { g21.playerHitClock = 1; g21.update(1 / 60); rocket = g21.seekers.find((s) => s.fromWingman) ?? null; }
    check(Boolean(rocket), 'the tier-3 wingman never launched his heat-seeker');
    if (rocket) check(rocket.speed === 280 && rocket.speed > 235 && rocket.speed < 400, `his rocket flies ${rocket.speed} — Michael's spec: faster than enemy rockets (235), slower than the player's seeker (400)`);
    // His explosion is his own: the green sheet, played bigger
    // (round 24). Rounds 15–23 drew him signatures instead —
    // rings, spokes, irregular sparks — and every one read on
    // a phone as stray lines (Michael's play shots). Now a
    // breakaway kill raises ONE burst flagged rck at scale
    // 1.6, and an ordinary kill raises one unflagged burst.
    g21.spawnFormation('regulator_drone', false);
    const his = g21.drones[g21.drones.length - 1];
    his.lastHitByStrafe = true;
    const r0 = g21.rings.length;
    g21.registerKill(his);
    const hisBurst = g21.rings[g21.rings.length - 1];
    check(g21.rings.length - r0 === 1 && hisBurst?.rck === true && (hisBurst?.scale ?? 1) > 1.5, 'a breakaway kill did not raise his big green burst — his kills still do not read as his');
    g21.spawnFormation('regulator_drone', false);
    const plain = g21.drones[g21.drones.length - 1];
    const r1 = g21.rings.length;
    g21.registerKill(plain);
    const plainBurst = g21.rings[g21.rings.length - 1];
    check(g21.rings.length - r1 === 1 && plainBurst?.rck !== true, 'an ordinary kill raised the green burst — the signature must be his alone');
    // The drawn-line signatures are gone from the source, and
    // a kill no longer sprays debris streaks.
    const fsx = await import('node:fs');
    const srcx = fsx.readFileSync(new URL('../src/game/core/Game2A.ts', import.meta.url), 'utf8');
    check(!srcx.includes('strafeFlashes'), 'the drawn strafe flare is back in the source — round 24 replaced it with the green sheet');
    check(!srcx.includes('drawStrafeFlashes'), 'drawStrafeFlashes is back — the asterisk maker must stay deleted');
    const ringBody = srcx.slice(srcx.indexOf('private ring('), srcx.indexOf('private rckBlast('));
    check(!ringBody.includes('spawnDebris'), 'ring() sprays debris again — the little green lines are back on kills');
    check(srcx.includes('EXPLOSION_RCK'), 'drawRing no longer knows the green explosion sheet');
  }
}
{
  // The doctrine number: full shield (3) + hull (3) = 6 light
  // hits to die. Michael counted ~20 before round 15.
  const g22 = new Game2A(stubCanvas());
  g22.deployTestMode();
  g22.reset();
  g22.shieldMax = 3;
  g22.shield = 3;
  let hits = 0;
  while ((g22.player.hp ?? 0) > 0 && hits < 30) { g22.playerHitClock = 0; g22.damagePlayer(1, g22.player.x, g22.player.y); hits += 1; }
  check(hits === 6, `a full player soaked ${hits} light hits — round 15 doctrine is 6 (3 shield + 3 hull)`);
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/game/core/Game2A.ts', import.meta.url), 'utf8');
  check(src.includes('const SHIELD_CAP = 3'), 'the shield cap drifted from 3 — the tankiness fix is a number, pin it');
}

if (failures.length) {
  console.error('rck-wingman-director: FAIL');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(`rck-wingman-director: OK — wingman live and speaking, director made ${g.rckDirector.decisions} decisions across [${[...stretchKeys].join(', ')}], heavy flew.`);
