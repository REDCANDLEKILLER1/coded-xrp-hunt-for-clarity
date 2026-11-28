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
};

export type DirectorDecision = {
  /** The enemy key to send, or null when nothing fits the room. */
  key: string | null;
  /** Multiplier on the normal spawn interval: <1 presses, >1 breathes. */
  cadence: number;
  strategy: DirectorStrategy;
  /** A boss-channel line for the dialogue box, or null. */
  say: string | null;
};

export function createDirector(): DirectorState {
  return { strategy: 'probe', decisions: 0, announced: null, lastKey: null, sameKeyStreak: 0, heavySentAt: 0, openedWave: -1 };
}

const TAUNTS: Record<DirectorStrategy, readonly string[]> = {
  probe: ['Let\'s see how you fly. Sending something light.', 'First contact. I\'m watching your lines.'],
  press: ['My wingman is down. The fleet presses — that was personal.', 'Pressure now. No more cover coming.'],
  hunt: ['You\'re cruising. That ends — hunters out.', 'Too comfortable. I\'m sending the ones that dive.'],
  swarm: ['Numbers, then. Hold the sky if you can.', 'A swarm for a steady hand.'],
  feint: ['One heavy thing, coming down the middle. Deal with it.', 'Feint? No — that one is real.'],
  mercy: ['You\'re flying hurt. I\'ll lighten it — I want a fight, not an execution.', 'Easy, fleet. Let him breathe. The next one won\'t be so kind.'],
};

function strategyFor(world: DirectorWorld, state: DirectorState): DirectorStrategy {
  if (world.playerHull <= 0.3) return 'mercy';
  if (!world.wingmanAlive && state.decisions > 0) return 'press';
  if (world.playerHull >= 0.75 && world.killsThisWave >= 6) return 'hunt';
  if (state.decisions % 7 === 5) return 'swarm';
  if (state.decisions % 7 === 6) return 'feint';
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
  // too long it is DUE, and the director works it back in. Mercy
  // and press outrank theater both times: a hurt player, or a
  // fleet avenging the wingman, has no time for ceremony.
  if (strategy !== 'mercy' && strategy !== 'press' && heavyUnlocked) {
    if (state.openedWave !== world.wave) strategy = 'feint';
    else if ((strategy === 'hunt' || strategy === 'probe') && (state.decisions - state.heavySentAt) >= 8) strategy = 'feint';
  }
  state.strategy = strategy;
  let say: string | null = null;
  if (strategy !== state.announced && strategy !== 'hunt') {
    const pool = TAUNTS[strategy];
    say = pool[state.decisions % pool.length];
    state.announced = strategy;
  }
  if (fits.length === 0) {
    return { key: null, cadence: 1, strategy, say };
  }
  // Feint with no room for the heavy: he SCREENS AND CLEARS —
  // only the cheapest hulls go up, on a slow cadence, so the sky
  // net-drains (kills and escapes free more than he spends) until
  // the big hull fits. The arena never goes quiet while something
  // fits — that is the game's own contract, and a director who
  // stalls the fight to pose is not directing.
  let screenAndClear = false;
  let pool = fits;
  if (strategy === 'feint' && heavyFits) {
    pool = fits.filter((key) => book[key].hull === 'heavy');
  } else if (strategy === 'feint' && heavyUnlocked) {
    screenAndClear = true;
    const cheapest = Math.min(...fits.map((key) => costOf(key)));
    pool = fits.filter((key) => costOf(key) === cheapest);
  } else if (state.sameKeyStreak >= 3 && fits.length > 1) {
    pool = fits.filter((key) => key !== state.lastKey);
  }
  let best = pool[0];
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const key of pool) {
    // A heavy that has not flown in a while is DUE: its score
    // grows until it is sent, so the biggest hull in his book
    // never quietly leaves the game.
    const due = book[key].hull === 'heavy' && (state.decisions - state.heavySentAt) >= 6 ? 4 : 0;
    const s = scoreFor(book[key], costOf(key), strategy) + due + ((state.decisions + key.length) % 3) * 0.01;
    if (s > bestScore) { bestScore = s; best = key; }
  }
  if (best === state.lastKey) state.sameKeyStreak += 1; else { state.lastKey = best; state.sameKeyStreak = 1; }
  if (book[best].hull === 'heavy') { state.heavySentAt = state.decisions; state.openedWave = world.wave; }
  state.decisions += 1;
  const cadence = screenAndClear ? 2.2 : strategy === 'mercy' ? 1.35 : strategy === 'press' ? 0.8 : strategy === 'swarm' ? 0.7 : 1;
  return { key: best, cadence, strategy, say };
}
