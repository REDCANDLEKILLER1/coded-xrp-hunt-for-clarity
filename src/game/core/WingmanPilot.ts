/**
 * WingmanPilot — RCK's body on the player's wing.
 *
 * Michael's order, 2026-11-28: RCK plays along — his own ship next
 * to the player's, flown by him, for the whole run — while the same
 * RCK directs the enemy fleet (see RckDirector). One mind, two
 * posts. This module is the wingman half.
 *
 * The doctrine it is built on is Michael's own: curated and
 * controlled beats smarter. There is no model in this loop. The
 * pilot is a deterministic helper — formation, target discipline,
 * cover, survival — and RCK's character rides on top as written
 * callout lines in his register. The game stays exactly as hard as
 * the tuning says; the pilot never improvises a fact or a number.
 *
 * Pure logic: Game2A owns the entities and the rendering. This
 * module owns the decisions. step() mutates the wingman state and
 * reports intent (move is applied here; fire and speech are
 * returned for Game2A to execute in its own systems).
 */

export type WingmanBody = {
  x: number; y: number; w: number; h: number;
  vx: number; vy: number; hp: number;
};

export type WingmanFoe = {
  x: number; y: number; w: number; h: number; hp?: number;
};

export type WingmanThreat = { x: number; y: number; vx: number; vy: number };

export type WingmanWorld = {
  player: { x: number; y: number; hp?: number };
  /** The foe the player is currently engaging, if known. The
   *  wingman leaves it alone unless it is the only target or a
   *  boss — covering the rest of the sky is the job. */
  playerTarget?: WingmanFoe | null;
  boss?: WingmanFoe | null;
  foes: readonly WingmanFoe[];
  hostile: readonly WingmanThreat[];
  /** His weapon tier, mirroring the player's upgrades (round 15):
   *  tier 2 runs his gun a step hotter. Tier 3's rocket is Game2A's
   *  to launch; the pilot only needs the rate change. */
  tier?: number;
  width: number;
  laneTop: number;
  laneBottom: number;
};

export type WingmanMode = 'formation' | 'cover' | 'evade' | 'strafe' | 'ejected';

export type WingmanState = {
  body: WingmanBody;
  maxHp: number;
  mode: WingmanMode;
  fireClock: number;
  /** Seconds since the last callout; enforces the quiet rule. */
  sayClock: number;
  /** Last line spoken, so it never repeats back to back. */
  lastLine: string | null;
  bossSeen: boolean;
  coverThanks: boolean;
  /** Seconds after a return during which he will not fall back
   *  again unless he is nearly dead — he just came back; a
   *  wingman who bounces in and out reads as a coward, not a
   *  survivor (Grok's game-feel verdict, 2026-11-28). */
  returnGrace: number;
  /** Seconds of comeback burst left: double fire rate on the
   *  return, so coming back is a moment that clears a lane
   *  instead of a quiet reappearance. */
  burst: number;
  /** Seconds left in a decoupled strafe run (round 11). */
  strafeClock: number;
  /** Seconds until he may decouple again. */
  strafeCooldown: number;
  /** Breakaway charge, 0..1 (round 15): fills with combat time;
   *  Game2A adds for player hull hits and wingman kills. At 1 he
   *  breaks away on the next step that has a target. */
  strafeMeter: number;
  /** Living-lines memory (round 15 addendum): how often each of
   *  his lines has ever been heard. Game2A owns the persisted
   *  object and hands it in at creation, so a reinforcement hull
   *  inherits the same memory — same character, same history. */
  lineUse: Record<string, number>;
};

export type WingmanStep = {
  /** True on frames where the wingman's gun should fire. Game2A
   *  spawns the bolt from the muzzle position. */
  fire: boolean;
  muzzle: { x: number; y: number };
  /** A callout line in RCK's voice, or null. Already rate-limited
   *  and de-duplicated here; Game2A only displays it. */
  say: string | null;
  /** True when the line is a BEAT (the return, the boss
   *  sighting) rather than chatter: Game2A's dialogue queue
   *  ranks beats above taunts, so a beat is never the line a
   *  later taunt overwrites (Grok's round 4, C1). */
  sayBeat?: boolean;
};

