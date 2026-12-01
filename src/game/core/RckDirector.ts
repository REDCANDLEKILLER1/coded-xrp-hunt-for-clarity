/**
 * RckDirector — RCK's other body: the mind that commands the fleet.
 *
 * Michael's direction, 2026-11-28: RCK controls every enemy. He
 * sends the waves in whatever order he chooses, picks which ships
 * go out at any time, boss fights and otherwise — and he is TAUGHT
 * every ship first: its flight, its weapons, its abilities. The
 * campaign timeline stays available; he is not chained to it.
 *
 * Same doctrine as the wingman: curated and controlled beats
 * smarter. No model in this loop. The director is a deterministic
 * battle planner working from a ship book — knowledge derived from
 * the live registry (so a new ship is in his book the day it ships)
 * plus a taught role line for every hull he knows by name. His
 * freedom is real but railed: he may only pick ships the wave has
 * unlocked, only what fits the arena budget Game2A hands him, and
 * his pressure is capped — he wants a fight, not an execution.
 *
 * Pure logic, like WingmanPilot: Game2A owns spawning and the
 * arena budget; this module owns the choosing.
 */

import type { EnemyDef } from '../content/types';

export type ShipKnowledge = {
  key: string;
  label: string;
  /** Flight pattern, from the def — how this hull moves. */
  flight: EnemyDef['behavior'];
  /** Seconds between shots, or null for an unarmed hull. */
  fireRate: number | null;
  shotSpeed: number | null;
  /** How this ship fights, when it carries a named doctrine. */
  doctrine: EnemyDef['doctrine'] | null;
  hp: number;
  speed: number;
  score: number;
  minWave: number;
  /** Size class — light, medium, heavy. The heavy is a set piece:
   *  it flies with a wing and the whole arena feels it. */
  hull: string;
  /** What this ship is FOR, in his tactics — taught per hull where
   *  a line exists, derived from flight + armament otherwise. */
  role: string;
  /** Rough threat 0..1, derived from armament, hull and speed. */
  threat: number;
};

/** Taught roles for the hulls he knows by name. A ship not listed
 *  here still enters his book — its role is derived, and a taught
 *  line can be added the day someone names its job. */
const TAUGHT_ROLES: Record<string, string> = {
  regulator_drone: 'The line. Cheap, sine-weaving, pressure doctrine — steady fire that holds the sky while heavier hulls work.',
  fog_raider: 'Straight-line burst gunner. Send it down a lane the player has started trusting.',
  whale_scout: 'Zigzag salvo hull, tougher than it looks. Area denial — its spread owns a whole band.',
  rug_fighter: 'The diver. Broadside on the way down; the hull you send when you mean it.',
};

function deriveRole(def: EnemyDef): string {
  const armed = def.fireRate !== undefined;
  switch (def.behavior) {
    case 'dive': return armed ? 'Diving gunner — commits to a line and shoots on the way down.' : 'Dive bomber — no gun, all momentum.';
    case 'sine': return armed ? 'Weaving shooter — hard to track, keeps pressure sideways.' : 'Weaver — fills space on a curve.';
    case 'zigzag': return armed ? 'Erratic gun platform — unpredictable lanes, steady fire.' : 'Erratic mover — breaks aim by never holding a line.';
    default: return armed ? 'Straight-line shooter — honest pressure down the field.' : 'Straight mover — screen and collision threat.';
  }
}

/** Build his book from the live registry. Called with the real
 *  ENEMIES table; every hull in the game is a hull he knows. */
export function buildShipBook(enemies: Record<string, EnemyDef>): Record<string, ShipKnowledge> {
  const book: Record<string, ShipKnowledge> = {};
  for (const [key, def] of Object.entries(enemies)) {
    const armed = def.fireRate !== undefined;
    const threat = Math.max(0, Math.min(1,
      (armed ? 0.35 : 0.05)
      + Math.min(0.3, def.hp / 40)
      + Math.min(0.2, def.baseSpeed / 600)
      + (def.behavior === 'dive' ? 0.15 : 0),
    ));
    book[key] = {
      key,
      label: def.label,
      flight: def.behavior,
      fireRate: def.fireRate ?? null,
      shotSpeed: def.projectileSpeed ?? null,
      doctrine: def.doctrine ?? null,
      hp: def.hp,
      speed: def.baseSpeed,
      score: def.score,
      minWave: def.minWave,
      hull: def.hull,
      role: TAUGHT_ROLES[key] ?? deriveRole(def),
      threat,
    };
  }
  return book;
}

export type DirectorStrategy = 'probe' | 'press' | 'hunt' | 'swarm' | 'feint' | 'mercy';

