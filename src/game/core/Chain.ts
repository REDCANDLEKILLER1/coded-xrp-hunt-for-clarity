/**
 * The chain — the game's risk-for-reward scoring loop
 * (Grok's game-feel verdict, 2026-11-28: the classics all
 * have one; DoDonPachi's combo, Ikaruga's color chains,
 * Raiden's point-blank medals. Score here used to just rise).
 *
 * Kills landed close together build a chain; the chain pays
 * a multiplier on kill score. Aggression is what feeds it —
 * the window is short, so holding the chain means staying in
 * the fight, and a lull hands it back. Pure and deterministic
 * (the caller supplies dt), like the other flight modules.
 */

export type ChainState = {
  /** Kills in the current chain. */
  count: number;
  /** Seconds since the last kill. */
  clock: number;
  /** The multiplier the NEXT kill at this moment would earn
   *  is computed from count; this is the multiplier the last
   *  kill actually earned (what the HUD shows). */
  mult: number;
  /** The best multiplier this run has reached. */
  best: number;
};

/** How long after a kill the next one still counts as chained.
 *  Retuned in the round-4 pass (Grok's re-play of the feel
 *  batch): at 1.5 s only 30-63% of real kill gaps fit inside
 *  the window — median chain was ONE kill and x5 was never
 *  reached in 800 s of play. 2.5 s covers the p75 gap at this
 *  game's actual enemy density. */
export const CHAIN_WINDOW = 2.5;

/** Kills per multiplier step: x2 at 3 chained kills, x10 at 27. */
export const CHAIN_STEP = 3;
export const CHAIN_MAX = 10;

export function createChain(): ChainState {
  return { count: 0, clock: 0, mult: 1, best: 1 };
}

function multFor(count: number): number {
  return Math.min(CHAIN_MAX, 1 + Math.floor(count / CHAIN_STEP));
}

/**
 * Register a kill. Returns the multiplier the kill is paid at
 * and the milestone reached on this kill (3, 5, 8 or 10 the
 * first time the chain climbs to it), so the caller can give
 * the moment a voice.
 */
export function chainKill(state: ChainState): { mult: number; milestone: number | null } {
  state.count += 1;
  state.clock = 0;
  const before = state.mult;
  state.mult = multFor(state.count);
  if (state.mult > state.best) state.best = state.mult;
  const milestone = state.mult > before && [3, 5, 8, 10].includes(state.mult) ? state.mult : null;
  return { mult: state.mult, milestone };
}

/**
 * Advance the chain clock. When the window lapses with a chain
 * standing, the chain breaks: returns the multiplier that was
 * lost (0 when nothing broke), so a big loss can be marked.
 */
/** How much of the window is left, 1 (just killed) to 0
 *  (about to break) — the HUD's decay bar reads this. */
export function chainFraction(state: ChainState): number {
  if (state.count === 0) return 0;
  return Math.max(0, 1 - state.clock / CHAIN_WINDOW);
}

export function chainTick(state: ChainState, dt: number): number {
  if (state.count === 0) return 0;
  state.clock += dt;
  if (state.clock <= CHAIN_WINDOW) return 0;
  const lost = state.mult;
  state.count = 0;
  state.clock = 0;
  state.mult = 1;
  return lost;
}