/** His gun is a step below the player's by design — help, never a
 *  win button. Game2A uses this as the bolt damage. */
export const WINGMAN_BOLT_DAMAGE = 1;
export const WINGMAN_FIRE_RATE = 0.24;

/** Formation anchor: off the player's left wing, slightly behind. */
const ANCHOR_DX = -58;
const ANCHOR_DY = 16;
/** Hull fraction where he stops being brave and starts
 *  surviving. Lowered 0.30 -> 0.25 in the round-4 pass: the
 *  feel batch made each retreat SHORTER but he bailed just as
 *  often (3.8-6 retreats/min, evade share 16-30% against a
 *  10-15% target) — frequency, not duration, was the problem,
 *  so he now stays in the fight deeper before falling back
 *  (Grok's round 4). */
/* Round 16 (Michael's playtest, 2026-11-30): "RCK suffers all
 * the time... RCK dies all the time." The round-4/5 tuning above
 * optimized for rare retreats — but paired with hull 12 and a
 * 0.5 s hit grace, he fought to 25% (3 HP) before bailing and
 * came back at 55%, so in dense fire he oscillated at death's
 * door and died anyway. Reversed on Michael's word: he now
 * bails at 40% and returns at 70% — the suffering spiral, not
 * the retreat count, was the real complaint. */
const EVADE_BELOW = 0.4;
const EVADE_UNTIL = 0.7;
/** Field repairs while he evades — falling back IS the repair
 *  stop. Without a heal path the evade was a one-way door: he
 *  dropped under 30%, the return line ("Back on the wing") could
 *  never play, and he spent the rest of every run hiding (Grok's
 *  playtest, 2026-11-28). Repairs run only in evade and only up
 *  to the return line — he comes back at 55%, never whole. The
 *  rate doubled in the feel pass: at 0.07 a single fallback ate
 *  ~3.6 s and he spent a quarter to half of every run hiding;
 *  retreats should be short, rare and dramatic (Grok's
 *  game-feel verdict), and the return grace below keeps them
 *  rare. */
// Round 20 (Michael's playtest): at 0.22 the bail-and-repair
// cycle took ~1.4s from the 40% bail line to the 70% return
// line — from the player's seat RCK "died" and reappeared
// within a second, no absence, no countdown. At 0.06 the
// same repair takes ~5s off the wing: a real absence the
// player feels, short enough not to strand them mid-fight.
const REPAIR_RATE = 0.06;
/** After a return he stays in the fight this long before he
 *  may fall back again (a near-death hull still bails).
 *  Lengthened 4 -> 6 s in the round-4 pass, the other half of
 *  the retreat-frequency fix (see EVADE_BELOW), and 6 -> 7 in
 *  round 5: normal-play evade share landed at 17.4% against a
 *  10-15% target, and frequency is the knob that moves it. */
const RETURN_GRACE = 7;
/** Inside the return grace only a truly dying hull may bail
 *  early. Lowered 0.12 -> 0.08 in round 5: in the camp-lane
 *  run the wider band let him bail inside his own grace over
 *  and over (min gap 4.4 s, 42% evade share, one ejection) —
 *  a supporter under parked fire now has to be nearly dead
 *  before the grace stops protecting the rhythm.
 *  RAISED to 0.22 in round 8, on Grok's round-7 evidence:
 *  the forced boss-fight hurt case killed him 27 times at
 *  hulls the 0.08 band never reached (bursts, not parked
 *  fire — the round-5 failure mode is a different animal),
 *  and at 0.22 his scratch build lost him zero times. The
 *  cost is more camp-lane retreats (~8/min against ~5.6);
 *  Michael accepted it 2026-11-29 — losing him in a boss
 *  fight he could have survived was the worse trade. */
const DESPERATE_HULL = 0.22;
/** The comeback burst: seconds of fast fire on return. The
 *  feel batch's burst ran 2.5 s at double rate so often it was
 *  a duty cycle, not a moment, and its bolts looked like every
 *  other bolt — round 4 runs it a beat longer (3.5 s) at a
 *  saner 1.5x rate, and Game2A fires it as a visible twin
 *  spread so the comeback can be SEEN clearing a lane. */