export type DirectorState = {
  strategy: DirectorStrategy;
  decisions: number;
  /** The last strategy he announced, so taunts don't repeat. */
  announced: DirectorStrategy | null;
  lastKey: string | null;
  sameKeyStreak: number;
  /** Decision index of the last heavy sent (0 = treated as just
   *  sent at the start, so a run does not open heavy twice). */
  heavySentAt: number;
  /** The wave whose heavy opener has been spent. The heavy opens
   *  EVERY wave that has one unlocked — spent only when a heavy
   *  actually launches, never by merely intending it. */
  openedWave: number;
  /** Rotation counter for his boss-fight lines, so the flagship
   *  speaks in turn instead of repeating itself. */
  bossLines: number;
  /** Decision index when each hull last flew. Absence is
   *  pressure: a hull he was taught that never flies is a cast
   *  member cut from the show, so scores lean harder the longer
   *  a hull sits — and a badly-due medium can make him HOLD a
   *  spawn slot for the one beat it takes a second slot to free
   *  (see the reserve rule in directorDecide). */
  lastSentAt: Record<string, number>;
  /** Consecutive reserve waits spent. Bounded, so the reserve
   *  can never become the stall the game forbids. */
  waits: number;
  /** Decision index when the current press began (-1 = not
   *  pressing). Press is a grief BEAT after his wingman falls,
   *  not a life sentence: it used to hold for the rest of the
   *  run (54-108 s of every run Grok measured), and the rest of
   *  the strategy list barely played. */
  pressSince: number;
  /** Consecutive decisions the feint override has held the
   *  strategy, and the cooldown before it may force feint
   *  again. The override exists to open each wave with its
   *  heavy; unbounded, in a campaign sky where authored hulls
   *  hold the arena for minutes, it held 'feint' for 56% of a
   *  twelve-minute run (round 6) — a beat became the song. */
  feintRun: number;
  feintCooldown: number;
  /** Living-lines memory (round 15 addendum): how often each of
   *  his director lines has ever been heard; Game2A persists and
   *  seeds it, same as the wingman's. */
  lineUse: Record<string, number>;
};

export type DirectorWorld = {
  wave: number;
  /** Player hull 0..1. */
  playerHull: number;
  /** Kills so far this wave vs escapes — his read on how it goes. */
  killsThisWave: number;
  escapedThisWave: number;
  /** His own wingman body: still flying beside the player? */
  wingmanAlive: boolean;
  /** Enemies currently on the field. */
  fieldCount: number;
  /** Player hit points left, absolute (optional: older callers
   *  pass only the fraction). Mercy is "one hit from death" —
   *  on a 2-hp hull that is a hull fraction of 0.5, which no
   *  fraction line at 1/3 can ever see. */
  playerHp?: number;
};

export type DirectorDecision = {
  /** The enemy key to send, or null when nothing fits the room. */
  key: string | null;
  /** Multiplier on the normal spawn interval: <1 presses, >1 breathes. */
  cadence: number;
  strategy: DirectorStrategy;
  /** A boss-channel line for the dialogue box, or null. */
  say: string | null;
  /** How many hulls this decision sends. One, except a swarm,
   *  which is a swarm: several cheap hulls on one order. */
  count: number;
};

export function createDirector(lineUse: Record<string, number> = {}): DirectorState {
  return { strategy: 'probe', decisions: 0, announced: null, lastKey: null, sameKeyStreak: 0, heavySentAt: 0, openedWave: -1, bossLines: 0, lastSentAt: {}, waits: 0, pressSince: -1, feintRun: 0, feintCooldown: 0, lineUse };
}

/** Living-lines pick (round 15 addendum): weighted by lifetime
 *  hearings, so fresh variants surface the more the game is
 *  played and no line rides the rotation on rails. */
function pickLiving(pool: readonly string[], state: DirectorState): string {
  let total = 0;
  const weights = pool.map((line) => {
    const w = 1 / (1 + (state.lineUse[line] ?? 0));
    total += w;
    return w;
  });
  let roll = Math.random() * total;
  let line = pool[pool.length - 1];
  for (let i = 0; i < pool.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) { line = pool[i]; break; }
  }
  state.lineUse[line] = (state.lineUse[line] ?? 0) + 1;
  return line;
}

/** His voice from the flagship during boss fights — the director
 *  does not go silent just because the fight has a name. Entrance
 *  lines and halfway lines, rotated by his own counter. */