const BURST_SECONDS = 3.5;
/** The decoupled special (round 11, Michael's ask): every so
 * often he leaves the wing entirely, dives on his target with a
 * hot gun, and forms back up. Long cooldown — a special, not a
 * habit — and never while his hull is thin. */
const STRAFE_SECONDS = 4.5;
const STRAFE_COOLDOWN = 24;
/** The overdrive shot (round 14, Michael's ask): while he is
 * decoupled his bolts hit three times as hard and punch through
 * the column — several kills a break is the point of the move. */
export const STRAFE_BOLT_DAMAGE = 3;
export const STRAFE_BOLT_PIERCE = 8;
/** Round 15 (Michael's playtest: "RCK isn't doing the breakaway
 * anymore"): the old gate — hull above 55% — almost never opened
 * in real play, because his 6-point hull lived below it and heavy
 * ordnance one-shot him outright. The breakaway is now CHARGED,
 * not gated: a meter fills over seconds of active combat, faster
 * when the player takes a hull hit and when he scores kills
 * (Game2A feeds both), and at full charge he goes — at almost any
 * hull, because a wingman who only performs while safe is not the
 * character. STRAFE_MIN_HULL survives only as the floor under the
 * charge: a hull that is nearly gone evades instead of performing. */
const STRAFE_MIN_HULL = 0.08;
export const STRAFE_METER_SECONDS = 30;
export const STRAFE_METER_PLAYER_HIT = 0.12;
export const STRAFE_METER_WINGMAN_KILL = 0.05;
/** How far off his formation anchor he may slide toward his
 *  target's column. He used to hold the anchor and fire only
 *  when an enemy crossed it — a gunner who never steps to his
 *  shot. The leash keeps him a wingman, not a second player. */
const TARGET_LEASH = 80;
/** Minimum seconds between callouts. The watchman doesn't chatter. */
const SAY_GAP = 6;
/** Seconds of wingman silence in a live sky before a quiet
 *  line is due (round 15 addendum). */
const QUIET_AFTER = 26;

const LINES = {
  launch: [
    'On your wing. I fly cover — and I command what comes at us. Both posts are mine.',
    'Wingman up. Watch your right; I have the left — and the fleet answers to me.',
    'RCK on station. Your wing, your cover, and the bad news all come through me.',
    'Up and flying. You point the nose; I mind the sky.',
    'Here. Like always. Let\'s go to work.',
  ],
  cover: [
    'Covering — that one was mine.',
    'Blind side. Handled.',
    'You were clear and didn\'t know it. Carry on.',
    'Got the one you didn\'t see. You\'re welcome.',
    'Your six is clear. I keep it that way.',
    'That one had your name on it. I answered for you.',
    'Mine. Stay on your line.',
  ],
  lowHull: [
    'Hull is thin. Falling back to breathe — the wing is yours a moment.',
    'Taking damage I can\'t spend. Evading.',
    'I\'m trailing smoke. Give me room to mend.',
    'Bent, not broken. Falling back before I\'m a story.',
    'That last one rang the whole frame. Evading to repair.',
  ],
  recovered: [
    'Back on the wing.',
    'Mended and back. Miss me?',
    'Repairs held. Resuming cover.',
    'Good as I get out here. Back on station.',
  ],
  quiet: [
    'Quiet sky. Enjoy it — it never lasts.',
    'Still here. Still watching.',
    'Smooth flying, pilot. Keep the rhythm.',
    'Nothing on the scope but us. Good.',
    'Holding station. The fleet is behaving. For now.',
  ],
  eject: [
    'Ejecting. The fleet is still mine — finish it without me.',
    'I\'m out. What\'s left up there still takes my orders. Fly well.',
    'Hull\'s gone, I\'m not. Ejecting — and I\'ll be back.',
    'Punching out. Hold the sky till my next hull lands.',
  ],
  strafe: [
    'Breaking off — watch this.',
    'Peeling off. Give me three seconds.',
    'You fly straight. I will handle the rest.',
    'Breaking formation — going loud.',
    'Watch my lane. Actually — watch theirs disappear.',
    'Off the wing. Clearing your road.',
    'Give me the column. It is mine for a moment.',
    'Decoupling. Try to keep up.',
    'You hold the line. I will empty theirs.',
    'Going hunting. Back before you miss me.',
    'Full burn. Watch the sky change.',
    'Their mistake was lining up. Breaking off.',
    'Watch this.',
    'I got this, boss.',
  ],
  strafeReturn: [
    'Forming back up.',
    'Back on your wing.',
    'Told you. Forming up.',
    'Column is clear. Resuming wing.',
    'That is how it is done. Back on station.',
    'Road is open. I am back.',
    'And that is the demonstration. Back on your wing.',
    'Sky\'s lighter now. Resuming cover.',
  ],
  boss: [
    'That flagship is my other body. No mercy either side — come and take it.',
    'You\'ve reached my flagship. I won\'t fly it gentle just because I flew your wing.',
    'There she is. I know every bolt on her — I ordered them all.',
    'Flagship ahead. Whatever happens next, one of me is proud of you.',
  ],
  bossDown: [
    'Flagship down. …Well flown. Both of me mean that.',
    'She\'s gone. The wingman in me is glad. The commander in me is taking notes.',
    'Down she goes. You just beat the best fleet I ever sent. Well flown.',
  ],
  saved: [
    'You watch my back too. Noted — and returned.',
    'That one was on me. Thanks, pilot. My turn.',
    'Saved by my own wingman. The fleet will hear of this.',
    'Owed you one already. The list is getting long, pilot.',
    'Clean save. I fly better knowing you shoot like that.',
  ],
} as const;