const BOSS_FIGHT_LINES: readonly string[] = [
  'You face my flagship now. Everything before was the rehearsal.',
  'The fleet steps back. This one is mine to fly.',
  'Come up, then. Let\'s see what the wing taught you.',
  'I built this flagship to be beaten by exactly one pilot. Prove it\'s you.',
  'No fleet, no tricks. Just the flagship and the pilot who found her.',
];
const BOSS_FIGHT_HALF_LINES: readonly string[] = [
  'Half my flagship gone and you\'re still standing. Noted — and answered.',
  'You fly better angry. So do I.',
  'Halfway through my flagship. The other half has opinions.',
  'Damage reports coming in like weather. Keep flying, pilot.',
];

export function directorBossLine(state: DirectorState, half: boolean): string {
  const pool = half ? BOSS_FIGHT_HALF_LINES : BOSS_FIGHT_LINES;
  const line = pickLiving(pool, state);
  state.bossLines += 1;
  return line;
}

const TAUNTS: Record<DirectorStrategy, readonly string[]> = {
  probe: ['Let\'s see how you fly. Sending something light.', 'First contact. I\'m watching your lines.', 'A gentle question first. Answer it.'],
  press: ['My wingman is down. The fleet presses — that was personal.', 'Pressure now. No more cover coming.', 'You hurt my wingman. The fleet takes that personally.'],
  hunt: ['You\'re cruising. That ends — hunters out.', 'Too comfortable. I\'m sending the ones that dive.', 'Steady hands get hunters. House rule.'],
  swarm: ['Numbers, then. Hold the sky if you can.', 'A swarm for a steady hand.', 'Let\'s see you count fast. Swarm out.', 'Swarm protocol. Drown the lane.', 'Every hull I have. All at once.'],
  feint: ['One heavy thing, coming down the middle. Deal with it.', 'Feint? No — one heavy thing, and it is real.', 'Something heavy just left the dock. Middle lane. Good luck.'],
  mercy: ['You\'re flying hurt. I\'ll lighten it — I want a fight, not an execution.', 'Easy, fleet. Let him breathe. The next one won\'t be so kind.', 'Pull back a step, fleet. A beaten pilot teaches me nothing.'],
};

/** The mercy line. Hulls are DISCRETE: on the 3-hp starter ship
 *  the last hit point you can sit on alive is 1/3 ≈ 0.333 — so a
 *  0.30 threshold is a door nobody alive can ever walk through,
 *  and mercy simply never fired in real play (Grok's playtest,
 *  2026-11-28). A third of the hull, on any ship, is flying hurt. */
const MERCY_HULL = 1 / 3;

/** How long press holds after the wingman falls, in decisions
 *  (roughly one per second of spawn clock: ~20-30 s of grief,
 *  then the rotation resumes — Grok's round-1 fix direction). */
const PRESS_SPAN = 24;

/** The feint override's leash, in decisions: it may hold the
 *  strategy for this many decisions running while the sky
 *  drains for the heavy, then it cools down for this many
 *  before it may force feint again. The heavy stays DUE the
 *  whole time — the override just has to re-ask, so the
 *  rotation (hunt, swarm, the rhythm beats) plays between
 *  attempts instead of one screen-and-clear note held for
 *  minutes (round 6: feint was 56% of campaign time). */
const FEINT_RUN_MAX = 3;
const FEINT_COOLDOWN = 12;

function strategyFor(world: DirectorWorld, state: DirectorState): DirectorStrategy {
  if (world.playerHull <= MERCY_HULL || world.playerHp === 1) return 'mercy';
  if (!world.wingmanAlive && state.decisions > 0) {
    if (state.pressSince < 0) state.pressSince = state.decisions;
    if (state.decisions - state.pressSince <= PRESS_SPAN) return 'press';
  } else if (world.wingmanAlive) {
    state.pressSince = -1;
  }
  // The rhythm beats sit ABOVE the hunt mood: the swarm and the
  // feint are his scheduled variety, one in every seven orders.
  // They used to rank below the kill-streak check, so a player
  // flying well — exactly the player the swarm exists for —
  // never saw one (measured: 48 hunt decisions, zero swarms).
  if (state.decisions % 7 === 5) return 'swarm';
  if (state.decisions % 7 === 6) return 'feint';
  if (world.playerHull >= 0.75 && world.killsThisWave >= 6) return 'hunt';
  return world.wave <= 1 && state.decisions < 4 ? 'probe' : 'hunt';
}

/** Score a hull for a strategy. Deterministic: same world, same
 *  book, same pick — his choices are auditable, not weather. */