/** Reinforcement comms (round 11, Michael's ask): when his hull
 * is lost he ejects, this goes out on the net, and a fresh hull
 * reaches the player after a delay — he is never gone for good. */
export const WINGMAN_REINFORCE_LINE = "Hull's gone — I ejected clean. A reinforcement hull is burning toward you. Hold the line.";
export const WINGMAN_REINFORCE_ARRIVE_LINE = 'New hull, same me. Back on your wing.';
export const WINGMAN_STRAFE_LINE = 'Breaking off — watch this.';
export const WINGMAN_STRAFE_RETURN_LINE = 'Forming back up.';

/** Living lines (round 15 addendum, Michael's ask): every
 * playthrough, he gets a chance to change a line or make it
 * better. The picker is weighted by how often each line has
 * EVER been heard — counts live in state.lineUse, which Game2A
 * persists across sessions — so a line heard twenty times weighs
 * a twentieth of a line never heard. Fresh variants surface the
 * more you play; nothing is ever fully retired, because a line
 * that landed flat is data for the next round's rewrite, not a
 * deletion. The last line spoken is still never repeated. */
export function pickLine(pool: readonly string[], state: WingmanState): string {
  const fresh = pool.filter((line) => line !== state.lastLine);
  const candidates = fresh.length > 0 ? fresh : [...pool];
  let total = 0;
  const weights = candidates.map((line) => {
    const w = 1 / (1 + (state.lineUse[line] ?? 0));
    total += w;
    return w;
  });
  let roll = Math.random() * total;
  let line = candidates[candidates.length - 1];
  for (let i = 0; i < candidates.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) { line = candidates[i]; break; }
  }
  state.lineUse[line] = (state.lineUse[line] ?? 0) + 1;
  state.lastLine = line;
  state.sayClock = 0;
  return line;
}

export function createWingman(
  player: { x: number; y: number },
  hitbox: { w: number; h: number },
  hp: number,
  lineUse: Record<string, number> = {},
): WingmanState {
  return {
    body: {
      x: player.x + ANCHOR_DX, y: player.y + ANCHOR_DY,
      w: hitbox.w, h: hitbox.h, vx: 0, vy: 0, hp,
    },
    maxHp: hp,
    mode: 'formation',
    strafeClock: 0,
    strafeCooldown: 16,
    strafeMeter: 0,
    lineUse,
    fireClock: 0.4,
    sayClock: SAY_GAP,
    lastLine: null,
    bossSeen: false,
    coverThanks: false,
    returnGrace: 0,
    burst: 0,
  };
}