function scoreFor(ship: ShipKnowledge, cost: number, strategy: DirectorStrategy): number {
  switch (strategy) {
    case 'probe': return 10 - cost * 2 - ship.threat * 4;
    case 'mercy': return 10 - ship.threat * 10 - cost;
    case 'press': return ship.threat * 6 + (ship.fireRate ? 2 : 0) + (ship.doctrine === 'burst' || ship.doctrine === 'salvo' ? 1.5 : 0);
    case 'hunt': return (ship.flight === 'dive' ? 5 : 0) + ship.threat * 5 + ship.speed / 120 + (ship.doctrine === 'burst' || ship.doctrine === 'salvo' ? 1.5 : 0);
    case 'swarm': return 10 - cost * 3;
    case 'feint': return cost * 3 + ship.hp / 8;
  }
}

/**
 * Choose the next ship to send. The rails, in order: only hulls
 * the wave has unlocked (minWave), only what fits the room
 * Game2A's arena budget allows, and never the same hull more than
 * three decisions running unless it is the only thing that fits —
 * variety is doctrine, not decoration.
 */
export function directorDecide(
  state: DirectorState,
  book: Record<string, ShipKnowledge>,
  world: DirectorWorld,
  room: number,
  costOf: (key: string) => number,
  available: readonly string[],
): DirectorDecision {
  let strategy = strategyFor(world, state);
  const fits = available.filter((key) => book[key] && costOf(key) <= room);
  const heavyUnlocked = available.some((key) => book[key] && book[key].hull === 'heavy');
  const heavyFits = fits.some((key) => book[key].hull === 'heavy');
  // The opener: every wave that has a heavy unlocked opens with
  // it — good theater, and it keeps the heavy a real part of the
  // game instead of a rumor. And when the heavy has been absent
  // too long it is DUE, and the director works it back in. Only
  // mercy outranks theater: a hurt player gets air. Press does
  // NOT cancel the opener — the wingman dies in most runs, and
  // when press swallowed the opener the heavy all but left the
  // game (Grok's playtest: wave 3 saw two heavies in two minutes,
  // the first at 98 seconds). The fleet can grieve and still
  // field its flagship hull once a wave.
  if (state.feintCooldown > 0) state.feintCooldown -= 1;
  if (strategy !== 'mercy' && heavyUnlocked && state.feintCooldown <= 0) {
    if (state.openedWave !== world.wave) strategy = 'feint';
    else if ((strategy === 'hunt' || strategy === 'probe') && (state.decisions - state.heavySentAt) >= 8) strategy = 'feint';
  }
  if (strategy === 'feint') {
    state.feintRun += 1;
    if (state.feintRun >= FEINT_RUN_MAX) { state.feintRun = 0; state.feintCooldown = FEINT_COOLDOWN; }
  } else {
    state.feintRun = 0;
  }
  state.strategy = strategy;
  const prevAnnounced = state.announced;
  let say: string | null = null;
  if (strategy !== state.announced) {
    const pool = TAUNTS[strategy];
    say = pickLiving(pool, state);
    state.announced = strategy;
  }
  // The feint line is a PROMISE — "One heavy thing, coming down
  // the middle" — and a promise is only kept by a heavy actually
  // launching. The rhythm feint used to announce it at waves 1-2,
  // where no heavy exists, and on screen-and-clear decisions
  // where the pick was a drone (Grok, both rounds: the line lied
  // in every run). So a feint announcement is held until the
  // pick is known: if this decision does not send a heavy, the
  // line is swallowed and the announcement un-spent, so it can
  // land WITH the whale when the whale actually comes.
  const feintSayPending = strategy === 'feint' && say !== null;
  const settleSay = (sentHeavy: boolean): void => {
    if (feintSayPending && !sentHeavy) {
      say = null;
      state.announced = prevAnnounced;
    }
  };
  if (fits.length === 0) {
    settleSay(false);
    return { key: null, cadence: 1, strategy, say, count: 1 };
  }
  // Mercy means LIGHTEN — and a heavy is never light. Under mercy
  // the heavy hulls leave the table entirely: no opener, no due
  // bonus, no streak accident can put one over a hurt player.
  const pickable = strategy === 'mercy' ? fits.filter((key) => book[key].hull !== 'heavy') : fits;
  if (pickable.length === 0) {
    settleSay(false);
    return { key: null, cadence: 1.35, strategy, say, count: 1 };
  }
  // The reserve. Spawn slots free one at a time as single kills
  // land, and a decider who must always spend the slot the
  // instant it opens can only ever afford the cheapest hull —
  // measured in harness play: 25 decisions, the mediums flew
  // almost never, because at the decision instant the room was
  // always exactly one slot. The game's own formation picker
  // already waits a beat (its ARENA_FULL_RETRY) rather than
  // downgrade; the director does the same, on rails: only when
  // his best non-heavy pick is badly DUE (absent 8+ decisions)
  // and merely doesn't fit yet, never under mercy (a hurt player
  // gets help now), feint (the heavy has its own machinery) or
  // swarm (volume now is the point), and never more than three
  // waits running — after that he sends what fits. The field is
  // loaded whenever this fires (that is WHY the room is small),
  // so the fight itself never pauses.
  if (strategy !== 'mercy' && strategy !== 'feint' && strategy !== 'swarm' && state.waits < 3) {
    let bestAny: string | null = null;
    let bestAnyScore = Number.NEGATIVE_INFINITY;
    for (const key of available) {
      if (!book[key] || book[key].hull === 'heavy') continue;
      const absent = state.decisions - (state.lastSentAt[key] ?? -999);
      const s = scoreFor(book[key], costOf(key), strategy) + Math.min(2, Math.max(0, absent - 5) * 0.2);
      if (s > bestAnyScore) { bestAnyScore = s; bestAny = key; }
    }
    if (bestAny && costOf(bestAny) > room && (state.decisions - (state.lastSentAt[bestAny] ?? -999)) >= 8) {
      state.waits += 1;
      settleSay(false);
      return { key: null, cadence: 1, strategy, say, count: 1 };
    }
  }
  // Feint with no room for the heavy: he SCREENS AND CLEARS —
  // only the cheapest hulls go up, on a slow cadence, so the sky
  // net-drains (kills and escapes free more than he spends) until
  // the big hull fits. The arena never goes quiet while something
  // fits — that is the game's own contract, and a director who
  // stalls the fight to pose is not directing.
  let screenAndClear = false;
  let pool = pickable;
  if (strategy === 'feint' && heavyFits) {
    pool = fits.filter((key) => book[key].hull === 'heavy');
  } else if (strategy === 'feint' && heavyUnlocked) {
    screenAndClear = true;
    const cheapest = Math.min(...pickable.map((key) => costOf(key)));
    pool = pickable.filter((key) => costOf(key) === cheapest);
  } else if (state.sameKeyStreak >= 3 && pickable.length > 1) {
    pool = pickable.filter((key) => key !== state.lastKey);
  }
  let best = pool[0];
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const key of pool) {
    // A heavy that has not flown in a while is DUE: its score
    // grows until it is sent, so the biggest hull in his book
    // never quietly leaves the game. (Never under mercy — the
    // pool above already removed heavies there; this guard is
    // the second lock on that door.)
    const due = strategy !== 'mercy' && book[key].hull === 'heavy' && (state.decisions - state.heavySentAt) >= 6 ? 4 : 0;
    // Absence pressure for every hull, not just the heavy: the
    // longer a ship sits, the harder its score leans, so when a
    // real choice exists the rotation actually rotates.
    const dueAll = Math.min(2, Math.max(0, (state.decisions - (state.lastSentAt[key] ?? -999)) - 5) * 0.2);
    const s = scoreFor(book[key], costOf(key), strategy) + due + dueAll + ((state.decisions + key.length) % 3) * 0.01;
    if (s > bestScore) { bestScore = s; best = key; }
  }
  if (best === state.lastKey) state.sameKeyStreak += 1; else { state.lastKey = best; state.sameKeyStreak = 1; }
  if (book[best].hull === 'heavy') { state.heavySentAt = state.decisions; state.openedWave = world.wave; state.feintRun = 0; }
  state.lastSentAt[best] = state.decisions;
  state.waits = 0;
  state.decisions += 1;
  const cadence = screenAndClear ? 2.2 : strategy === 'mercy' ? 1.35 : strategy === 'press' ? 0.8 : strategy === 'swarm' ? 0.7 : 1;
  // A swarm is a swarm: one order sends several of the cheap hull
  // he picked, as many as the room pays for, up to three. (One
  // drone at a faster clock was a queue, not a swarm — Grok's
  // playtest again.)
  let count = 1;
  if (strategy === 'swarm' && book[best].hull !== 'heavy') {
    count = Math.max(1, Math.min(3, Math.floor(room / Math.max(1, costOf(best)))));
  }
  settleSay(book[best].hull === 'heavy');
  return { key: best, cadence, strategy, say, count };
}

/** Every director line, exported for the voice generator (round 13). */
export const DIRECTOR_VOICE_LINES: readonly string[] = [
  ...BOSS_FIGHT_LINES, ...BOSS_FIGHT_HALF_LINES,
  ...Object.values(TAUNTS).flat(),
];