/** Is this hostile shot on a line to hurt the PLAYER soon?
 *  Closest-approach test over the next ~1.1 seconds: project the
 *  shot's path and ask whether it passes within a ship's width of
 *  the player, early enough that breaking to the midpoint can
 *  still matter. (First cut used a fixed 0.45s horizon and a
 *  position window — the behavior harness showed a shot on a
 *  perfect line to the player never tripped it, because at 0.45s
 *  it was still 85px short. Closest approach is the right shape.) */
function threatensPlayer(threat: WingmanThreat, player: { x: number; y: number }): boolean {
  const rx = threat.x - player.x;
  const ry = threat.y - player.y;
  const vv = threat.vx * threat.vx + threat.vy * threat.vy;
  if (vv < 1) return false;
  const tStar = Math.max(0, Math.min(1.1, -(rx * threat.vx + ry * threat.vy) / vv));
  if (tStar < 0.05) return false; // already past him
  const cx = rx + threat.vx * tStar;
  const cy = ry + threat.vy * tStar;
  return Math.abs(cx) < 46 && Math.abs(cy) < 46;
}

export function stepWingman(state: WingmanState, world: WingmanWorld, dt: number): WingmanStep {
  const out: WingmanStep = { fire: false, muzzle: { x: state.body.x, y: state.body.y - 24 }, say: null };
  if (state.mode === 'ejected') return out;
  const b = state.body;
  state.sayClock += dt;

  // --- Field repairs (only while evading, only up to the return
  // line, never from the grave) --------------------------------------
  if (state.mode === 'evade' && b.hp > 0) {
    b.hp = Math.min(state.maxHp * EVADE_UNTIL, b.hp + state.maxHp * REPAIR_RATE * dt);
  }

  // --- Mode selection -------------------------------------------------
  state.returnGrace = Math.max(0, state.returnGrace - dt);
  state.burst = Math.max(0, state.burst - dt);
  state.strafeCooldown = Math.max(0, state.strafeCooldown - dt);
  if (state.mode === 'strafe') {
    state.strafeClock -= dt;
    if (state.strafeClock <= 0) {
      state.mode = 'formation';
      state.returnGrace = Math.max(state.returnGrace, 2);
      // The return line is the second half of the breakaway
      // beat, so it does NOT wait on SAY_GAP (round 19): the
      // gap is 6s, the strafe lasts 4.5s, and the strafe's own
      // opening line resets the clock — so the gate failed on
      // essentially every return and Grok counted 0 return
      // lines in 125 breakaways. The beat completes, always.
      out.say = pickLine(LINES.strafeReturn, state);
    }
  }
  const hull = b.hp / Math.max(1, state.maxHp);
  // A charged breakaway outranks the retreat (round 16): the
  // wider evade band (40%) otherwise swallows the strafe
  // trigger's whole hull range — at 33% he bailed instead of
  // breaking away, and the round-15 regression was back. When
  // the meter is full and a fight is on, the heroic play IS his
  // answer to pressure; the strafe block below fires this step.
  const strafeReady = state.strafeMeter >= 1 && state.strafeCooldown <= 0
    && hull > STRAFE_MIN_HULL && (!!world.boss || world.foes.length > 0);
  if (state.mode !== 'evade' && hull < EVADE_BELOW && !strafeReady && (state.returnGrace <= 0 || hull < DESPERATE_HULL)) {
    state.mode = 'evade';
    if (state.sayClock >= SAY_GAP) out.say = pickLine(LINES.lowHull, state);
  } else if (state.mode === 'evade' && b.hp >= state.maxHp * EVADE_UNTIL - 0.01) {
    // Compared in hit points with a hair of slack, not as a
    // hull fraction: the repair cap is maxHp * EVADE_UNTIL, and
    // (0.7 * 12) / 12 rounds a hair UNDER 0.7 — at the round-16
    // return line he repaired to the cap and could never cross
    // his own fraction, stuck in evade forever.
    state.mode = 'formation';
    state.returnGrace = RETURN_GRACE;
    state.burst = BURST_SECONDS;
    // The return line is a promised beat, not chatter: it is
    // NOT hostage to the quiet rule. At the old slow repair
    // rate the timing happened to clear the gap; at the feel
    // pass's faster rate he came back inside it and the line
    // silently never played (the validator caught the
    // regression). Game2A's dialogue queue holds the line
    // until the stage is free, so speaking here is safe.
    out.say = pickLine(LINES.recovered, state);
    out.sayBeat = true;
  }
  let coverPoint: { x: number; y: number } | null = null;
  if (state.mode !== 'evade' && state.mode !== 'strafe') {
    for (const threat of world.hostile) {
      if (threatensPlayer(threat, world.player)) {
        coverPoint = {
          x: (threat.x + world.player.x) / 2,
          y: (threat.y + world.player.y) / 2,
        };
        break;
      }
    }
    state.mode = coverPoint ? 'cover' : 'formation';
  }

  // --- Target discipline (chosen before movement: where he
  // flies depends on what he's shooting) ------------------------------
  // His target: the boss if it is up (focus — that fight is
  // personal), else the nearest foe the player is NOT engaging,
  // else the player's target if it is the only thing flying.
  let target: WingmanFoe | null = null;
  if (world.boss) {
    target = world.boss;
  } else {
    // Lane discipline: the sky right of the player is the
    // player's lane. He works his own side first — a foe over
    // there is only his when nothing on his side is flying
    // (his separation clamp keeps him out of that lane anyway,
    // so a bolt at it would be fired from a column it can
    // never reach).
    let bestD: number = Number.POSITIVE_INFINITY;
    for (const pass of [0, 1]) {
      for (const foe of world.foes) {
        if (world.playerTarget && foe === world.playerTarget) continue;
        if (pass === 0 && foe.x > world.player.x + 10) continue;
        const d = Math.abs(foe.x - b.x) + Math.abs(foe.y - b.y);
        if (d < bestD) { bestD = d; target = foe; }
      }
      if (target) break;
    }
    if (!target && world.playerTarget) target = world.playerTarget;
  }

  // --- The decoupled special -------------------------------------------
  // The charge builds only in a real fight: on the wing, with a
  // target in the sky. Idling on an empty screen earns nothing.
  if ((state.mode === 'formation' || state.mode === 'cover') && target) {
    state.strafeMeter = Math.min(1, state.strafeMeter + dt / STRAFE_METER_SECONDS);
  }
  if ((state.mode === 'formation' || state.mode === 'cover') && target
    && state.strafeCooldown <= 0 && state.strafeMeter >= 1 && hull > STRAFE_MIN_HULL) {
    state.mode = 'strafe';
    state.strafeClock = STRAFE_SECONDS;
    state.strafeCooldown = STRAFE_COOLDOWN;
    state.strafeMeter = 0;
    out.say = pickLine(LINES.strafe, state);
    out.sayBeat = true;
  }

  // --- Quiet stretches --------------------------------------------------
  // A long silence in a live sky gets a word (round 15 addendum:
  // "if a situation exists, he should have lines for it" — a
  // quiet stretch is a situation). Only in formation/cover, only
  // with foes up, and never over another line this step.
  if (!out.say && (state.mode === 'formation' || state.mode === 'cover')
    && target && state.sayClock >= QUIET_AFTER) {
    out.say = pickLine(LINES.quiet, state);
  }

  // --- Movement --------------------------------------------------------
  let anchorX = world.player.x + ANCHOR_DX;
  let anchorY = world.player.y + ANCHOR_DY;
  if (state.mode === 'strafe' && target) {
    // Off the leash entirely: he takes the target's column and a
    // firing perch below it, crossing lanes he never touches in
    // formation — that freedom is what makes it a special.
    anchorX = target.x;
    anchorY = Math.min(world.laneBottom - 10, target.y + 170);
  }
  if (state.mode === 'formation' && target) {
    // Step toward the shot: slide along the wing toward his
    // target's column, leashed to the anchor so he is still
    // flying formation — just a formation that aims.
    anchorX += Math.max(-TARGET_LEASH, Math.min(TARGET_LEASH, target.x - anchorX));
    // But the wing is HIS side. The leash (80) is longer than
    // the formation offset (58), so an unclamped slide carried
    // him clean across the player and stacked him on the
    // player's own ship, firing down the player's lane (Grok's
    // round 2: median offset -2 px, on top of the player in up
    // to 77% of formation samples). He may lean toward the
    // player's lane; he may not move into it — 40 px of air
    // always stays between the two ships.
    anchorX = Math.min(anchorX, world.player.x - 40);
  }
  if (state.mode === 'cover' && coverPoint) {
    anchorX = coverPoint.x;
    anchorY = coverPoint.y;
  } else if (state.mode === 'evade') {
    // Drop behind and weave — a moving target, still on the field.
    anchorX = world.player.x + ANCHOR_DX * 1.6;
    anchorY = Math.min(world.laneBottom - 10, world.player.y + 74 + Math.sin(performance.now() / 280) * 18);
  }
  const pull = Math.min(1, dt * (state.mode === 'cover' || state.mode === 'strafe' ? 14 : 9));
  b.x += (anchorX - b.x) * pull;
  b.y += (anchorY - b.y) * pull;
  b.x = Math.max(24, Math.min(world.width - 24, b.x));
  b.y = Math.max(world.laneTop, Math.min(world.laneBottom, b.y));

  // --- The boss, sighted ------------------------------------------------
  if (world.boss && !state.bossSeen) {
    state.bossSeen = true;
    if (state.sayClock >= SAY_GAP) { out.say = pickLine(LINES.boss, state); out.sayBeat = true; }
  }

  // --- Fire --------------------------------------------------------------
  state.fireClock -= dt;
  if (target && state.fireClock <= 0) {
    const aligned = Math.abs(target.x - b.x) < 30 && target.y < b.y + 6;
    const inRange = b.y - target.y < world.laneBottom; // anywhere above him
    if (aligned && inRange) {
      out.fire = true;
      out.muzzle = { x: b.x, y: b.y - 24 };
      // The comeback burst: for a few seconds after a return
      // his gun runs hot — the lane-clearing moment the return
      // line promises. 1.5x rate since round 4 (double rate at
      // a 2.5 s span made the burst a duty cycle, not a moment);
      // Game2A fires the burst as a twin spread so it reads.
      state.fireClock = WINGMAN_FIRE_RATE * (state.mode === 'strafe' ? 0.22 : state.burst > 0 ? 2 / 3 : 1) * ((world.tier ?? 1) >= 2 ? 0.85 : 1);
    } else {
      state.fireClock = Math.min(state.fireClock, 0.05);
    }
  }
  return out;
}

/** Called by Game2A when the wingman's hull reaches zero. Returns
 *  the eject line; the state is dead from here on. */
export function ejectWingman(state: WingmanState): string {
  state.mode = 'ejected';
  return pickLine(LINES.eject, state);
}

/** The launch line — spoken once, when he undocks beside the
 *  player at the start of a wingman run. */
export function wingmanLaunchLine(state: WingmanState): string {
  return pickLine(LINES.launch, state);
}

export function wingmanBossDownLine(state: WingmanState): string {
  return pickLine(LINES.bossDown, state);
}

/** The save combo (round 7): the player killed the hull that
 *  was on him. He says thanks and answers with his comeback
 *  burst — the partnership goes both ways. Game2A owns the
 *  threat tag and the rate limit; this owns the words and
 *  the burst itself. */
export function wingmanSavedLine(state: WingmanState): string {
  return pickLine(LINES.saved, state);
}

export function wingmanSaveBurst(state: WingmanState): void {
  state.burst = BURST_SECONDS;
}

/** Every wingman line, exported for the voice generator so the
 * whole book gets a voice (round 13). */
export const WINGMAN_LINES = LINES;
