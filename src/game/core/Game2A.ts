import { assetUrl } from './assetPath';
import { isGameMenuOpen } from '../ui/GameMenu';
import { AssetLoader } from './AssetLoader';
import { Input } from './Input';
import { Loop } from './Loop';
import { SpriteRenderer } from './Sprite';
import { createWingman, stepWingman, ejectWingman, wingmanLaunchLine, wingmanBossDownLine, wingmanSavedLine, wingmanSaveBurst, WINGMAN_BOLT_DAMAGE, STRAFE_BOLT_DAMAGE, STRAFE_BOLT_PIERCE, STRAFE_METER_PLAYER_HIT, STRAFE_METER_WINGMAN_KILL, WINGMAN_REINFORCE_LINE, WINGMAN_REINFORCE_ARRIVE_LINE, type WingmanState } from './WingmanPilot';
import { buildShipBook, createDirector, directorDecide, directorBossLine, type DirectorDecision, type DirectorState } from './RckDirector';
import { createChain, chainKill, chainTick, chainFraction, type ChainState } from './Chain';
import { drawBrightEnemy, drawEnemyWeapon, type EnemyWeaponVisual } from './EnemyVisuals';
import { debugLog } from './DebugLog';
import { sfx } from '../audio/Sfx';
import type { Rect } from './Types';
import { BOSSES, ENEMIES, ENVIRONMENT_PROPS, FX, HAZARDS, PICKUPS, PROJECTILES, SHIPS, SPECIALS, STAGES, WEAPONS, selectHazardKey } from '../content/registry';
import { bossPhaseIndex, nextBossKey, orderedBossKeys } from '../content/BossDirector';
import { loadCampaignProgress, missionCheckpointFor, recordCampaignRun, recordMissionCheckpoint, saveCampaignProgress } from '../content/CampaignProgress';
import type { CampaignProgress, MissionCheckpointSnapshot } from '../content/CampaignProgress';
import { EarthFlightEncounterDirector, earthFlightEncounterFor } from '../content/EarthFlightEncounters';
import { EARTH_ENEMIES, EARTH_HAZARDS } from '../content/EarthThreats';
import {EARTH_ENTRY_BACKGROUND,EARTH_ENTRY_FALLBACK,earthEntryPose} from '../content/EarthEntry';
import { EARTH_BACKDROPS, groundTiles, SPACE_PATH, spaceTiles, surfaceTiles, CLOUD_DESCENT_DURATION } from '../content/EarthEnvironment';
import type {FlightStoryPort} from '../content/EarthStory';
import {RAPID_CAP,EARTH_WEAPON_CAP,weaponPointsLabel,FAMILY_INFO,nextFighterFamily,fighterTwinSeekers,TWIN_SEEKER_MAX_ACTIVE,type FighterArmoryPort,type FighterWeapon} from '../content/FighterWeapons';
import {groundDefense,tickGround,groundVisible,groundAttacking,groundBeam,groundMuzzle,beamHits,linkedRelay,friendlyGround,GROUND_LABEL,GROUND_ART,type GroundDefense} from '../content/GroundDefense';
import { awardGaryFogVictory, GARY_FOG_GUARDIAN_PLAN, guardianPlanFor, hasFogBreaker } from '../content/EarthBossFlow';
import type { GuardianEncounterPlan } from '../content/EarthBossFlow';
import { EARTH_LAUNCH_REVEAL, GARY_FOG_REVEAL, revealTotalDuration } from '../content/Level1Cinematics';
import { bossBanter, BOSS_ASIDES, CHAIN_BREAK_GLOATS, CHAIN_CALLOUTS, OPENING_EXCHANGE, PLAYER_HURT_EXCHANGES, WINGMAN_HURT_EXCHANGES, type BanterLine } from '../content/BossBanter';
import { REGULATORY_WARSHIP, RegulatoryWarshipDirector } from '../content/RegulatoryWarship';
import type { WarshipSystemState } from '../content/RegulatoryWarship';
import { MissionDirector } from '../content/MissionDirector';
import { boardingTargetForWarship } from '../content/DirectBoarding';
import { missionForPlanet } from '../content/missions';
import type { MissionCheckpointDef } from '../content/missions/types';
import { availableEnemyKeys, selectEnemyKey, spawnInterval } from '../content/WaveDirector';
import type { BossAttackKey, BossDef, BossPhaseDef, EnemyDef, EnemyDoctrine, HullClass, LadderWeaponDef, HazardDef, PickupDef, ProjectileDef, SpriteRef, StageDef, WeaponDef, WeaponShotDef } from '../content/types';

type Mode = 'title' | 'play' | 'results' | 'victory';
type Actor = { x: number; y: number; w: number; h: number; vx: number; vy: number; hp?: number; life?: number; rck?: boolean; scale?: number; maxLife?: number };
type EnemyStance = 'entering' | 'holding' | 'diving' | 'fleeing';
type EnemyActor = Actor & {
  enemyKey: string;
  maxHp: number;
  age: number;
  anchorX: number;
  phase: number;
  direction: -1 | 1;
  fireClock: number;
  /** Combat stance. Enemies hold an arena station instead of falling through. */
  stance: EnemyStance;
  stationX: number;
  stationY: number;
  stanceClock: number;
  /** Seconds of combat left before this enemy breaks off and runs. */
  patience: number;
  dodgeCooldown: number;
  /** True at the ends of a hold pattern -- when rhythm shooters fire. */
  atRest: boolean;
  /** Launched by a boss to screen it. The boss is immune while any survive. */
  escort: boolean;
  /** Sent by RCK's director as campaign filler around the authored spine. */
  filler?: boolean;
  /** Whose bolt touched this hull last — the save combo pays
   *  out only on a PLAYER kill of the wingman's threat. */
  lastHitByWingman?: boolean;
  /** The killing touch came from the breakaway (round 15):
   *  those kills burst with HIS explosion, not the standard one. */
  lastHitByStrafe?: boolean;
};
type HazardActor = Actor & { hazardKey: string; fireClock: number; side: -1 | 1; ground?:GroundDefense };
type HostileProjectile = Actor & {
  damage: number;
  color: string;
  projectileKey: string;
  /** Radians per second this round may steer toward the player. Salvo only. */
  homing?: number;
  /** Seconds of steering left before it commits to its heading. */
  track?: number;
  /** Drawn size, so a heavy round reads as heavy without new art. */
  size?: number;
  interceptible?:boolean;
  groundGroup?:string;
  weaponVisual?: EnemyWeaponVisual;
};
type BossActor = Actor & {
  bossKey: string;
  state: 'intro' | 'fight';
  age: number;
  fireClock: number;
  contactClock: number;
  phaseIndex: number;
  targetX: number;
  /**
   * Where the boss is in its attack script.
   *
   * `telegraph` is the tell -- long enough to read and react to. `active` runs
   * sustained attacks. `recover` is the punish window: the boss cannot fire
   * and takes extra damage, so learning the script is what actually kills it.
   */
  attackIndex: number;
  attackState: 'telegraph' | 'active' | 'recover';
  attackClock: number;
  /** Where a fog wall leaves its gap, or where a charge is aimed. */
  attackAim: number;
  /**
   * The boss's actual maximum, scaled to the player's firepower when it spawns
   * so the fight lasts about the same TIME whatever gun turned up. `def.hp` is
   * the tuning number, not the live one.
   */
  maxHp: number;
};
type WarshipActor = Actor & {
  state: 'intro' | 'fight' | 'disabled';
  age: number;
  fireClock: number;
};
type ProjectileActor = Actor & { damage: number; projectileKey: string; pierce: number; weapon?: WeaponDef; hitTargets?: Set<Actor>; clearsShots?: boolean; /** True for bolts the wingman fired — the save combo must know whose kill it was. */ fromWingman?: boolean; /** Fired during the breakaway — its kills burst green (round 15). */ fromStrafe?: boolean };
type WeaponEffect={x:number;y:number;endX?:number;endY?:number;radius:number;life:number};
/** A player missile that steers. `target` is re-acquired if its quarry dies. */
type SeekerActor = Actor & { damage: number; angle: number; age: number; /** Per-missile speed: the player's runs SEEKER_SPEED; the wingman's tier-3 rocket is slower than that but faster than enemy ordnance (round 15). */ speed?: number; fromWingman?: boolean; fromStrafe?: boolean };
/**
 * Weapon is deliberately absent: a new gun is what levelling GIVES you, not
 * something you trade a shield for. The cards are the choice you still make.
 */
type UpgradeKind = 'shield' | 'bomb' | 'pulse' | 'barrel' | 'weapon';
type PickupActor = Actor & { pickupKey: string };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; hue: number };

// Arena combat tuning.
//
// Enemies used to fall straight through the play area, and anything that
// reached the bottom cost a life. On a short landscape screen a run was over in
// about twenty-five seconds without the player ever losing a fight. They now
// fly in, hold a station, manoeuvre, dodge, and eventually break off and run —
// escaping costs score, never health.
const ENEMY_STATION_TOP = 0.14;      // fraction of screen height
const ENEMY_STATION_BOTTOM = 0.52;
const ENEMY_PATIENCE_MIN = 9;        // seconds of combat before breaking off
const ENEMY_PATIENCE_VARY = 7;
const ENEMY_DIVE_CHANCE = 0.32;      // per opportunity, once settled

/**
 * What each enemy behaviour actually does.
 *
 * `behavior` used to select nothing but a sway width -- 74px, 52px or 30px --
 * so every ship in the game flew the identical hold-and-dive loop and only the
 * numbers differed. These give each one a routine with its own rhythm and its
 * own opening:
 *
 *   straight  pressure. Barely holds, dives often, comes straight down.
 *   sine      weaver. A wide slow arc across the lane; fires at the extremes.
 *   zigzag    darter. Sharp lateral dashes with a pause; fires when it stops.
 *   dive      hunter. Tracks your column, then commits, then climbs out.
 *
 * `burst` is how many shots leave the guns at once, and `sway` the width of
 * the hold pattern. `dive` is the per-opportunity chance of an attack run.
 */
const ENEMY_TACTICS: Record<EnemyDef['behavior'], {
  sway: number;
  swaySpeed: number;
  dive: number;
  burst: number;
  spread: number;
  /** Fires only at the ends of its movement, where the rhythm is readable. */
  firesAtRest: boolean;
}> = {
  straight: { sway: 22, swaySpeed: 1.4, dive: 0.52, burst: 1, spread: 0, firesAtRest: false },
  sine: { sway: 96, swaySpeed: 1.15, dive: 0.14, burst: 2, spread: 0.16, firesAtRest: true },
  zigzag: { sway: 74, swaySpeed: 2.6, dive: 0.22, burst: 1, spread: 0, firesAtRest: true },
  dive: { sway: 34, swaySpeed: 1.0, dive: 0.62, burst: 3, spread: 0.2, firesAtRest: false },
};
/**
 * What each doctrine actually fires.
 *
 * Before this table every armed enemy pushed one aimed `enemy_missile` at
 * `def.projectileSpeed`, so six ships with six silhouettes and six accent
 * colours all played identically: one bullet, straight at you, on a timer.
 * Cadence was the only difference, and cadence is not a weapon.
 *
 * `speed` and `interval` MULTIPLY the enemy's own numbers rather than
 * replacing them, so the per-ship tuning already in the registry still means
 * something and a doctrine cannot silently make a slow ship fast.
 *
 * `damage` stays 1 everywhere on purpose. This PR gives the roster different
 * weapons, not more teeth -- difficulty is the pressure curve's job, and a
 * doctrine that also raised damage would smuggle a balance change in behind a
 * readability change.
 */
const ENEMY_DOCTRINES: Record<EnemyDoctrine, {
  /** Rounds per volley. */
  shots: number;
  /** Radians between them. */
  spread: number;
  /** Multiplier on the enemy's own projectileSpeed. */
  speed: number;
  /** Multiplier on the enemy's own fireRate. Below 1 is faster. */
  interval: number;
  projectileKey: string;
  /** Drawn size, so a heavy round reads as heavy at 20px. */
  size: number;
  /** Steers toward the player. Only the salvo does. */
  homing?: number;
  label: string;
}> = {
  pressure: { shots: 1, spread: 0, speed: 1.15, interval: 0.55, projectileKey: 'enemy_red_bullet', size: 7, label: 'RAPID' },
  burst: { shots: 3, spread: 0.11, speed: 1.0, interval: 1.15, projectileKey: 'enemy_red_bullet', size: 8, label: 'BURST' },
  salvo: { shots: 1, spread: 0, speed: 0.62, interval: 1.5, projectileKey: 'enemy_missile', size: 13, homing: 1.5, label: 'SEEKER' },
  broadside: { shots: 5, spread: 0.26, speed: 0.9, interval: 1.35, projectileKey: 'enemy_red_bullet', size: 8, label: 'BROADSIDE' },
};
/** How long a tracking missile keeps steering before it goes ballistic. */
const SALVO_TRACK_SECONDS = 2.4;

/**
 * What a size class is worth, beyond looking bigger.
 *
 * Size alone would be a lie: a 46px ship that dies to one bb and flies like a
 * 20px one is a big sprite, not a heavy. These are the numbers that make the
 * silhouette a promise.
 *
 * `slots` is the compositional half. The arena cap used to count SHIPS, so a
 * screen could fill with heavies and become a wall. Counting slots instead
 * means one heavy costs what four lights cost, which produces the shape the
 * bigger playfield wants: a few large ships with a wing around them rather
 * than a swarm of large ships.
 *
 * `hp` and `speed` multiply the authored numbers rather than replacing them,
 * so per-ship tuning in the registry still means something.
 */
const HULL_COMBAT: Record<HullClass, { hp: number; speed: number; slots: number; label: string }> = {
  light: { hp: 1, speed: 1, slots: 1, label: 'LIGHT' },
  medium: { hp: 2.2, speed: 0.86, slots: 2, label: 'MEDIUM' },
  heavy: { hp: 5, speed: 0.62, slots: 4, label: 'HEAVY' },
};
/** Lights that come up alongside a heavy, so it arrives as a formation. */
const HEAVY_WING = 2;

const ENEMY_DODGE_RANGE = 92;        // px ahead of a bolt an enemy reacts to
const ENEMY_DODGE_COOLDOWN = 0.55;
const ENEMY_ESCAPE_PENALTY = 40;     // score lost when one gets away
const WAVE_CLEAR_BONUS = 150;        // for destroying every enemy on screen
// Enemies now linger for 9-16s instead of crossing in about one second, so the
// arcade spawner has to be capped or the screen fills. The cap grows slowly
// with the wave to keep pressure rising without becoming unreadable on a phone.
/** Round 15 (Michael: hard and easy at the same time — the fix is
 * fewer bodies, heavier stakes): the concurrent caps drop by one
 * and two, and the filler interval stretches (WaveDirector), so
 * the screen breathes while each hit costs more. */
const ARENA_MAX_ENEMIES_BASE = 4;
const ARENA_MAX_ENEMIES_CAP = 8;
/** How soon to re-check when nothing that fits can be spawned. */
const ARENA_FULL_RETRY = 0.35;
/** Seconds a dialogue line holds the stage before the same
 *  speaker may replace it. Long enough to read a taunt; short
 *  enough that urgent lines (an eject, a boss sighting) are only
 *  ever a beat behind. */
const DIALOGUE_MIN_HOLD = 2.2;
/** Minimum seconds between the boss voice's DECISION lines,
 *  in any mode (round 8 — round 6 set it for boss fights;
 *  Grok's round-7 re-play found the arcade voice on screen
 *  69% of desktop and 92% of mobile runtime, so the ration
 *  now travels). He spoke on every strategy flip — a line
 *  every 3-4 s — and a voice that constant is furniture, not
 *  a threat. Entrance and halfway beats do not pass through
 *  the gated path and are never held by this. */
const BOSS_SAY_GAP = 8;
/** Seconds of grace a wingman gets the moment he breaks off
 *  into evade: the break-off burn, nothing tracks him for a
 *  breath. Round 6: he bailed at 0.3 hp in a boss fight and
 *  was still shot dead in the doorway — a retreat that gets
 *  him killed on the way out is not a retreat. */
const WINGMAN_BREAK_OFF_BURN = 1.2;
/** Seconds between a wingman's hull dying and his reinforcement
 * hull reaching the player (round 11, Michael's ask). Long enough
 * to feel the loss, short enough that no act is flown alone. */
const WINGMAN_REINFORCE_SECONDS = 25;
/** Seconds the campaign director goes quiet after an authored
 *  group lands (round 7): your waves should feel like events,
 *  and RCK like the pressure between them — so when a set-piece
 *  arrives, he stops sending and lets it own the sky a moment. */
const CAMPAIGN_QUIET_WINDOW = 2.5;
/** A queued boss TAUNT (priority 0) that waits longer than
 *  this is dropped unspoken (round 7): a stale taunt landing
 *  late is worse than none. Beats (priority >= 1) never expire. */
const TAUNT_QUEUE_EXPIRY = 4;
/** The x10 chain payoff (round 7): seconds of visibly wider
 *  spread when a chain first tops out, plus a short flash. */
const CHAIN_PAYOFF_SECONDS = 5;
/** Seconds the end-of-act grade screen holds before it
 *  dismisses itself (a tap dismisses it sooner). */
const GRADE_SHOW_SECONDS = 3.2;
/** How many lines may wait in one speaker's dialogue queue.
 *  The queue exists because the old single pending slot ATE
 *  lines: a second line arriving inside a beat overwrote the
 *  first, and 5-9% of everything RCK said in round-4 play —
 *  chain callouts, the guns-live warning, "Back on the wing" —
 *  never reached the screen (Grok's round 4, C1). Beats
 *  (priority 1) rank ahead of taunts (priority 0); within a
 *  rank the order is FIFO. */
const DIALOGUE_QUEUE_MAX = 3;
// Enemies were never able to shoot: EnemyDef had no firing fields and the only
// hostile fire in the game came from bosses and ground turrets. Armed enemies
// only fire while holding station or diving, never while entering or fleeing,
// so a formation cannot open up before the player can see it.
const ENEMY_FIRE_ARC = 0.62;      // how closely aimed at the player, 0..1
const ENEMY_FIRE_JITTER = 0.6;    // seconds of spread so volleys are not synced

const BURST_LIFE = 0.45;
const BURST_MAX_RADIUS = 72;
const BURST_MIN_RADIUS = 6;
const DEBRIS_MIN = 10;
const DEBRIS_VARY = 6;
// Barrel drops. At every 7 kills a hull maxed its barrels inside the first
// couple of minutes, which trivialised the early game now that the gun itself
// is on a much longer clock. Three barrels now take ~72 kills.
const UPGRADE_EVERY_KILLS = 24;
const BOMB_EVERY_KILLS = 12;
const REPAIR_EVERY_KILLS = 25;
const MAX_BOMBS = 3;
const BOMB_LIFE = 0.55;

// XP and upgrades.
//
// Kills pay XP, XP buys levels, and each level hands the player a choice of
// three upgrades. Weapon upgrades hand over a genuinely different gun rather
// than the same gun with a bigger number, which is why the ladder tops out at
// five distinct weapons.
// RPG pacing, not arcade pacing.
//
// Level 1's 96 authored groups pay out roughly 13,800 XP once every enemy,
// emplacement and wave-clear bonus is counted -- a number the validator
// computes from the encounter data rather than a guess. This curve spends all
// of it across twelve levels: the last arrives as the warship does. The first
// pass charged 55 XP for level 2 and handed out a new gun every couple of
// minutes, which is the arcade pacing this replaces.
const XP_LEVEL_BASE = 420;
const XP_LEVEL_STEP = 150;

/**
 * Levels at which the hull is handed a genuinely new gun.
 *
 * The weapon is no longer something you pick off a card: levelling gives it to
 * you, and the gaps are wide on purpose. QUAD BEAM lands two-thirds of the way
 * through the level and CLARITY LANCE only at the very end, so the ladder is a
 * long-term goal rather than a five-minute climb.
 */
const WEAPON_TIER_LEVELS = [3, 5, 7, 9, 11, 13, 16, 19];

// Boss duel.
//
// A boss fight stops being a lane shooter: the arena opens up, both fighters
// keep their nose on each other, and the player's guns fire along that heading
// instead of straight up. Flanking a boss should mean shooting sideways at it,
// not shooting past it.
/**
 * Top of the fighter's band in ordinary flight, as a fraction of screen height.
 *
 * Shallow enough to reach ENEMY_STATION_TOP, so every enemy that holds station
 * can be flown up to and flanked rather than only shot at from below.
 */
const FLIGHT_LANE_TOP = 0.12;
const DUEL_LANE_TOP = 0.06;
/** How fast a nose swings onto its target, in radians per second. */
const DUEL_TURN = 7.5;
const BOSS_TURN = 2.6;

/** Extra barrels a hull can bolt on, and the ceiling on a single volley. */
const MAX_BARRELS = 3;
/**
 * Barrels come in pairs, so this wants to be odd -- at 6 an odd-base gun like
 * BB SHOT or the Lance could only take two of its three barrels.
 */
const MAX_VOLLEY = 11;
/**
 * How long a freshly-opened upgrade overlay ignores taps.
 *
 * Sized against the double-tap window rather than picked by feel: Input.ts
 * pairs two taps up to DOUBLE_TAP_MS = 280ms apart, so the second tap of a
 * bomb gesture can land at most 280ms after the first. 0.36s covers that with
 * room for a slow thumb, and is still short enough that a player who WANTS to
 * pick a card is never left prodding a dead overlay.
 */
const UPGRADE_ARM_SECONDS = 0.36;

// Seeker missile. Unlocked deep in the ladder, then fires itself on a timer --
// the reward for getting far enough is a weapon you do not have to aim.
const SEEKER_UNLOCK_LEVEL = WEAPON_TIER_LEVELS[2];
const SEEKER_INTERVAL = 4.5;
const SEEKER_SPEED = 400;
/** The wingman's tier-3 rocket (round 15, Michael's spec): a
 * heat-seeker of his own, a little FASTER than enemy ordnance
 * (enemy_missile flies 235) and deliberately slower than the
 * player's own seeker (400) — his gear mirrors yours, it does
 * not outrun it. */
const WINGMAN_ROCKET_SPEED = 280;
const WINGMAN_ROCKET_DAMAGE = 3;
const WINGMAN_ROCKET_INTERVAL = 2.6;
/** His hull (round 15): at 6, a single heavy enemy shot (up to 7)
 * one-shot him — "RCK's dying like crazy." Twelve, with any one
 * hit capped at WINGMAN_HIT_CAP, makes him durable without
 * making him a wall. */
const WINGMAN_HULL = 12;
const WINGMAN_HIT_CAP = 3;
/** How hard the missile can bend toward its target, in radians per second. */
const SEEKER_TURN = 3.4;
const SEEKER_DAMAGE = 3;
const SEEKER_LIFE = 4.2;
const XP_WAVE_CLEAR = 40;

/** XP a kill is worth, per point of the enemy's score value. */
const XP_PER_SCORE = 0.11;
const UPGRADE_CHOICES = 3;
/** Round 15 (Michael's playtest: "I can take 20 hits, I feel
 * invincible"): the shield pool was half the tankiness problem —
 * six segments, fast regen, repair drops on top of a 3-point hull
 * soaked ~20 light hits. Three segments now, and they come back
 * slowly (below). A hit has to MEAN something again. */
const SHIELD_CAP = 3;
/**
 * Ceilings for the tracks that had none.
 *
 * Bomb yield and pulse reach grew without limit, so they were offered forever
 * and "MAX" was a state the player could never see or plan around. Every track
 * ends somewhere now, and a finished one says so on its card.
 */
const BOMB_POWER_CAP = 2.32;
const PULSE_POWER_CAP = 2.26;
/** Banked when a rank arrives with every track already full. */
const ALL_MAXED_SCORE = 250;

/**
 * Health scaling, because a flat number cannot work across this ladder.
 *
 * Measured across the weapon ladder, sustained player damage spans about 11x:
 *
 *   BB SHOT, no barrels        7.1 dps
 *   QUAD BEAM, no barrels     33.3 dps
 *   CLARITY LANCE, 3 barrels  80.8 dps
 *
 * Gary Fog's 120 effective health is 17 seconds of the first and 1.5 seconds
 * of the last. No single number is a fight for both, which is why bosses were
 * "dying in 3 seconds" for anyone who arrived geared and would be impossible
 * if simply raised. Health scales with what the player actually brings, so a
 * fight takes roughly the same TIME whatever is pointed at it.
 *
 * BASE is BB SHOT with no barrels -- the loadout every other number was tuned
 * against, so scale 1 leaves the early game exactly as it was.
 */
/**
 * Two scales, and the difference between them is the whole point.
 *
 * `loadoutScale()` is sampled ONCE, when a boss spawns, so a boss fight lasts
 * about the same time whatever gun turned up. It is a snapshot.
 *
 * `pressureScale()` is continuous, and it is what everything on screen reads.
 *
 * They used to be one function. `firepowerScale()` was a LIVE read of the
 * current gun -- volley length * damage / fireRate over a BB SHOT baseline --
 * and drone health, hazard health, enemy speed and the arena cap all called it
 * every frame. So catching an UPGRADE CRATE mid-wave turned every 1hp
 * regulator already on screen into a 3hp regulator, instantly, before a shot
 * was fired with the new gun. That is the exact thing the owner ruled out:
 * "player upgrade = small difficulty adjustment after time/waves, NOT
 * immediate weapon pickup. A player upgrade must feel like a reward."
 *
 * So the continuous half is now the run itself. `wave` is already that signal
 * -- the mission act index in the campaign, score/500 in the arcade -- and
 * `clock` is the run timer. Neither can be moved by a pickup.
 *
 * The boss snapshot stays, and that is deliberate rather than an oversight.
 * Measured against the shipped ladder, a decoupled boss health cannot hold a
 * fight length: the ladder spans 11.3x in dps (BB SHOT 7.1 to CLARITY LANCE
 * with three barrels 80.8), so any single curve either gives a maxed gun a
 * 3-second story boss or a starter gun a 100-second slog. A snapshot at spawn
 * is not the reported bug -- it cannot be moved by a pickup once the fight has
 * started -- and compressing that spread is PR4's job, not this one.
 */
const BASE_PLAYER_DPS = 1 / 0.14;
/**
 * The ceiling on the boss snapshot.
 *
 * Was 9, which was right for a five-rung ladder spanning about 11x. The nine
 * rungs span 76x from BB SHOT to a three-barrel HYPER PULSE, so a cap of 9
 * meant the top of the ladder outran the compensation and killed the first
 * boss in under three seconds.
 *
 * Raising it is only safe because `pressureScale()` now carries trash, hazards
 * and the arena cap -- this number reaches nothing but boss health at spawn.
 * On the old coupled code the same change would have turned a 1hp drone into a
 * 36hp one.
 */
const FIREPOWER_CAP = 80;
/**
 * The continuous curve.
 *
 * Rises with waves and with time on the clock, capped so a long run does not
 * become a wall. Read every frame by everything except the boss snapshot.
 */
const PRESSURE_PER_WAVE = 0.16;
const PRESSURE_PER_MINUTE = 0.07;
const PRESSURE_CAP = 3;
/**
 * Trash does not scale all the way.
 *
 * A drone at full scale would take 27 hits, which is a sponge, not a threat.
 * They get part of the curve and make up the rest in numbers and speed --
 * a maxed gun should still delete a drone; there should just be more of them,
 * arriving faster.
 */
const ENEMY_SCALE_SHARE = 0.45;
const ENEMY_SPEED_PER_SCALE = 7;
/** Free upgrade picks granted for putting a boss down. */
const BOSS_UPGRADE_REWARD = 1;
/** How long the Fog Breaker takes to cut through, on its own. */
const FOG_AUTO_CUT_SECONDS = 2.4;
/** Seconds without a hit before shields start coming back. */
const SHIELD_REGEN_DELAY = 10;
/** Seconds per shield segment once regeneration starts. */
const SHIELD_REGEN_STEP = 10;
/** The nudge holds off until the launch settles, then reads for 9 seconds. */
const BOMB_HINT_DELAY = 2.5;
const BOMB_HINT_LIFE = 9;
const SHIELD_PICKUP_EVERY_KILLS = 9;
/** Half speed, so the pre-boss resupply is still on screen when you go for it. */
const BOSS_RESUPPLY_DRIFT = 0.5;

/**
 * Reading a ship against black.
 *
 * Every hull carried an always-on ring at 0.58x its size in the hull's accent
 * colour, and the escort shield was a disc filled at up to half opacity across
 * 0.86x the boss. At the sizes this game actually draws -- enemies land at
 * 19-23px on a phone -- a ring that big and that bright IS the sprite: what
 * you see is a circle, and the ship is whatever is inside it. Playtest, in as
 * many words: the ships look like floating circles.
 *
 * Three rules replace it.
 *
 * Nothing is ever filled over a hull. A shield is an outline, and it moves --
 * a still ring reads as a lid welded to the ship, a ripple reads as a field
 * that is holding. And the only always-on light is a rim: a soft wash that
 * peaks at the silhouette's edge and falls away to nothing both inward and
 * outward, so it lifts the ship off the background without painting over it
 * or drawing a disc around it.
 *
 * The colours are the sides. Green is yours; red is theirs. The player ring
 * used to take the hull accent, which meant it was only green on the default
 * hull and turned into whatever the ship you picked happened to be.
 */
const PLAYER_SHIELD_COLOR = '#00FF00';
const ENEMY_SHIELD_COLOR = '#ff3355';
/** Peak opacity of a rim light. Low enough that the sprite still wins. */
const RIM_GLOW_ALPHA = 0.2;
/** Rim radius as a fraction of the hull's larger side. */
const RIM_GLOW_SCALE = 0.86;
/** Where in that radius the light peaks -- roughly the silhouette's edge. */
const RIM_GLOW_EDGE = 0.6;
/** A shield outline is hairline on purpose: the hull has to stay the subject. */
const SHIELD_RING_WIDTH = 1.5;
/** Ring radius as a fraction of the hull's larger side. */
const SHIELD_RING_SCALE = 0.72;
/** How far the ring breathes, as a fraction of its radius. */
const SHIELD_RIPPLE = 0.07;
/** Radians per second the bright arc travels around the ring. */
const SHIELD_SWEEP_RATE = 2.2;
/** Length of that arc. */
const SHIELD_SWEEP_ARC = Math.PI * 0.55;
/** How far outside the ring the arc rides, as a multiple of the radius. */
const SHIELD_SWEEP_OFFSET = 1.12;

/**
 * The boss attack table.
 *
 * `telegraph` is how long the tell runs before anything is fired. It is the
 * budget the player has to read the move and get somewhere safe, so it is
 * generous on the attacks that punish hardest. `active` is how long a
 * sustained attack keeps firing (0 for one-shot volleys). `recover` is dead
 * time afterwards, during which the boss cannot fire and takes BOSS_EXPOSED
 * damage -- that window is the whole reason to learn the script.
 */
const BOSS_ATTACKS: Record<BossAttackKey, { telegraph: number; active: number; recover: number; label: string }> = {
  aimed_volley: { telegraph: 0.55, active: 0, recover: 0.32, label: 'AIMED' },
  escort_screen: { telegraph: 1.1, active: 0, recover: 0.5, label: 'LAUNCH' },
  fog_wall: { telegraph: 1.0, active: 0, recover: 0.45, label: 'FOG WALL' },
  radial: { telegraph: 0.8, active: 0, recover: 0.4, label: 'BURST' },
  charge: { telegraph: 0.9, active: 0.75, recover: 0.5, label: 'CHARGE' },
  sweep_beam: { telegraph: 0.85, active: 1.5, recover: 0.5, label: 'SWEEP' },
};

/**
 * Damage taken while winding up or attacking, and while open afterwards.
 *
 * These have to be read against the timings above, not chosen on their own.
 * The first pass used 0.45/1.85 with recoveries longer than the wind-ups, so
 * the boss spent more than half of every cycle exposed and the "armour" came
 * out to an average multiplier of about 1.0 -- it died faster than before the
 * script existed. Recovery is roughly a third of a cycle now, which puts the
 * average near 0.7: a real reduction, with a window worth aiming for.
 */
const BOSS_ARMOURED = 0.3;
const BOSS_EXPOSED = 1.6;
/** Shots in a fog wall, and how many adjacent ones are left out as the gap. */
const FOG_WALL_SHOTS = 13;
const FOG_WALL_GAP = 3;
/** Shots in a radial burst, and the arc left open in it. */
const RADIAL_SHOTS = 14;
const RADIAL_GAP = 3;
const BOSS_CHARGE_SPEED = 430;
/** Escorts launched by a screen attack, and how long before they break off. */
/**
 * The escort screen, as a clock rather than a wall.
 *
 * It used to be uncapped and untimed: every `escort_screen` beat pushed four
 * more escorts with no check for the ones already alive, and the shield held
 * until every one of them was dead. In Behemoth phase 2 that beat lands every
 * 3.92s while each escort lives 16s, so four launches overlap into twenty
 * frozen ships and the boss takes no damage at all. That is Ryan's 87-second
 * fight, and it is arithmetic, not tuning.
 *
 * Now: a launch REFILLS to the cap instead of adding to it, the screen has its
 * own life, every kill cuts that life, and a spent screen cannot come back for
 * a while. Worst case with the player killing nothing is SCREEN_SECONDS shielded
 * out of SCREEN_SECONDS + SCREEN_COOLDOWN, so the boss is exposed at least
 * 67% of the fight by construction rather than by hope.
 */
const ESCORT_COUNT = 3;
const ESCORT_PATIENCE = 16;
/** How long a fresh screen holds on its own. */
const SCREEN_SECONDS = 6;
/** Seconds cut from that life per escort destroyed. */
const SCREEN_KILL_CUT = 2;
/** How long after a screen ends before another may launch. */
const SCREEN_COOLDOWN = 12;
/**
 * When the clock runs out with escorts still flying, the shield OVERLOADS: the
 * survivors stop screening and the boss is forced open. Every screen therefore
 * ends in a punish window, so the clock is a promise rather than a timeout.
 */
const SCREEN_OVERLOAD_RECOVER = 2;
/**
 * Pressure kept on during a boss fight.
 *
 * The arena used to empty completely the moment a boss spawned, which left a
 * one-on-one duel where the only thing to do was hold position and fire. A
 * steady trickle of drones means the screen has to be managed as well as the
 * boss read.
 */
const BOSS_PRESSURE_INTERVAL = 3.4;
const BOSS_PRESSURE_CAP = 5;
/** Seconds of drone-phase play between wave steps when the
 *  score has earned more than one wave at once (see the wave
 *  clock in updateDrones). */
const WAVE_STEP_SECONDS = 6;
/** The opening grace: seconds at the start of a RUN where
 *  drones fly but hold fire (see enemyFire). Keyed to the run
 *  clock ONLY since round 4 — it used to also require wave 1,
 *  so a wingman (or a hot player) stepping the wave early
 *  cancelled the grace silently at 13-15 s and the warning
 *  line, gated the same way, never played (Grok's round 4,
 *  G1). The wave counter no longer has any say here. */
const OPENING_GRACE_SECONDS = 18;
/** The warning call plays this many seconds BEFORE the guns
 *  go live — at t=18.05 with the first bullet at 18.4 it was a
 *  caption on a death, not a warning (round 4, G2). */
const GRACE_WARNING_LEAD = 2;
/** After the grace, enemy fire RAMPS from GRACE_RAMP_FLOOR to
 *  full over this many seconds instead of switching on all at
 *  once — the cliff put a parked player's three hits inside
 *  ~2 seconds of the first volley (round 4, G2). */
const GRACE_RAMP_SECONDS = 10;
const GRACE_RAMP_FLOOR = 0.35;
/** Warship hangar launches: engine phase, then faster once the hangar is up. */
const WARSHIP_LAUNCH_INTERVAL = 4.2;
const WARSHIP_LAUNCH_FAST = 2.6;
const WARSHIP_DEFENDER_CAP = 4;

const DEFAULT_SHIP = SHIPS.player;
const DEFAULT_ENEMY = ENEMIES.regulator_drone;
const DEFAULT_HAZARD = HAZARDS.basic_turret;
const BURST_RING = FX.burst_ring;
const HIT_SPARK = FX.hit_spark;
/** Real explosion sprite sheets (round 24, Michael's call: a kill
 *  must look like an explosion, not little green lines). The plain
 *  sheet plays on every kill; the green-shifted twin is RCK's. */
const EXPLOSION = FX.explosion;
const EXPLOSION_RCK = FX.explosion_rck;
const CLARITY_PULSE = SPECIALS.clarity_pulse;
const WEAPON_LADDER = Object.values(WEAPONS).sort((a, b) => a.tier - b.tier);
/** The smallest thing you can be aiming at, which is what "on target" means. */
const NARROWEST_ENEMY = Math.min(...[...Object.values(ENEMIES), ...Object.values(EARTH_ENEMIES)].map((def) => def.hitbox.w));
const STAGE_LADDER = Object.values(STAGES).sort((a, b) => a.minWave - b.minWave);
const BOSS_LADDER = orderedBossKeys(BOSSES);

/** The end-of-act grade (round 7). Kept deliberately simple —
 *  one screen a player can read at a glance and chase on the
 *  replay. If RCK was toggled off, the wingman clause drops
 *  out and the grade rides on hits and chain alone. */
function computeActGrade(stats: { hits: number; bestMult: number; wingmanLost: boolean }, wingmanEnabled: boolean): string {
  const lived = !wingmanEnabled || !stats.wingmanLost;
  if (lived && stats.hits <= 1 && stats.bestMult >= 8) return 'S';
  if (lived && (stats.hits <= 3 || stats.bestMult >= 5)) return 'A';
  if (lived || (stats.hits <= 3 && stats.bestMult >= 5)) return 'B';
  return 'C';
}

export class Game2A {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly input: Input;
  private readonly assets = new AssetLoader();
  private readonly sprites: SpriteRenderer;
  private readonly loop = new Loop((dt) => this.frame(dt));
  private readonly missionDirector = new MissionDirector();
  private readonly earthEncounterDirector = new EarthFlightEncounterDirector();
  private readonly cloudDescentDirector = new EarthFlightEncounterDirector();
  private readonly warshipDirector = new RegulatoryWarshipDirector();
  private clock = 0;
  private mode: Mode = 'title';
  private loggedMode: Mode | null = null;
  private escapedThisWave = 0;
  private killedThisWave = 0;
  private paused = false;
  private selectedShipKey = DEFAULT_SHIP.key;
  private player: Actor = this.newPlayer();
  // RCK wingman (Michael's order, 2026-11-28): his own ship on the
  // player's wing, flown by WingmanPilot. On by default; the title
  // screen toggles it (tap the line, or W). Solo play is untouched
  // when he is off — every wingman hook checks these fields first.
  private wingmanEnabled = true;
  /** Talk scenes (round 17, Michael's direction): before a
   *  battle starts, the conversation gets faces — a stopped
   *  scene where each line is presented with the speaker's own
   *  picture and name while their voice reads it. In-fight
   *  chatter stays voice-only; this is only for the talks at
   *  the beginning (the run's opening, and every boss entrance),
   *  where three unlabelled voices blurred into one. The world
   *  holds still while a scene plays (frame() routes around
   *  update()), lines advance when the voice ends, on a tap,
   *  or on a reading-time backstop. */
  private talkScene: { lines: BanterLine[]; index: number; clock: number; talkClock: number; bossKey: string | null } | null = null;
  /** The line whose voice clip is playing right now, any
   *  speaker (round 25, Michael's rule): a talking face
   *  animates only while this names its line — when the
   *  voice stops, the face stops. Set by VoiceDirector's
   *  coded:voice-started, cleared by the matching
   *  coded:voice-ended. */
  private voiceLive: { speaker: string; text: string } | null = null;
  /** Talk clock for the in-fight boss head: advances only
   *  while his voice plays, so the head freezes with the
   *  silence (round 25). */
  private bossTalkClock = 0;
  /** The boss line whose voice clip is playing right now
   *  (round 24, Michael's call): while it plays, the boss's
   *  head pops up at the top of the screen, animated talking —
   *  his speech is never written out as dialogue text. Set by
   *  VoiceDirector's coded:voice-started, cleared by the
   *  matching coded:voice-ended or by his death. */
  private bossTalk: { speaker: string; text: string } | null = null;
  /** The line whose voice clip most recently ended for real
   *  (VoiceDirector's coded:voice-ended names the line).
   *  Round 19: ends are OWNED — a scene advances only on its
   *  own clip's end. Before this, any interrupted line's
   *  release (RCK's launch line, cut by the boss's first scene
   *  line on a checkpoint resume) read as the scene's own
   *  line finishing and skipped the aside ~1.1s in — three
   *  resumes out of three in Grok's re-play. */
  private talkEndedFor: { speaker: string; text: string } | null = null;
  private openingTalkDone = false;
  private talkAvatars: Record<string, HTMLImageElement> = {};
  private wingman: WingmanState | null = null;
  private wingmanDown = false;
  /** Seconds until the reinforcement hull arrives (round 11). */
  private wingmanReinforceClock = 0;
  /** Seconds until another relay may raise a repair beacon. */
  private beaconCooldown = 0;
  /** Mission-chatter cooldowns (round 12): the net reacts when
   * either ship takes a real hit, never more often than this. */
  private playerHurtSayClock = 0;
  private wingmanHurtSayClock = 0;
  private playerHurtVariant = 0;
  private wingmanReinforceArrived = false;
  private wingmanHitClock = 0;
  /** His tier-3 rocket clock (round 15). */
  private wingmanRocketClock = WINGMAN_ROCKET_INTERVAL;
  // The dialogue box (Michael, 2026-11-28): one line per speaker at
  // a time, his wingman voice and his boss voice, below the HUD
  // where it can be read without covering the fight. A line holds
  // the stage for a minimum beat before the same speaker may
  // replace it — a taunt overwritten in under a second is a line
  // nobody read (Grok's playtest, 2026-11-28). Lines that arrive
  // during the beat wait in the speaker's QUEUE (round 4: the old
  // single pending slot let a later line overwrite an earlier
  // waiting one, and the eaten lines were the ones that mattered
  // — chain callouts, warnings, the comeback line).
  private dialogue: { speaker: 'wingman' | 'boss' | 'xrpman'; text: string; clock: number; age: number }[] = [];
  private dialogueQueue: Record<'wingman' | 'boss' | 'xrpman', { text: string; priority: number; waited: number }[]> = { wingman: [], boss: [], xrpman: [] };
  /** Banter exchanges (BossBanter.ts) waiting for an empty stage:
   * staged one line at a time so a conversation reads in order. */
  private banterQueue: BanterLine[] = [];
  // RCK the director: his ship book (taught from the live registry)
  // and his running battle plan for the enemy fleet.
  private readonly shipBook = buildShipBook(ENEMIES);
  /** Living-lines memory (round 15 addendum): lifetime hearing
   *  counts for RCK's lines, persisted across sessions and shared
   *  BY REFERENCE with the wingman and the director — both of his
   *  posts remember what this player has already heard, so fresh
   *  variants keep surfacing the more the game is played. */
  private lineUse: Record<string, number> = Game2A.loadLineUse();
  /** Every line actually voiced this run, in order. The Remy/Grok
   *  playtest loop reads it (window.__codedLineJournal) to find
   *  the lines that land flat and propose better ones. */
  readonly lineJournal: { speaker: string; text: string }[] = [];
  private rckDirector: DirectorState = createDirector(this.lineUse);

  private static loadLineUse(): Record<string, number> {
    try {
      const raw = localStorage.getItem('coded-line-use-v1');
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed as Record<string, number> : {};
    } catch { return {}; }
  }

  private persistLineUse(): void {
    try { localStorage.setItem('coded-line-use-v1', JSON.stringify(this.lineUse)); } catch { /* private mode etc. */ }
  }
  /** The kill chain — the scoring loop (see Chain.ts). */
  private chain: ChainState = createChain();
  /** Kill earnings BEFORE the chain multiplier. The wave clock
   *  reads THIS, never the paid score: chain pay used to feed
   *  the clock, so a hot chain dragged the waves (and bosses)
   *  forward — first boss at 16 s on the round-4 mobile run
   *  (Grok's round 4, C2). Score is for the player; this is
   *  for the pacing. */
  private baseScore = 0;
  /** Seconds of HUD pop left after a chain milestone — the
   *  multiplier swells briefly so the climb is SEEN. */
  private chainFlash = 0;
  /** Seconds of play since the run started; drives the
   *  opening grace in enemyFire. */
  private runClock = 0;
  private graceLineSaid = false;
  private wingmanSmokeClock = 0;
  private directorCadence = 1;
  private directorCount = 1;
  private campaignFillerClock = 0;
  private campaignFillerActKey: string | null = null;
  /** Set when the director's flagship has spoken its halfway
   *  line in the current boss fight; reset at every boss spawn. */
  private bossHalfTaunted = false;
  /** Seconds until the boss voice may speak another decision
   *  line in this fight (see BOSS_SAY_GAP). */
  private bossSayGap = 0;
  /** The x10 payoff: seconds of wider spread left, and the
   *  flash's remaining life (drawn as a wash over the field). */
  private chainPayoffClock = 0;
  private payoffFlash = 0;
  /** The hull currently on the wingman — the nearest live
   *  drone each time he takes a hit. A player kill of this
   *  hull is the save combo. */
  private wingmanThreat: EnemyActor | null = null;
  /** Rate limit for the save combo's thanks + burst. */
  private saveComboClock = 0;
  /** Per-act counters for the grade screen (in solo play the
   *  "act" is the whole run; reset at every act advance). */
  private actStats = { kills: 0, hits: 0, bestMult: 1, wingmanLost: false };
  /** The act whose midpoint checkpoint has banked this run (round 22). */
  private midCheckpointAct = '';
  /** The grade card currently on screen, if any. While it is
   *  up the fight is frozen (like the level-up choice) and the
   *  act advance waits inside pendingActAdvance. */
  private actGrade: { title: string; grade: string; kills: number; bestMult: number; hits: number; wingmanLived: boolean | null; clock: number } | null = null;
  private pendingActAdvance: (() => void) | null = null;
  /** The run's grade, computed at finishRun for the results
   *  screen — the arcade analogue of the act grade. */
  private runGrade: { grade: string; kills: number; bestMult: number; hits: number; wingmanLived: boolean | null } | null = null;
  private drones: EnemyActor[] = [];
  private hazards: HazardActor[] = [];
  private hostileShots: HostileProjectile[] = [];
  private boss: BossActor | null = null;
  private warship: WarshipActor | null = null;
  private completedBosses = new Set<string>();
  private bolts: ProjectileActor[] = [];
  private pickups: PickupActor[] = [];
  private rings: Actor[] = [];
  private debris: Particle[] = [];
  private score = 0;
  private wave = 1;
  private waveStepClock = 0;
  private boltClock = 0;
  private droneClock = 0;
  private hazardClock = DEFAULT_HAZARD.spawnRate;
  private special = 100;
  private ringClock = 0;
  /** The rung of the weapon ladder this hull launches on. */
  private baseWeaponTier = 1;
  /** Barrels bolted on by pickups. Rides along whichever gun is equipped. */
  private barrels = 0;
  /** Where the fighter's nose points. Straight up outside a duel. */
  private playerFacing = -Math.PI / 2;
  private bossFacing = Math.PI / 2;
  private seekers: SeekerActor[] = [];
  private seekerClock = SEEKER_INTERVAL;
  private bossSpawnClock = BOSS_PRESSURE_INTERVAL;
  /** Seconds of screen left. Zero means the boss is open. */
  private screenClock = 0;
  /** Seconds before another screen may launch. */
  private screenCooldown = 0;
  private warshipLaunchClock = WARSHIP_LAUNCH_INTERVAL;
  /** Cleared once the player has actually double-tapped, so the nudge stops. */
  private bombHintShown = false;
  private bombHintClock = 0;
  private kills = 0;
  private bombs = 2;
  private xp = 0;
  private xpLevel = 1;
  private shield = 0;
  private shieldMax = 0;
  private shieldQuietClock = 0;
  private shieldRegenClock = 0;
  /** Levels earned but not yet spent. The overlay stays up until it hits 0. */
  private pendingUpgrades = 0;
  private upgradeOffer: UpgradeKind[] = [];
  /**
   * Seconds the freshly-opened upgrade overlay refuses taps.
   *
   * A card can open UNDER A FINGER THAT IS ALREADY MOVING. Dropping a bomb is
   * a double-tap: if the first tap's frame collects a pickup that banks a
   * pending level, the overlay pops between the two taps and the second tap --
   * aimed at empty play space, in the middle of the screen, exactly where the
   * cards are drawn -- spends the level on whatever card it landed on. Draw
   * BARREL and the gun changes. That is why "I picked up a bomb and my gun
   * spread out" was a true report about a bomb that never touches the gun.
   *
   * A choice you did not read is not a choice, so the overlay ignores taps
   * until it has been on screen long enough to have been seen.
   */
  private upgradeArmClock = 0;
  private bombPower = 1;
  private pulsePower = 1;
  private bombClock = 0;
  private bossClearClock = 0;
  private victoryPendingClock = 0;
  private pulseHitBoss = false;
  private playerHitClock = 0;
  private missionBannerClock = 0;
  private missionBannerText = '';
  private launchClock = 0;
  private launchTotal = 0;
  private fogGateActive = false;
  /** Counts up while a fog gate or shield cover is being cut automatically. */
  private fogCutClock = 0;
  private shieldCutClock = 0;
  /** Rim-light gradients, keyed by colour and radius. See drawRimGlow. */
  private readonly rimGlows = new Map<string, CanvasGradient>();
  private progress: CampaignProgress = this.loadProgress();
  private activePlanetKey: string | null = null;
  private activePlanetLabel: string | null = null;
  private showAssets = false;
  /**
   * Whether the asset diagnostics are reachable at all.
   *
   * The D button sat in the top-right of the play area, and a tap anywhere
   * near it toggled a developer panel over the game. In portrait that corner
   * is inside the battlefield, so players opened "ASSETS 56/56 loaded •
   * missing 0 • errors 0" by accident and had no idea what it was. It is a
   * debug tool now, on the ?log route with the rest of them.
   *
   * A genuine asset failure still reports itself without any of this.
   */
  private readonly diagnostics = hasDiagnosticsFlag();
  private reportAssets = false;
  private flightStory:FlightStoryPort|null=null;
  private storyCapturedInput=false;
  private fighterArmory:FighterArmoryPort|null=null;
  private fighterReady=false;
  private fighterSyncClock=0;
  private weaponEffects:WeaponEffect[]=[];
  /** The solid pulse beam (round 14): while the max-rapid PULSE
   * LANCE is equipped there are no bolts — one continuous beam.
   * Geometry is recomputed every frame; null means not firing. */
  private pulseBeam:{x1:number;y1:number;x2:number;y2:number;hit:boolean}|null=null;
  private beamSparkClock=0;

  setFlightStory(story:FlightStoryPort):void {this.flightStory=story;story.setActive(false);}
  setFighterArmory(armory:FighterArmoryPort):void {this.fighterArmory=armory;armory.setActive(false);}
  private get campaignArmory():FighterArmoryPort|null {return this.activePlanetKey==='ledger_prime'?this.fighterArmory:null;}
  private syncFighterMastery():void {
    const armory=this.campaignArmory;if(!armory)return;
    this.fighterSyncClock=this.clock+2;
    // The gun the pilot is holding RIGHT NOW, measured through the engine's own
    // volley, so the armory never has to model the arcade ladder to avoid
    // downgrading someone on the way in.
    const saved=armory.begin(this.xpLevel,this.barrels,this.baseWeaponTier,this.centredDps());
    this.fighterReady=this.fighterReady||saved;
    if(!saved){this.missionBannerText='FIGHTER SAVE PENDING // RETRYING';this.missionBannerClock=2;}
  }

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    this.ctx = ctx;
    this.sprites = new SpriteRenderer(ctx, this.assets);
    this.input = new Input(canvas);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    // The visible rect is the truth on phones: Safari's toolbars make
    // innerHeight taller than what the player can actually see, which used
    // to stretch the canvas and squish the HUD into the visible strip.
    window.visualViewport?.addEventListener('resize', () => this.resize());
    // Talk scenes pace off the real end of each voice line.
    window.addEventListener('coded:voice-ended', (event) => {
      const detail = (event as CustomEvent<{ speaker?: string; text?: string }>).detail;
      if (detail && typeof detail.speaker === 'string' && typeof detail.text === 'string') {
        this.talkEndedFor = { speaker: detail.speaker, text: detail.text };
        // The voice stopped: every talking face freezes.
        if (this.voiceLive && this.voiceLive.speaker === detail.speaker && this.voiceLive.text === detail.text) {
          this.voiceLive = null;
        }
        // The talking head leaves when its own line ends.
        if (this.bossTalk && this.bossTalk.speaker === detail.speaker && this.bossTalk.text === detail.text) {
          this.bossTalk = null;
        }
      }
    });
    // The talking head arrives when a boss clip actually starts
    // (round 24) — not when the line is staged, because the
    // round-19 queue can hold a line behind another voice.
    window.addEventListener('coded:voice-started', (event) => {
      const detail = (event as CustomEvent<{ speaker?: string; text?: string }>).detail;
      if (detail && typeof detail.speaker === 'string' && typeof detail.text === 'string') {
        // Any speaker: this is the line whose face may move.
        this.voiceLive = { speaker: detail.speaker, text: detail.text };
        if (detail.speaker === 'boss') {
          this.bossTalk = { speaker: detail.speaker, text: detail.text };
          this.bossTalkClock = 0;
        }
      }
    });
    // The faces for the talk scenes: XRPMan wears Michael's own
    // Telegram picture, RCK wears his — the same circular
    // bubbles Michael asked for. Bosses use their own ship art
    // from the asset library when their turn comes.
    for (const [key, src] of Object.entries({ xrpman: assetUrl('/assets/avatars/xrpman.jpg'), wingman: assetUrl('/assets/avatars/rck.png') })) {
      const image = new Image();
      image.src = src;
      this.talkAvatars[key] = image;
    }
  }

  async start(): Promise<void> {
    await this.assets.loadManifest();
    const counts = this.assets.counts();
    this.reportAssets = counts.missing > 0 || counts.error > 0;
    this.loop.start();
  }

  deployFromMap(planetKey: string, planetLabel: string, checkpoint?: MissionCheckpointSnapshot): void {
    this.input.setActive(true);this.loop.start();
    this.flightStory?.setActive(planetKey==='ledger_prime');this.storyCapturedInput=false;
    this.fighterArmory?.setActive(planetKey==='ledger_prime');this.fighterReady=false;
    this.progress = this.loadProgress();
    this.activePlanetKey = planetKey;
    this.activePlanetLabel = planetLabel;
    this.paused = false;

    const mission = missionForPlanet(planetKey);
    if (!mission) {
      this.missionDirector.clear();
      this.earthEncounterDirector.clear();
      this.selectedShipKey = DEFAULT_SHIP.key;
      this.reset();
      return;
    }

    const resumable = checkpoint
      && checkpoint.missionKey === mission.key
      && checkpoint.planetKey === planetKey
      && mission.acts.some((act) => act.key === checkpoint.resumeActKey);

    if (resumable) {
      this.missionDirector.startAtAct(mission, checkpoint.resumeActKey);
      if (SHIPS[checkpoint.shipKey]) this.selectedShipKey = checkpoint.shipKey;
      this.activePlanetLabel = `${mission.label} // ${checkpoint.checkpointLabel}`;
      this.reset(checkpoint);
      return;
    }

    this.missionDirector.start(mission);
    this.earthEncounterDirector.clear();
    this.activePlanetLabel = mission.label;
    this.selectedShipKey = DEFAULT_SHIP.key;
      this.reset();
  }

  deployTestMode(): void {
    this.input.setActive(true);this.loop.start();
    this.flightStory?.setActive(false);this.storyCapturedInput=false;
    this.fighterArmory?.setActive(false);this.fighterReady=false;
    this.activePlanetKey = null;
    this.activePlanetLabel = null;
    this.missionDirector.clear();
    this.earthEncounterDirector.clear();
    this.launchClock = 0;
    this.fogGateActive = false;
    this.fogCutClock = 0;
    this.shieldCutClock = 0;
    this.warship = null;
    this.cueMusic('silence');
    this.paused = false;
    this.mode = 'title';
  }

  suspend(): void {
    this.paused = true;
    this.flightStory?.setActive(false);this.storyCapturedInput=false;
    this.fighterArmory?.setActive(false);
    this.input.setActive(false);this.loop.stop();
    this.cueMusic('silence');
  }

  get boardingFighterKey():string{return this.selectedShipKey;}

  private readonly reviewTelemetry=typeof location!=='undefined'&&new URLSearchParams(location.search).get('review')==='earth';
  private reviewSampleAt=-1;
  private groundTravel=0;
  private orbitalTravel=0;
  private earthEntry:{elapsed:number;fromX:number;fromY:number}|null=null;
  private earthArrivalFade=0;
  private cloudDescent:number|null=null;
  private cityPathPosition=0;
  private cityHasCloudTail=false;
  private groundRestorationPending=false;
  private restoredGround:Array<{x:number;y:number;life:number}>=[];
  /** Copied observations only: the section test offers no state setters. */
  private sampleEarthReview():void {
    if(!this.reviewTelemetry||this.clock-this.reviewSampleAt<.15)return;
    this.reviewSampleAt=this.clock;
    const actor=(a:Actor)=>({x:a.x,y:a.y,w:a.w,h:a.h,vx:a.vx,vy:a.vy,hp:a.hp});
    this.canvas.dataset.earthReview=JSON.stringify({
      mode:this.mode,paused:this.paused,clock:this.clock,launch:this.launchClock,
      act:this.missionDirector.currentAct?.key,group:this.earthEncounterDirector.currentGroupNumber,
      groupLabel:this.earthEncounterDirector.currentGroupLabel,score:this.score,kills:this.kills,
      player:actor(this.player),shield:this.shield,shieldMax:this.shieldMax,bombs:this.bombs,special:this.special,
      weapon:this.currentWeapon().key,barrels:this.barrels,level:this.xpLevel,armory:this.campaignArmory?.state,
      firing:{family:this.bolts[0]?.weapon?.family,activeBolts:this.bolts.length},
      enemies:this.drones.map(a=>({...actor(a),key:a.enemyKey,stance:a.stance,escort:a.escort})),
      hazards:this.hazards.map(a=>({...actor(a),key:a.hazardKey,ground:a.ground,shielded:!!linkedRelay(a,this.hazards)})),
      shots:this.hostileShots.map(a=>({...actor(a),key:a.projectileKey,tracking:a.track??0,interceptible:a.interceptible})),
      restored:this.groundRestorationPending||this.flightStory?.districtRestored,
      pickups:this.pickups.map(a=>({...actor(a),key:a.pickupKey})),
      boss:this.boss?{...actor(this.boss),key:this.boss.bossKey,state:this.boss.state,attack:this.boss.attackState,shielded:this.bossShielded()}:null,
      warship:this.warship?{...actor(this.warship),state:this.warship.state,phase:this.warshipDirector.phase,
        systems:this.warshipDirector.targetableSystems.map(s=>({key:s.key,hp:s.remainingHp,rect:this.warshipSystemBox(s)})),
        aperture:boardingTargetForWarship(this.warship.x,this.warship.y)}:null,
      fighter:this.selectedShipKey,choices:this.upgradeCards(),
      retry:this.mode==='results'?this.resultsButtons().primary:null,
    });
  }

  private viewW = innerWidth;
  private viewH = innerHeight;

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Size to the VISUAL viewport (what is actually on screen) rather than
    // the layout viewport: on iPhone Safari innerHeight counts the area
    // under the toolbars, so a canvas sized from it renders taller than the
    // visible area and the whole scene squishes into a strip (Ryan's phone,
    // 2026-11-30). visualViewport reports the visible rect exactly.
    const vv = window.visualViewport;
    this.viewW = Math.floor(vv?.width ?? innerWidth);
    this.viewH = Math.floor(vv?.height ?? innerHeight);
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private get w(): number { return this.viewW; }
  private get h(): number { return this.viewH; }

  /** Portrait gate state, owned by LandscapeMode (Michael's order,
   *  2026-11-30: force landscape). While it is up the game renders its
   *  frozen scene and updates nothing, so nobody can be shot through the
   *  card. Absent flag (tests, desktop) means never gated. */
  private landscapeGateHeld(): boolean {
    return (window as unknown as { __codedLandscapeGate?: boolean }).__codedLandscapeGate === true;
  }

  /**
   * The action pad: round arcade buttons stacked into the bottom-right corner,
   * with the two utility buttons up in the top-right.
   *
   * They used to be four rectangles spread across the whole bottom edge, PAUSE
   * on the left and the rest on the right, which ate the full width of the
   * play area. Cornering them keeps the left four-fifths of the screen clear
   * to fly in.
   */
  private get zone() {
    const edge = 14;
    const big = clamp(Math.min(this.w, this.h) * 0.125, 26, 38);
    const mid = big * 0.74;
    const tiny = clamp(big * 0.46, 13, 17);
    const row = this.h - edge - big;
    return {
      special: { cx: this.w - edge - big, cy: row, r: big },
      bomb: { cx: this.w - edge - big * 2 - mid - 10, cy: row + big - mid, r: mid },
      pause: { cx: this.w - edge - tiny, cy: edge + tiny, r: tiny },
      assets: { cx: this.w - edge - tiny * 3 - 10, cy: edge + tiny, r: tiny },
    };
  }

  private frame(dt: number): void {
    if (isGameMenuOpen()) return;
    if (this.landscapeGateHeld()) { this.render(); return; }
    this.earthArrivalFade=Math.max(0,this.earthArrivalFade-dt);
    // Transit still exposes the Comms log. Tick its reveal/input guard before
    // either cinematic returns, without starting the next act's briefing early.
    if(this.earthEntry||this.cloudDescent!==null){
      const transitAct=this.mode==='play'&&this.activePlanetKey==='ledger_prime'&&!this.paused?this.missionDirector.currentAct?.key??null:null;
      if(this.flightStory?.update(dt,transitAct,false,true)){
        this.fighterArmory?.block();
        if(!this.storyCapturedInput){this.input.setActive(false);this.storyCapturedInput=true;}
        this.render();return;
      }
    }
    if(this.mode==='play'&&!this.paused&&!this.campaignArmory?.active&&this.upgradeOffer.length===0)this.orbitalTravel+=dt*STAGES.deep_space_lane.scrollSpeed;
    if(this.earthEntry){
      this.fighterArmory?.block();
      if(!this.storyCapturedInput){this.input.setActive(false);this.storyCapturedInput=true;}
      if(!this.paused){this.updateEarthEntry(dt);this.updateDebris(dt);this.updateWingman(dt);}
      this.render();return;
    }
    if(this.cloudDescent!==null){
      this.fighterArmory?.block();
      if(this.storyCapturedInput){this.input.setActive(true);this.storyCapturedInput=false;}
      if(this.input.consumePause())this.setPaused(!this.paused);
      const cloudTap=this.input.consumeTap();
      if(cloudTap&&inCircle(this.zone.pause,cloudTap.x,cloudTap.y))this.setPaused(!this.paused);
      if(!this.paused&&this.mode==='play'){
        this.clock+=dt;
        this.tickBeaconCooldown(dt);
        if(cloudTap){
          if(inCircle(this.zone.bomb,cloudTap.x,cloudTap.y))this.useBomb();
          else if(inCircle(this.zone.special,cloudTap.x,cloudTap.y))this.useSpecial();
        }
        // Combat is live during the descent: bombs/specials fire, guns
        // auto-fire via updateBolts, and the descent director paces waves.
        if(this.input.consumeSpecial())this.useSpecial();
        if(this.input.consumeBomb())this.useBomb();
        const cloudDouble=this.input.consumeDoubleTap();
        if(cloudDouble&&!this.inControls(cloudDouble.x,cloudDouble.y)){this.bombHintShown=true;this.useBomb();}
        this.cloudDescent=Math.min(CLOUD_DESCENT_DURATION,this.cloudDescent+dt);
        this.movePlayer(dt);this.updateFacing(dt);
        // RCK flies the descent too (round 16): this branch used
        // to skip updateWingman entirely — no movement, no fire,
        // no reinforcement clock — so he vanished for the whole
        // Earth approach, exactly as Michael reported.
        this.updateWingman(dt);
        this.updateDescentEncounters(dt);
        this.updateBolts(dt);this.updateSeekers(dt);
        this.moveDrones(dt);
        this.updateCombatLifecycle(dt);
        if(this.mode!=='play'){this.cloudDescent=null;this.cloudDescentDirector.clear();this.render();return;}
        if(this.cloudDescent>=CLOUD_DESCENT_DURATION){
          this.cloudDescent=null;this.cityPathPosition=0;this.cityHasCloudTail=true;
          this.cloudDescentDirector.clear();
          this.earthEncounterDirector.start(this.missionDirector.currentAct?.key??'');
          this.missionBannerText='CLOUD LAYER CLEARED // LEDGER CITY';this.missionBannerClock=2.8;
          if(this.pendingUpgrades>0)this.openUpgradeChoice();
        }
      }else{
        // Paused: drain combat inputs so they cannot fire on resume.
        this.input.consumeBomb();this.input.consumeDoubleTap();this.input.consumeSpecial();
      }
      this.render();return;
    }
    // Talk scenes hold the world (round 17): while a
    // conversation is up, the fight waits — the game clock
    // itself stops here, before anything below can advance.
    // A tap advances the line (the pause corner still
    // pauses); the voice ending advances it too.
    if (this.talkScene && this.mode === 'play') {
      if (this.input.consumePause()) this.setPaused(!this.paused);
      if (!this.paused) {
        const talkTap = this.input.consumeTap();
        if (talkTap && inCircle(this.zone.pause, talkTap.x, talkTap.y)) this.setPaused(!this.paused);
        else if (talkTap) this.advanceTalkScene();
        this.updateTalkScene(dt);
      }
      this.render();
      this.drawTalkScene();
      return;
    }
    if(!this.campaignArmory?.active)this.clock += dt;
    if (this.mode === 'play' && !this.paused) this.tickBeaconCooldown(dt);
    if(this.mode==='play'&&this.campaignArmory&&this.clock>=this.fighterSyncClock&&(!this.fighterReady||this.campaignArmory.state.rank<Math.min(20,this.xpLevel)))this.syncFighterMastery();
    const storyAct=this.mode==='play'&&this.activePlanetKey==='ledger_prime'&&!this.paused&&!this.campaignArmory?.active?this.missionDirector.currentAct?.key??null:null;
    const restorationSafe=this.groundRestorationPending&&this.drones.length===0&&this.hazards.every(friendlyGround)&&this.hostileShots.length===0;
    if(this.flightStory?.update(dt,storyAct,restorationSafe)){
      this.fighterArmory?.block();
      if(!this.storyCapturedInput){this.input.setActive(false);this.storyCapturedInput=true;}
      this.render();return;
    }
    if(this.fighterArmory?.update(this.mode==='play'&&this.fighterReady)){
      if(!this.storyCapturedInput){this.input.setActive(false);this.storyCapturedInput=true;}
      this.render();return;
    }
    if(this.storyCapturedInput){this.input.setActive(true);this.storyCapturedInput=false;}
    this.actions();
    // Ticked here, after actions() has read it and outside update(), which
    // returns early while the overlay is up -- an arm timer that only runs
    // when the overlay is closed would never expire.
    if (this.upgradeArmClock > 0) this.upgradeArmClock = Math.max(0, this.upgradeArmClock - dt);
    this.update(dt);
    this.render();
    // The boss's talking head rides on top of the world while
    // his voice plays (round 24). Talk scenes draw their own,
    // bigger one; a dead boss never gets one.
    if (!this.talkScene && this.bossTalk && this.mode === 'play') {
      // His talk clock runs only while his voice plays
      // (round 25) — the head is up exactly for the speech.
      this.bossTalkClock += dt;
      this.drawBossTalkHead(false, this.bossTalkClock);
    }
  }

  private actions(): void {
    // The keyboard shortcut stays unconditional: it cannot be hit by accident
    // with a thumb, and it is how the panel gets opened during development.
    if (this.input.consumeDiagnostics()) this.showAssets = !this.showAssets;
    if (this.input.consumeWingmanToggle() && this.mode === 'title') this.wingmanEnabled = !this.wingmanEnabled;
    if (this.input.consumePause() && this.mode === 'play') this.setPaused(!this.paused);
    if (this.launchClock <= 0 && this.input.consumeSpecial() && this.mode === 'play') this.useSpecial();
    if (this.launchClock <= 0 && this.input.consumeBomb() && this.mode === 'play') this.useBomb();

    // Always drained, so a double-tap made in a menu cannot fire a frame later
    // once play resumes.
    const doubleTap = this.input.consumeDoubleTap();
    if (
      doubleTap
      && this.mode === 'play'
      && !this.paused
      && this.launchClock <= 0
      && this.upgradeOffer.length === 0
      && !this.inControls(doubleTap.x, doubleTap.y)
    ) {
      this.bombHintShown = true;
      this.useBomb();
    }

    const tap = this.input.consumeTap();
    if (!tap) return;
    if (this.mode === 'title') {
      // The wingman line on the title is a switch, not a start.
      if (inside(this.wingmanToggleRect(), tap.x, tap.y)) { this.wingmanEnabled = !this.wingmanEnabled; return; }
      this.selectedShipKey = DEFAULT_SHIP.key; this.reset(); return;
    }
    if (this.mode === 'results') {
      const save = this.resumeCheckpoint();
      const buttons = this.resultsButtons();
      if (save && inside(buttons.secondary, tap.x, tap.y)) return this.reset(undefined, { fresh: true });
      return this.reset();
    }
    if (this.mode === 'victory') return this.reset();
    if (this.upgradeOffer.length > 0) {
      // Still arming: this tap was in flight before the cards existed.
      if (this.upgradeArmClock > 0) return;
      const picked = this.upgradeCards().find((card) => inside(card.rect, tap.x, tap.y));
      if (picked) this.applyUpgrade(picked.kind);
      return;
    }
    // The grade card swallows taps whole — and for its first
    // 0.4 s it ignores them (round 8): the tap that killed the
    // last enemy of the act was already in flight when the
    // card appeared, and it should not skip the reward.
    if (this.actGrade) { this.tapActGrade(); return; }
    if (this.diagnostics && inCircle(this.zone.assets, tap.x, tap.y)) return void (this.showAssets = !this.showAssets);
    if (inCircle(this.zone.pause, tap.x, tap.y)) return void this.setPaused(!this.paused);
    if (this.launchClock > 0) return;
    if (inCircle(this.zone.bomb, tap.x, tap.y)) return void this.useBomb();
    if (inCircle(this.zone.special, tap.x, tap.y)) this.useSpecial();
  }

  private update(dt: number): void {
    if (this.mode !== 'play' || this.paused) return;
    // A level-up freezes the fight. Picking an upgrade under fire is not a
    // choice, it is a reflex test.
    if (this.upgradeOffer.length > 0) return;
    // The act grade freezes the fight the same way (round 7):
    // the card ticks down, then the deferred advance runs.
    if (this.actGrade) {
      this.actGrade.clock -= dt;
      if (this.actGrade.clock <= 0) this.dismissActGrade();
      return;
    }

    if (this.launchClock > 0) {
      this.updateLaunchReveal(dt);
      if (this.missionBannerClock > 0) this.missionBannerClock = Math.max(0, this.missionBannerClock - dt);
      return;
    }

    this.movePlayer(dt);
    this.updateWingman(dt);
    this.groundTravel += this.currentStage().scrollSpeed * dt;
    if(this.missionDirector.activeMission&&['ledger_city','regulatory_outpost'].includes(this.currentStage().key))this.cityPathPosition+=dt/10;
    for(const restored of this.restoredGround){restored.y+=this.currentStage().scrollSpeed*dt;restored.life-=dt;}
    this.restoredGround=this.restoredGround.filter(restored=>restored.life>0&&restored.y<this.h+140);
    this.updateFacing(dt);
    this.updateBolts(dt);
    this.updateSeekers(dt);

    if (this.missionDirector.activeMission) {
      this.updateMission(dt);
    } else {
      this.startBossIfReady();
      if (this.boss) {
        this.updateBoss(dt);
        // Escorts were frozen for the whole fight: moveDrones is the only
        // place stance, fire, dodge and patience advance, and it was reached
        // only through updateDrones, which this branch skips. So the screen
        // never flew, never shot, and never broke off -- and ESCORT_PATIENCE,
        // the thing the code claimed made a deadlock impossible, was never
        // decremented at all. This is the missing call.
        this.moveDrones(dt);
      } else if (this.victoryPendingClock <= 0) {
        this.updateDrones(dt);
        this.updateHazards(dt);
      }
    }

    // Run-level clocks, once per play frame in every mode: the
    // opening grace timer, and the chain — which breaks here,
    // in the open, where both of RCK's voices can mark it.
    this.runClock += dt;
    this.bossSayGap = Math.max(0, this.bossSayGap - dt);
    this.chainFlash = Math.max(0, this.chainFlash - dt);
    this.payoffFlash = Math.max(0, this.payoffFlash - dt);
    this.chainPayoffClock = Math.max(0, this.chainPayoffClock - dt);
    if (this.chain.mult > this.actStats.bestMult) this.actStats.bestMult = this.chain.mult;
    const lostMult = chainTick(this.chain, dt);
    if (lostMult >= 5 && this.wingmanEnabled) {
      // Pooled (round 19): the single gloat fired ~34 times a
      // run in Grok's re-play and grated. Same beat, five takes.
      this.sayChainLine('chainBreak', CHAIN_BREAK_GLOATS, 2);
    }
    // The guns-live warning is keyed to the CLOCK only and
    // lands GRACE_WARNING_LEAD seconds early — a warning the
    // player can act on (round 4, G1/G2). It is a beat: the
    // dialogue queue ranks it above any taunt in the way.
    if (!this.graceLineSaid && this.runClock >= OPENING_GRACE_SECONDS - GRACE_WARNING_LEAD) {
      this.graceLineSaid = true;
      if (this.wingmanEnabled) this.sayWingman('Guns are live — keep moving!', 2);
    }

    this.updateCombatLifecycle(dt);
  }

  /** Shared combat effects, damage recovery and run completion for flight and descent. */
  private updateCombatLifecycle(dt:number):void {
    this.updateHostileShots(dt);
    this.updatePickups(dt);
    this.collisions();
    this.updateRings(dt);
    if (this.bombClock > 0) this.bombClock = Math.max(0, this.bombClock - dt);
    if (this.bossClearClock > 0) this.bossClearClock = Math.max(0, this.bossClearClock - dt);
    if (this.wingmanEnabled && !this.bossHalfTaunted && this.boss && this.boss.state === 'fight' && (this.boss.hp ?? 0) <= this.boss.maxHp / 2) {
      this.bossHalfTaunted = true;
      if (!this.stageBanterExchange(bossBanter(this.boss.bossKey, 'half'))) {
        this.sayBoss(directorBossLine(this.rckDirector, true), 1);
      }
    }
    if (this.missionBannerClock > 0) this.missionBannerClock = Math.max(0, this.missionBannerClock - dt);
    // The double-tap nudge only runs while it is still true and still useful:
    // in flight, with a bomb in the rack, and only until the player uses one.
    if (!this.bombHintShown && this.bombs > 0 && this.launchClock <= 0) {
      this.bombHintClock += dt;
    }
    if (this.victoryPendingClock > 0) {
      this.victoryPendingClock = Math.max(0, this.victoryPendingClock - dt);
      if (this.victoryPendingClock === 0) this.finishRun(true);
    }
    if (this.playerHitClock > 0) this.playerHitClock = Math.max(0, this.playerHitClock - dt);
    this.updateDebris(dt);
    this.updateShield(dt);
    this.special = Math.min(100, this.special + dt * 7 * this.pulsePower);
    if ((this.player.hp ?? 0) <= 0 && this.mode === 'play') this.finishRun(false);
  }

  private updateLaunchReveal(dt: number): void {
    this.launchClock = Math.max(0, this.launchClock - dt);
    // The launch has settled; before the battle starts, the
    // two of them talk (round 17): the opening conversation
    // replaces the briefing text that used to cross the screen.
    // Earth campaign runs only, once per run.
    if (this.launchClock <= 0 && !this.openingTalkDone && this.mode === 'play'
      && this.activePlanetKey === 'ledger_prime' && this.wingmanEnabled) {
      this.openingTalkDone = true;
      this.openTalkScene(OPENING_EXCHANGE);
    }
    const elapsed = this.launchTotal - this.launchClock;
    const entranceStart = EARTH_LAUNCH_REVEAL.musicLead + EARTH_LAUNCH_REVEAL.entranceDelay;
    const entranceEnd = entranceStart + EARTH_LAUNCH_REVEAL.entranceDuration;
    const targetY = this.h - 112;
    const startY = this.h + 76;

    if (elapsed < entranceStart) {
      this.player.y = startY;
    } else if (elapsed < entranceEnd) {
      const t = clamp((elapsed - entranceStart) / EARTH_LAUNCH_REVEAL.entranceDuration, 0, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      this.player.y = startY + (targetY - startY) * eased;
    } else {
      this.player.y = targetY;
    }

    if (this.launchClock === 0) {
      this.player.y = targetY;
      this.earthEncounterDirector.start(this.missionDirector.currentAct?.key ?? '');
      this.missionBannerText = 'DEFEND EARTH // FIRST CONTACT INBOUND';
      this.missionBannerClock = 2.8;
    }
  }

  private updateMission(dt: number): void {
    const act = this.missionDirector.currentAct;
    if (!act) return;

    // Three guardian acts now, not one. This used to compare against
    // GARY_FOG_GUARDIAN_PLAN.actKey directly, which is fine with a single boss
    // and silently fatal with three: an act that no branch recognises spawns
    // nothing, and a boss act that spawns nothing never completes, so the level
    // stops dead on it with an empty sky.
    const guardian = guardianPlanFor(act.key);
    if (guardian) {
      if (!this.boss) this.startGuardian(guardian);
      this.updateBoss(dt);
      this.moveDrones(dt);
      return;
    }

    if (act.key === 'final_assault' && this.fogGateActive) {
      // The Fog Breaker fires itself.
      //
      // This used to wait for the player to press the special. Playtesters did
      // not connect the stalled route to that button and flew around in an
      // empty sky for minutes waiting for something to happen -- the fog gate
      // was a puzzle nobody knew they were being asked. It is a beat now: the
      // route opens on its own, with the banner still there to say what did it.
      this.hostileShots = [];
      this.fogCutClock += dt;
      if (this.fogCutClock >= FOG_AUTO_CUT_SECONDS) this.cutFogGate();
      return;
    }

    if (act.mode === 'flight' && earthFlightEncounterFor(act.key)) {
      this.updateAuthoredFlight(dt);
      return;
    }

    if (act.key === 'regulatory_warship') {
      if (!this.warship) this.startRegulatoryWarship();
      this.updateRegulatoryWarship(dt);
      this.moveDrones(dt);
      return;
    }

    if (this.boss) this.updateBoss(dt);
  }

  private startGuardian(plan: GuardianEncounterPlan): void {
    this.screenClock = 0;
    this.screenCooldown = 0;
    const def = this.bossDef(plan.bossKey);
    this.drones = [];
    this.hazards = [];
    this.hostileShots = [];
    this.bolts = [];
    this.dropBossResupply();
    this.cueMusic(plan.musicCueKey);
    this.missionBannerText = plan.approachBanner;
    this.missionBannerClock = 2.8;
    this.boss = {
      x: this.w / 2,
      y: -def.draw.h,
      w: def.hitbox.w,
      h: def.hitbox.h,
      vx: 0,
      vy: 0,
      hp: Math.round(def.hp * this.loadoutScale(def)),
      maxHp: Math.round(def.hp * this.loadoutScale(def)),
      bossKey: def.key,
      state: 'intro',
      age: -plan.musicLeadSeconds,
      fireClock: def.phases[0].fireRate,
      contactClock: 0,
      phaseIndex: 0,
      targetX: this.w / 2,
      attackIndex: 0,
      attackState: 'telegraph',
      attackClock: BOSS_ATTACKS.aimed_volley.telegraph,
      attackAim: this.w / 2,
    };
    // The director speaks for his flagship (Grok's playtest: his
    // boss voice stayed silent through whole boss fights). An
    // entrance line now, a halfway line when the fight turns.
    this.bossHalfTaunted = false;
    this.bossSayGap = 0;
    this.stageBossEntrance(def.key);
  }

  private startRegulatoryWarship(): void {
    this.drones = [];
    this.hazards = [];
    this.hostileShots = [];
    this.bolts = [];
    this.dropBossResupply();
    this.warshipDirector.reset();
    this.cueMusic('boss_regulatory_warship');
    this.missionBannerText = 'CAPITAL SHIP // REGULATORY WARSHIP';
    this.stageBossEntrance('regulatory_warship');
    this.missionBannerClock = 2.8;
    this.warship = {
      x: this.w / 2,
      y: -REGULATORY_WARSHIP.draw.h,
      w: REGULATORY_WARSHIP.draw.w,
      h: REGULATORY_WARSHIP.draw.h,
      vx: 0,
      vy: 0,
      state: 'intro',
      age: 0,
      fireClock: 1,
    };
  }

  private updateRegulatoryWarship(dt: number): void {
    const warship = this.warship;
    if (!warship) return;
    warship.age += dt;

    if (warship.state === 'disabled') return;
    if (warship.state === 'intro') {
      const targetY = this.bossRestY();
      warship.y += (targetY - warship.y) * Math.min(1, dt * 1.35);
      if (warship.age >= 3.2) {
        warship.state = 'fight';
        warship.y = targetY;
        warship.age = 0;
        this.missionBannerText = this.warshipDirector.objective;
        this.missionBannerClock = 2.8;
      }
      return;
    }

    warship.x = this.w / 2 + Math.sin(warship.age * 0.45) * Math.min(42, this.w * 0.08);
    if (this.warshipDirector.shieldCovered) {
      this.shieldCutClock += dt;
      if (this.shieldCutClock >= FOG_AUTO_CUT_SECONDS && this.warshipDirector.exposeShieldRelay()) {
        this.missionBannerText = 'FOG BREAKER // SHIELD RELAY EXPOSED';
        this.missionBannerClock = 2.8;
        sfx.play('pulse');
      }
    } else {
      this.shieldCutClock = 0;
    }
    this.warshipDefenders(dt);
    warship.fireClock -= dt;
    if (warship.fireClock <= 0) {
      this.fireWarshipVolley();
      const phase = this.warshipDirector.phase;
      warship.fireClock = phase === 'batteries' ? 0.95 : phase === 'shield' ? 0.78 : phase === 'engines' ? 0.62 : 0.48;
    }
  }

  /**
   * Fighters scrambled off the capital ship in the back half of the fight.
   *
   * It is a warship with a hangar on it, and it used to sit there alone while
   * its own systems were dismantled one at a time. Once the batteries and the
   * shield relay are gone it starts putting fighters up -- more of them, and
   * faster, once the engines go and the hangar itself is the target.
   */
  private warshipDefenders(dt: number): void {
    const phase = this.warshipDirector.phase;
    if (phase !== 'engines' && phase !== 'hangar') return;

    this.warshipLaunchClock -= dt;
    if (this.warshipLaunchClock > 0) return;
    this.warshipLaunchClock = phase === 'hangar' ? WARSHIP_LAUNCH_FAST : WARSHIP_LAUNCH_INTERVAL;

    const cap = phase === 'hangar' ? WARSHIP_DEFENDER_CAP + 2 : WARSHIP_DEFENDER_CAP;
    if (this.drones.length >= cap) return;

    const warship = this.warship;
    if (!warship) return;
    const count = phase === 'hangar' ? 2 : 1;
    const key = availableEnemyKeys(ENEMIES, Math.max(4, this.wave)).slice(-1)[0] ?? 'regulator_drone';
    const def = this.enemyDef(key);
    for (let i = 0; i < count; i += 1) {
      const x = clamp(warship.x + (i === 0 ? -1 : 1) * (26 + Math.random() * 40), 26, this.w - 26);
      this.drones.push({
        x,
        y: warship.y + warship.h * 0.3,
        w: def.hitbox.w,
        h: def.hitbox.h,
        vx: 0,
        vy: def.baseSpeed,
        hp: this.enemyHp(def),
        maxHp: this.enemyHp(def),
        enemyKey: key,
        age: 0,
        anchorX: x,
        phase: Math.random() * Math.PI * 2,
        direction: i === 0 ? -1 : 1,
        fireClock: 0.25 + Math.random() * 0.35,
        stance: 'entering',
        stationX: x,
        stationY: this.pickStationY(),
        stanceClock: 0,
        patience: ENEMY_PATIENCE_MIN + Math.random() * ENEMY_PATIENCE_VARY,
        dodgeCooldown: 0,
        atRest: false,
        // Not escorts: the warship has no shield to hang on them, and the
        // fight already has its own gate in the Fog Breaker relay.
        escort: false,
      });
    }
    if (this.missionBannerClock <= 0) {
      this.missionBannerText = 'HANGAR LAUNCH // FIGHTERS INBOUND';
      this.missionBannerClock = 1.8;
    }
  }

  private fireWarshipVolley(): void {
    const warship = this.warship;
    if (!warship || warship.state !== 'fight') return;
    const phase = this.warshipDirector.phase;
    const count = phase === 'batteries' ? 2 : phase === 'shield' ? 3 : phase === 'engines' ? 5 : 7;
    const speed = phase === 'batteries' ? 215 : phase === 'shield' ? 230 : phase === 'engines' ? 250 : 270;
    const spread = phase === 'batteries' ? 0.22 : phase === 'shield' ? 0.2 : phase === 'engines' ? 0.17 : 0.14;
    const aimed = Math.atan2(this.player.y - warship.y, this.player.x - warship.x);
    const middle = (count - 1) / 2;
    for (let index = 0; index < count; index += 1) {
      const angle = aimed + (index - middle) * spread;
      this.hostileShots.push({
        x: warship.x,
        y: warship.y + 36,
        w: 10,
        h: 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        damage: 1,
        color: phase === 'hangar' ? '#ff3355' : '#ff8a3d',
        projectileKey: phase === 'engines' || phase === 'hangar' ? 'enemy_missile' : 'enemy_red_bullet',
      });
    }
  }

  /**
   * Cloud descent encounters: airborne drones only, paced by the director.
   * Ground hazards/turrets stay city-gated — the descent spawns no hazards.
   */
  private updateDescentEncounters(dt: number): void {
    const activeThreats = this.drones.length;
    const state = this.cloudDescentDirector.update(dt, activeThreats);
    for (const spawn of state.spawns) {
      if (spawn.kind === 'enemy') this.spawnMissionDrone(spawn.enemyKey, spawn.x);
    }
  }

  private updateAuthoredFlight(dt: number): void {
    const beaconLesson=this.earthEncounterDirector.currentGroupLabel?.startsWith('CLARITY BEACON');
    // The authored sequencer paces on AUTHORED threats only. The
    // director's campaign filler shares the sky but not the script:
    // if his hulls counted here, the next authored group would wait
    // on a stream that is not the act's to clear.
    const activeThreats = this.drones.filter((drone) => !drone.filler).length + this.hazards.filter(h=>!friendlyGround(h)||(beaconLesson&&h.y<this.h*.6)).length;
    if(activeThreats===0&&this.groundRestorationPending&&this.flightStory&&!this.flightStory.districtRestored){this.hostileShots=[];return;}
    const state = this.earthEncounterDirector.update(dt, activeThreats);
    for (const spawn of state.spawns) {
      if (spawn.kind === 'enemy') this.spawnMissionDrone(spawn.enemyKey, spawn.x);
      else this.spawnMissionHazard(spawn.hazardKey, spawn.x, spawn.side);
    }
    this.maybeBankMidActCheckpoint();
    // The quiet window (round 7): an authored group just
    // landed — the director stops sending for a few seconds
    // and lets the set-piece own the sky.
    if (state.spawns.length > 0) {
      this.campaignFillerClock = Math.max(this.campaignFillerClock, CAMPAIGN_QUIET_WINDOW);
    }
    // Deference: authored groups spawn regardless of the cap.
    // When one lands on a sky the director is using and pushes
    // the load past it, he pulls his filler back until the
    // authored beat has its sky again (round 6: load peaked at
    // 16 against a cap of 6-8 — authored hulls stacked on his).
    let load = this.arenaLoad();
    const cap = this.arenaEnemyCap();
    if (load > cap) {
      for (const drone of this.drones) {
        if (load <= cap) break;
        if (drone.filler && drone.stance !== 'fleeing') {
          drone.stance = 'fleeing';
          drone.direction = drone.x < this.w / 2 ? -1 : 1;
          load -= HULL_COMBAT[this.enemyDef(drone.enemyKey).hull].slots;
        }
      }
    }
    this.updateCampaignFiller(dt, state.completed);
    this.moveDrones(dt);
    this.moveHazards(dt);

    if (state.completed && this.drones.length === 0 && this.hazards.every(friendlyGround)) this.completeMissionFlightAct();
  }

  private spawnMissionDrone(enemyKey: string, xRatio: number): void {
    const def = this.enemyDef(enemyKey);
    const x = clamp(xRatio * this.w, 30, this.w - 30);
    const pressure = Math.max(0, this.missionDirector.currentActIndex - 1) * 5;
    this.drones.push({
      x,
      y: -35,
      w: def.hitbox.w,
      h: def.hitbox.h,
      vx: 0,
      vy: def.baseSpeed + pressure,
      hp: this.enemyHp(def),
      maxHp: this.enemyHp(def),
      enemyKey: def.key,
      age: 0,
      anchorX: x,
      phase: xRatio * Math.PI * 2,
      direction: xRatio < 0.5 ? 1 : -1,
      fireClock: 0.25 + Math.random() * 0.35,
      stance: 'entering',
      stationX: x,
      stationY: this.pickStationY(),
      stanceClock: 0,
      patience: ENEMY_PATIENCE_MIN + Math.random() * ENEMY_PATIENCE_VARY,
      dodgeCooldown: 0,
      atRest: false,
      escort: false,
    });
  }

  private spawnMissionHazard(hazardKey: string, xRatio: number, requestedSide?: -1 | 1): void {
    const def = this.hazardDef(hazardKey);
    const side: -1 | 1 = requestedSide ?? (xRatio < 0.5 ? -1 : 1);
    const x = clamp(xRatio * this.w, 28, this.w - 28);
    this.hazards.push({
      x,
      y: -def.draw.h,
      w: def.hitbox.w,
      h: def.hitbox.h,
      vx: 0,
      vy: this.currentStage().scrollSpeed,
      hp: this.hazardHp(def),
      hazardKey: def.key,
      fireClock: def.fires ? 0.95 : 0,
      side,
      ground:groundDefense(def.key,`${this.missionDirector.currentAct?.key}:${this.earthEncounterDirector.currentGroupNumber}`,xRatio*.4),
    });
  }

  /**
   * Mid-act checkpoint (round 22, Michael's order: "you don't restart
   * after death"). Act-start checkpoints alone meant dying four minutes
   * into a five-minute act replayed the whole act. So once a flight
   * act's authored groups are half flown, the run banks a second
   * checkpoint that resumes at the group in play. Banked once per act
   * per run; the banner tells the player it landed, the same words the
   * act-start banks use.
   */
  private maybeBankMidActCheckpoint(): void {
    const mission = this.missionDirector.activeMission;
    const act = this.missionDirector.currentAct;
    if (!mission || !act || !this.activePlanetKey) return;
    if (this.midCheckpointAct === act.key) return;
    const total = this.earthEncounterDirector.totalGroups;
    if (total < 4) return;
    const groupIndex = this.earthEncounterDirector.currentGroupIndex;
    if (groupIndex < Math.floor(total / 2)) return;
    const def = mission.checkpoints.find((item) => item.resumeActKey === act.key);
    if (!def) return;
    this.midCheckpointAct = act.key;
    this.progress = recordMissionCheckpoint(this.progress, {
      planetKey: this.activePlanetKey,
      missionKey: mission.key,
      checkpointKey: `${def.key}.mid`,
      checkpointLabel: `${def.label} MIDPOINT`,
      resumeActKey: def.resumeActKey,
      shipKey: this.selectedShipKey,
      weaponTier: this.weaponTier(),
      bombs: this.bombs,
      score: this.score,
      savedAt: Date.now(),
      resumeGroup: groupIndex,
      ...this.upgradeSnapshot(),
    });
    this.saveProgress();
    this.missionBannerText = `CHECKPOINT SECURED // ${def.label} MIDPOINT`;
    this.missionBannerClock = 2.8;
  }

  /**
   * Banks the checkpoint that resumes into whichever act is current.
   *
   * Shared by the two paths that finish an act, rather than written twice:
   * a flight act records the act it is about to enter, and a guardian act
   * records the one it has just entered. Both mean "if you die now, come back
   * here", and duplicating that would be one snapshot field away from a resume
   * that silently loses a rank or a barrel.
   *
   * Returns the checkpoint banked, or null when the act has none -- the
   * opening cinematic and the closing beat deliberately do not.
   */
  private recordCheckpointForCurrentAct(): MissionCheckpointDef | null {
    const mission = this.missionDirector.activeMission;
    const act = this.missionDirector.currentAct;
    if (!mission || !act || !this.activePlanetKey) return null;
    const checkpoint = mission.checkpoints.find((item) => item.resumeActKey === act.key);
    if (!checkpoint) return null;
    this.progress = recordMissionCheckpoint(this.progress, {
      planetKey: this.activePlanetKey,
      missionKey: mission.key,
      checkpointKey: checkpoint.key,
      checkpointLabel: checkpoint.label,
      resumeActKey: checkpoint.resumeActKey,
      shipKey: this.selectedShipKey,
      weaponTier: this.weaponTier(),
      bombs: this.bombs,
      score: this.score,
      savedAt: Date.now(),
      ...this.upgradeSnapshot(),
    });
    this.saveProgress();
    return checkpoint;
  }

  /** Grade the act that just ended and hold the advance
   *  behind the card (round 7). The fight freezes while the
   *  card is up; a tap or the clock dismisses it and the
   *  deferred advance runs. Stats reset for the next act at
   *  the moment the advance fires, so nothing is double-counted
   *  and nothing is lost. */
  private showActGrade(advance: () => void, title: string): void {
    const stats = this.actStats;
    this.actGrade = {
      title,
      grade: computeActGrade(stats, this.wingmanEnabled),
      kills: stats.kills,
      bestMult: stats.bestMult,
      hits: stats.hits,
      wingmanLived: this.wingmanEnabled ? !stats.wingmanLost : null,
      clock: GRADE_SHOW_SECONDS,
    };
    this.pendingActAdvance = () => {
      advance();
      this.actStats = { kills: 0, hits: 0, bestMult: 1, wingmanLost: false };
    };
  }

  /** A tap on the grade card: honored only once the card has
   *  been up a beat (see the tap handler). */
  private tapActGrade(): void {
    if (this.actGrade && this.actGrade.clock <= GRADE_SHOW_SECONDS - 0.4) this.dismissActGrade();
  }

  private dismissActGrade(): void {
    if (!this.actGrade) return;
    this.actGrade = null;
    const advance = this.pendingActAdvance;
    this.pendingActAdvance = null;
    advance?.();
  }

  private completeMissionFlightAct(): void {
    if (this.actGrade) return;
    if (!this.missionDirector.activeMission || !this.missionDirector.currentAct) return;
    this.showActGrade(() => this.advanceFromFlightAct(), 'ACT COMPLETE');
  }

  private advanceFromFlightAct(): void {
    const mission = this.missionDirector.activeMission;
    const act = this.missionDirector.currentAct;
    if (!mission || !act) return;

    const nextAct = mission.acts[this.missionDirector.currentActIndex + 1];
    const checkpoint = nextAct
      ? mission.checkpoints.find((item) => item.resumeActKey === nextAct.key)
      : undefined;

    if (checkpoint && this.activePlanetKey) {
      this.progress = recordMissionCheckpoint(this.progress, {
        planetKey: this.activePlanetKey,
        missionKey: mission.key,
        checkpointKey: checkpoint.key,
        checkpointLabel: checkpoint.label,
        resumeActKey: checkpoint.resumeActKey,
        shipKey: this.selectedShipKey,
        weaponTier: this.weaponTier(),
        bombs: this.bombs,
        score: this.score,
        savedAt: Date.now(),
        ...this.upgradeSnapshot(),
      });
      this.saveProgress();
    }

    this.drones = [];
    this.hazards = [];
    this.hostileShots = [];
    const entered = this.missionDirector.advance();
    this.wave = Math.max(1, this.missionDirector.currentActIndex + 1);
    this.earthEncounterDirector.start(entered?.key ?? '');

    if (entered?.key === 'regulatory_warship') {
      this.missionBannerText = 'CAPITAL SHIP SIGNAL // REGULATORY WARSHIP';
    } else if (checkpoint && entered?.mode === 'boss') {
      this.missionBannerText = `CHECKPOINT SECURED // ${checkpoint.label} // GUARDIAN SIGNAL`;
    } else if (checkpoint) {
      this.missionBannerText = `CHECKPOINT SECURED // ${checkpoint.label}`;
    } else {
      this.missionBannerText = entered?.label ?? 'SECTOR CLEAR';
    }
    this.missionBannerClock = 2.8;
  }

  private movePlayer(dt: number): void {
    const pointer = this.input.pointer;
    const origin = this.input.pointerOrigin;
    const axis = this.input.axis();
    // Ask where the gesture STARTED, not where the finger is now. Testing the
    // live position turned every button into a wall the fighter could not be
    // dragged across -- you cannot lift a thumb over an obstacle mid-drag.
    // ...unless the finger has actually travelled, in which case it is a drag
    // and steers whatever it started on. The bottom-right pad is where a thumb
    // rests on a phone; without this, planting it there and pulling down moved
    // the fighter not at all.
    const usingPointer = Boolean(
      pointer && origin && (!this.inControls(origin.x, origin.y) || this.input.dragged),
    );
    if (usingPointer && pointer) {
      this.player.x += (pointer.x - this.player.x) * Math.min(1, dt * 14);
      this.player.y += (pointer.y - this.player.y) * Math.min(1, dt * 14);
    } else {
      const ship = this.playerDef();
      this.player.x += axis.x * ship.speed * dt;
      this.player.y += axis.y * ship.speed * dt;
    }
    const lane = this.playerLane();
    this.player.x = clamp(this.player.x, 28, this.w - 28);
    this.player.y = clamp(this.player.y, lane.top, lane.bottom);

    // Records what is actually steering the ship each second. If the fighter
    // drifts on its own, this shows whether the input is non-zero while the
    // player is not touching the screen, and by how much.
    debugLog.sample('move', 1000, 'input', 'player move', {
      source: usingPointer ? 'pointer' : 'axis',
      ax: Math.round(axis.x * 100) / 100,
      ay: Math.round(axis.y * 100) / 100,
      x: Math.round(this.player.x),
      y: Math.round(this.player.y),
    });
  }

  /**
   * Vertical band the fighter may occupy.
   *
   * Portrait used to reserve the top 34%. On a 393x793 phone that is a hard,
   * invisible wall at y=270: drag a thumb to the top of the screen and the ship
   * stops dead underneath it with no feedback of any kind, which is what
   * "I can't move my ship up" turned out to mean. Landscape had long since been
   * cut to 12% for its own reasons, so the same game rotated obeyed a different
   * rule -- and 34% put more than half the enemy station band (14% to 52%) in a
   * place the player could never fly.
   *
   * Both orientations now use the same shallow margin, which reaches the top of
   * the formation. The bottom keeps clearance for nothing: the fighter must be
   * able to sit at the very bottom edge.
   */
  private playerLane(): { top: number; bottom: number } {
    // A duel opens the arena further still: you have to be able to get above a
    // boss to flank it.
    const top = this.h * (this.duelling() ? DUEL_LANE_TOP : FLIGHT_LANE_TOP);
    // The fighter must be able to sit at the very bottom edge. Reserving room
    // for the on-canvas controls left it stranded a ship-height up.
    const bottom = this.h - 22;
    return { top, bottom: Math.max(top + 40, bottom) };
  }

  /** True while a boss is actually fighting, which is when lock-step applies. */
  private duelling(): boolean {
    return this.boss?.state === 'fight';
  }

  /**
   * Swing both noses onto each other.
   *
   * The player's turn is fast enough to feel locked on without snapping; the
   * boss turns more slowly, so a fast fighter can get around behind it. Outside
   * a duel the fighter returns to pointing up, which is what every other part
   * of the game assumes.
   */
  private updateFacing(dt: number): void {
    const boss = this.boss;
    const target = boss && boss.state === 'fight'
      ? Math.atan2(boss.y - this.player.y, boss.x - this.player.x)
      : -Math.PI / 2;
    this.playerFacing = turnToward(this.playerFacing, target, DUEL_TURN * dt);
    if (boss) {
      const atPlayer = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
      this.bossFacing = turnToward(this.bossFacing, atPlayer, BOSS_TURN * dt);
    }
  }

  /** Everything the seeker will chase, nearest first. */
  private seekerTargets(): Array<{ x: number; y: number }> {
    const targets: Array<{ x: number; y: number }> = [];
    for (const drone of this.drones) if ((drone.hp ?? 0) > 0) targets.push(drone);
    for (const hazard of this.hazards) if ((hazard.hp ?? 0) > 0&&!friendlyGround(hazard)&&!linkedRelay(hazard,this.hazards)) targets.push(hazard);
    if (this.boss?.state === 'fight') targets.push(this.boss);
    if (this.warship?.state === 'fight') {
      for (const system of this.warshipDirector.targetableSystems) targets.push(this.warshipSystemCenter(system));
    }
    return targets;
  }

  /**
   * Seeker missiles: launched on their own timer once the ladder is deep
   * enough, and steered rather than aimed. They turn at a fixed rate toward
   * the nearest target, so they curve into things instead of snapping onto
   * them -- a missile that cannot miss is not interesting to watch.
   */
  private updateSeekers(dt: number): void {
    const twin=this.fighterReady&&this.campaignArmory?fighterTwinSeekers(this.campaignArmory.state,this.playerDef().fireRate/DEFAULT_SHIP.fireRate):null;
    if (twin||this.xpLevel >= SEEKER_UNLOCK_LEVEL) {
      this.seekerClock -= dt;
      const count=twin?2:1;
      if (this.seekerClock <= 0 && this.seekerTargets().length > 0 && (!twin||this.seekers.length+count<=TWIN_SEEKER_MAX_ACTIVE)) {
        this.seekerClock = twin?.interval??SEEKER_INTERVAL;
        const heading=this.playerFacing+Math.PI/2;
        for(const side of twin?[-1,1]:[0]){
          const lateral=side*20;
          const angle=this.playerFacing+side*.22;
          this.seekers.push({
            x: this.player.x+lateral*Math.cos(heading)+Math.cos(this.playerFacing)*10,
            y: this.player.y+lateral*Math.sin(heading)+Math.sin(this.playerFacing)*10,
            w:10,h:22,vx:Math.cos(angle)*SEEKER_SPEED,vy:Math.sin(angle)*SEEKER_SPEED,
            damage:twin?.damage??SEEKER_DAMAGE,angle,age:0,
          });
        }
        sfx.play('shoot');
      }
    }

    const targets = this.seekerTargets();
    for (const seeker of this.seekers) {
      seeker.age += dt;
      let best: { x: number; y: number } | null = null;
      let bestDistance = Infinity;
      for (const target of targets) {
        const distance = Math.hypot(target.x - seeker.x, target.y - seeker.y);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = target;
        }
      }
      if (best) {
        const desired = Math.atan2(best.y - seeker.y, best.x - seeker.x);
        // Shortest way round, so a target behind the missile is not chased
        // the long way about.
        let delta = desired - seeker.angle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        seeker.angle += clamp(delta, -SEEKER_TURN * dt, SEEKER_TURN * dt);
      }
      seeker.vx = Math.cos(seeker.angle) * (seeker.speed ?? SEEKER_SPEED);
      seeker.vy = Math.sin(seeker.angle) * (seeker.speed ?? SEEKER_SPEED);
      seeker.x += seeker.vx * dt;
      seeker.y += seeker.vy * dt;
    }
    this.seekers = this.seekers.filter((seeker) => (
      seeker.age < SEEKER_LIFE && seeker.y > -60 && seeker.y < this.h + 60 && seeker.x > -60 && seeker.x < this.w + 60
    ));
  }

  /**
   * Put a line on a speaker's stage — or in his queue when the
   * stage is mid-beat. Priority 1 (a beat: a warning, a chain
   * callout, a comeback, a boss entrance) ranks ahead of queued
   * priority-0 taunts; a full queue sheds its lowest, oldest
   * line — and a taunt that arrives at a full queue of beats
   * sheds ITSELF. No line ever silently overwrites a waiting
   * one (round 4, C1). Priority 2 (the guns-live warning, the
   * chain-break gloat) CUTS the held line and takes the stage
   * at once: round 5 measured the warning landing 0.56 s ahead
   * of the guns when it had to wait out a hold, and the gloat
   * arriving 1-2 s after the break it was mourning.
   */
  private setDialogue(speaker: 'wingman' | 'boss' | 'xrpman', text: string, priority = 0): void {
    const current = this.dialogue.find((entry) => entry.speaker === speaker);
    if (current && current.text !== text && current.age < DIALOGUE_MIN_HOLD && priority < 2) {
      const queue = this.dialogueQueue[speaker];
      const at = queue.findIndex((item) => item.priority < priority);
      if (at === -1) queue.push({ text, priority, waited: 0 });
      else queue.splice(at, 0, { text, priority, waited: 0 });
      if (queue.length > DIALOGUE_QUEUE_MAX) {
        // Shed the lowest rank; ties go to the oldest. The new
        // line is in the queue by now, so a low-priority arrival
        // at a queue full of beats drops itself, never a beat.
        let shed = 0;
        for (let i = 1; i < queue.length; i += 1) {
          if (queue[i].priority <= queue[shed].priority) shed = i;
        }
        queue.splice(shed, 1);
      }
      return;
    }
    this.dialogue = this.dialogue.filter((entry) => entry.speaker !== speaker);
    this.dialogue.push({ speaker, text, clock: 4.5, age: 0 });
    this.emitVoice(speaker, text);
  }

  private sayWingman(line: string, priority = 0): void {
    this.setDialogue('wingman', line, priority);
  }

  /** The last chain-pool line spoken, per pool (round 19):
   *  the living-lines picker never repeats it back to back. */
  private lastChainLine: Record<string, string> = {};

  /** Draw one line from a chain pool with the living-lines
   *  weighting (round 19): lines heard less weigh more, the
   *  just-spoken line sits out, and every pick is counted in
   *  the shared hearing record the wingman and director use,
   *  so the pools stay fresh across runs, not just in one. */
  private pickChainLine(poolKey: string, pool: BanterLine[]): BanterLine {
    const last = this.lastChainLine[poolKey];
    let total = 0;
    const weights = pool.map((line) => {
      const weight = line.text === last ? 0 : 1 / (1 + (this.lineUse[line.text] ?? 0));
      total += weight;
      return weight;
    });
    let roll = Math.random() * (total > 0 ? total : 1);
    let picked = pool[0];
    for (let i = 0; i < pool.length; i += 1) {
      roll -= weights[i];
      if (roll <= 0) { picked = pool[i]; break; }
    }
    if (total === 0) picked = pool[Math.floor(Math.random() * pool.length)];
    this.lastChainLine[poolKey] = picked.text;
    this.lineUse[picked.text] = (this.lineUse[picked.text] ?? 0) + 1;
    return picked;
  }

  /** Stage one pooled chain line through its own speaker. */
  private sayChainLine(poolKey: string, pool: BanterLine[], priority: number): void {
    const line = this.pickChainLine(poolKey, pool);
    if (line.speaker === 'boss') this.sayBoss(line.text, priority);
    else this.sayWingman(line.text, priority);
  }

  private sayBoss(line: string, priority = 0): void {
    this.setDialogue('boss', line, priority);
  }

  private sayXrpman(line: string, priority = 0): void {
    this.setDialogue('xrpman', line, priority);
  }

  /** Queue a scripted exchange: lines enter the stage one at a
   * time, in order, whenever the stage is empty (pumped in
   * updateWingman) — a conversation, never a stack. */
  private stageBanterExchange(lines: BanterLine[] | null): boolean {
    if (!lines || lines.length === 0) return false;
    this.banterQueue.push(...lines);
    return true;
  }

  /** Boss entrance voice: the scripted banter when this boss has
   * one, else the director's own entrance line, as before.
   * Round 17: a scripted entrance is a TALK SCENE now — the
   * boss speaks first, with his picture and name on the line,
   * the heroes answer with theirs, and only then does the
   * fight start. Michael could not tell the three voices
   * apart when the exchange played bare over the fight. */
  private stageBossEntrance(bossKey: string): void {
    if (!this.wingmanEnabled) return;
    const entrance = bossBanter(bossKey, 'entrance');
    if (entrance) {
      // Round 18: the boss's aside to the player leads the
      // scene — he sends out his squads and dares them in
      // before the heroes' exchange begins, in words the
      // heroes never hear.
      const scene = [...(BOSS_ASIDES[bossKey] ?? []), ...entrance];
      if (this.talkScene) { this.stageBanterExchange(scene); return; }
      this.openTalkScene(scene, bossKey);
      return;
    }
    this.sayBoss(directorBossLine(this.rckDirector, false), 1);
  }

  /** Open a talk scene: the world holds still (frame() routes
   * around update() while a scene is up) and the first line's
   * voice starts at once. */
  private openTalkScene(lines: BanterLine[], bossKey: string | null = null): void {
    if (!lines || lines.length === 0) return;
    this.talkScene = { lines: [...lines], index: 0, clock: 0, talkClock: 0, bossKey };
    this.talkEndedFor = null;
    const line = this.talkScene.lines[0];
    // Scene lines cut deliberately: whatever was mid-sentence
    // when the scene opened yields the stage at once instead
    // of queueing behind (round 19).
    this.emitVoice(line.speaker, line.text, true);
  }

  private advanceTalkScene(): void {
    const scene = this.talkScene;
    if (!scene) return;
    scene.index += 1;
    scene.clock = 0;
    scene.talkClock = 0;
    this.talkEndedFor = null;
    if (scene.index >= scene.lines.length) { this.talkScene = null; return; }
    const line = scene.lines[scene.index];
    this.emitVoice(line.speaker, line.text, true);
  }

  /** Tick the scene: a line yields when its voice actually
   * ends, or when its reading time runs out (the backstop for
   * a line with no clip, and the only clock in test rigs).
   * Round 18: the first backstop was sized to reading speed,
   * but the VOICES run slower than reading — the timer fired
   * mid-line and the next voice cut the current one off
   * (Michael: "they interrupt each other"). The backstop is
   * now a true backstop, sized well past any clip: the
   * voice's own end is the normal advance, the timer only
   * rescues a line that truly has no voice. */
  private updateTalkScene(dt: number): void {
    const scene = this.talkScene;
    if (!scene) return;
    scene.clock += dt;
    const line = scene.lines[scene.index];
    // Round 25: the talk clock runs only while this line's
    // voice is actually playing — the speaker's face freezes
    // the moment the voice stops (Michael's rule).
    if (this.voiceLive && this.voiceLive.speaker === line.speaker && this.voiceLive.text === line.text) {
      scene.talkClock += dt;
    }
    const readTime = Math.min(11, 3.0 + line.text.length * 0.09);
    // Round 19: the end must be this line's OWN (see
    // talkEndedFor) — another line's end no longer advances.
    const ownEnd = this.talkEndedFor !== null
      && this.talkEndedFor.speaker === line.speaker
      && this.talkEndedFor.text === line.text;
    if ((ownEnd && scene.clock > 1.2) || scene.clock >= readTime) this.advanceTalkScene();
  }

  /**
   * The director's pick, on the same rails the random formation
   * picker always obeyed: only hulls this wave has unlocked, only
   * what fits the arena room left. His cadence rides along — press
   * tightens the spawn clock, mercy breathes it out.
   */
  private directorPick(room: number): string | undefined {
    const decision = this.askDirector(room);
    return decision.key ?? undefined;
  }

  /**
   * One decision from the director, whoever is asking — the
   * drone clock in open play, or the boss's pressure trickle
   * during a fight. Same book, same rails, same voice: there is
   * one commander in this game, and every enemy that arrives
   * outside the authored mission scripts is his order.
   */
  private askDirector(room: number): DirectorDecision {
    const ship = this.playerDef();
    const decision = directorDecide(this.rckDirector, this.shipBook, {
      wave: this.wave,
      playerHull: Math.max(0, (this.player.hp ?? 0) / Math.max(1, ship.hp)),
      playerHp: this.player.hp ?? 0,
      killsThisWave: this.killedThisWave,
      escapedThisWave: this.escapedThisWave,
      wingmanAlive: Boolean(this.wingman && this.wingman.mode !== 'ejected'),
      fieldCount: this.drones.length,
    }, room, (key) => this.formationCost(key), availableEnemyKeys(ENEMIES, this.wave));
    this.directorCadence = decision.cadence;
    this.directorCount = decision.count;
    if (decision.say && this.bossSayGap <= 0) {
      this.sayBoss(decision.say);
      this.bossSayGap = BOSS_SAY_GAP;
    }
    return decision;
  }

  /**
   * The director's traffic in a campaign flight act (Michael's
   * call, 2026-11-28: RCK commands the general traffic in campaign
   * too; the authored beats stay authored). His filler flies
   * AROUND the authored spine: picks come from the same ship book,
   * on the same arena budget the authored hulls already count
   * against, and his strategies and voice run exactly as in solo.
   * The moment the authored encounter completes, he recalls the
   * filler — those hulls break off and flee — so the act still
   * closes on the authored stragglers alone and the completion
   * gate is never held open by a stream that has stopped.
   */
  private updateCampaignFiller(dt: number, encounterCompleted: boolean): void {
    if (!this.wingmanEnabled) return;
    const actKey = this.missionDirector.currentAct?.key ?? null;
    if (actKey !== this.campaignFillerActKey) {
      this.campaignFillerActKey = actKey;
      this.campaignFillerClock = 0;
    }
    if (encounterCompleted) {
      for (const drone of this.drones) {
        if (drone.filler && drone.stance !== 'fleeing') {
          drone.stance = 'fleeing';
          drone.direction = drone.x < this.w / 2 ? -1 : 1;
        }
      }
      return;
    }
    this.campaignFillerClock -= dt;
    if (this.campaignFillerClock > 0) return;
    const room = this.arenaEnemyCap() - this.arenaLoad();
    const enemyKey = room > 0 ? this.directorPick(room) : undefined;
    if (enemyKey === undefined) {
      this.campaignFillerClock = ARENA_FULL_RETRY;
      return;
    }
    const def = this.enemyDef(enemyKey);
    this.spawnFormation(enemyKey, true);
    this.campaignFillerClock = Math.min(def.spawnRate, spawnInterval(this.wave)) * this.directorCadence;
  }

  /**
   * Pay a kill through the chain: the kill feeds the chain,
   * the chain sets the price. Milestones get a voice — his
   * wingman cheers the climb, his commander answers it — and
   * only in the directed mode; the chain itself scores in
   * every mode. XP is NOT multiplied (it is awarded on base
   * score at the kill sites): the chain is a score chase,
   * not a progression accelerator.
   */
  private chainKillScore(base: number): number {
    this.baseScore += base;
    const { mult, milestone } = chainKill(this.chain);
    if (milestone !== null) this.chainFlash = 0.35;
    if (milestone === 10) {
      // The payoff (round 7): topping out a chain is the best
      // moment in the game, so it pays out — a flash and a few
      // seconds of wider spread. Once per climb: chainKill only
      // reports the milestone on the kill that REACHES x10.
      this.payoffFlash = 0.35;
      this.chainPayoffClock = CHAIN_PAYOFF_SECONDS;
    }
    if (this.wingmanEnabled && milestone !== null) {
      // Chain callouts are beats — in round 4 an x3 callout was
      // eaten by a "Back on the wing" arriving 1.7 s later; the
      // queue ranks these above taunts so the climb is heard.
      // Pooled (round 19): these were four fixed lines and the
      // journal's most-repeated lines in the game — the x3
      // callout alone fired ~70 times a run. Each milestone
      // now draws a living pool (see CHAIN_CALLOUTS).
      if (milestone === 3) this.sayChainLine('x3', CHAIN_CALLOUTS.x3, 1);
      else if (milestone === 5) this.sayChainLine('x5', CHAIN_CALLOUTS.x5, 1);
      else if (milestone === 8) this.sayChainLine('x8', CHAIN_CALLOUTS.x8, 1);
      else if (milestone === 10) this.sayChainLine('x10', CHAIN_CALLOUTS.x10, 1);
    }
    return base * mult;
  }

  /**
   * RCK's wingman, stepped once per play frame. All decisions live
   * in WingmanPilot; this hook only feeds it the world, spawns his
   * bolts into the same stream the player's guns use, and shows
   * his lines. He spawns lazily on the first play frame of a run
   * and, once ejected, stays out until the next run (wingmanDown).
   */
  private updateWingman(dt: number): void {
    // Banter pump: a scripted exchange takes the stage one line
    // at a time, only when nothing else is staged.
    if (this.banterQueue.length > 0 && this.dialogue.length === 0) {
      const next = this.banterQueue.shift()!;
      this.setDialogue(next.speaker, next.text, 1);
    }
    // Queued lines age while they wait. A boss taunt that has
    // waited past its moment expires unspoken (round 7) —
    // beats are exempt; they are the moments.
    for (const speaker of ['wingman', 'boss', 'xrpman'] as const) {
      const queue = this.dialogueQueue[speaker];
      for (const item of queue) item.waited += dt;
      if (speaker === 'boss' && this.boss) {
        this.dialogueQueue.boss = queue.filter((item) => item.priority > 0 || item.waited <= TAUNT_QUEUE_EXPIRY);
      }
    }
    if (this.saveComboClock > 0) this.saveComboClock = Math.max(0, this.saveComboClock - dt);
    // The dialogue clock: a staged line ages; when its beat is
    // up (or it expires) the head of the speaker's queue takes
    // the stage — beats first, then taunts, FIFO within a rank.
    for (const entry of this.dialogue) {
      entry.clock = Math.max(0, entry.clock - dt);
      entry.age += dt;
      const queue = this.dialogueQueue[entry.speaker];
      if (queue.length > 0 && (entry.age >= DIALOGUE_MIN_HOLD || entry.clock <= 0)) {
        const next = queue.shift()!;
        entry.text = next.text;
        entry.clock = 4.5;
        entry.age = 0;
        this.emitVoice(entry.speaker, next.text);
      }
    }
    this.dialogue = this.dialogue.filter((entry) => entry.clock > 0);
    // A speaker whose line expired with a queue still waiting
    // speaks again at once — the queue never strands.
    for (const speaker of ['wingman', 'boss', 'xrpman'] as const) {
      const queue = this.dialogueQueue[speaker];
      if (queue.length > 0 && !this.dialogue.some((entry) => entry.speaker === speaker)) {
        const next = queue.shift()!;
        this.dialogue.push({ speaker, text: next.text, clock: 4.5, age: 0 });
        this.emitVoice(speaker, next.text);
      }
    }
    if (this.wingmanHitClock > 0) this.wingmanHitClock = Math.max(0, this.wingmanHitClock - dt);
    // Reinforcement arrival: the clock runs while he is down;
    // when it lands, the spawn below brings the fresh hull in.
    if (this.playerHurtSayClock > 0) this.playerHurtSayClock = Math.max(0, this.playerHurtSayClock - dt);
    if (this.wingmanHurtSayClock > 0) this.wingmanHurtSayClock = Math.max(0, this.wingmanHurtSayClock - dt);
    if (this.wingmanDown && this.wingmanEnabled && this.mode === 'play' && this.wingmanReinforceClock > 0) {
      this.wingmanReinforceClock = Math.max(0, this.wingmanReinforceClock - dt);
      if (this.wingmanReinforceClock <= 0) {
        this.wingmanDown = false;
    this.wingmanReinforceClock = 0;
    this.wingmanReinforceArrived = false;
        this.wingmanReinforceArrived = true;
      }
    }
    if (!this.wingmanEnabled || this.mode !== 'play' || this.wingmanDown) return;
    if (!this.wingman) {
      const ship = this.playerDef();
      this.wingman = createWingman(this.player, ship.hitbox, WINGMAN_HULL, this.lineUse);
      if (this.wingmanReinforceArrived) {
        this.wingmanReinforceArrived = false;
        this.sayWingman(WINGMAN_REINFORCE_ARRIVE_LINE, 1);
      } else {
        this.sayWingman(wingmanLaunchLine(this.wingman), 1);
      }
    }
    const wm = this.wingman;
    const lane = this.playerLane();
    const wasMode = wm.mode;
    const step = stepWingman(wm, {
      player: this.player,
      playerTarget: null,
      boss: this.boss && this.boss.state === 'fight' ? this.boss : null,
      foes: this.drones,
      hostile: this.hostileShots,
      tier: this.wingmanTier(),
      width: this.w,
      laneTop: lane.top,
      laneBottom: lane.bottom,
    }, dt);
    if (step.say) this.sayWingman(step.say, step.sayBeat ? 1 : 0);
    // The break-off burn: the moment he falls back, shots stop
    // tracking him for a breath (round 6: he bailed at 0.3 hp
    // in a boss fight and was shot dead in the doorway).
    if (wasMode !== 'evade' && wm.mode === 'evade') {
      this.wingmanHitClock = Math.max(this.wingmanHitClock, WINGMAN_BREAK_OFF_BURN);
    }
    // A limping ship trails sparks — the player should SEE the
    // fallback, not just hear about it. Round 4: the first cut
    // was too dim to notice (small cyan debris at a 0.12 s
    // cadence) — amber, and half again as much of it.
    if (wm.mode === 'evade') {
      this.wingmanSmokeClock -= dt;
      if (this.wingmanSmokeClock <= 0) {
        this.spawnDebris(wm.body.x, wm.body.y, 32);
        this.spawnDebris(wm.body.x, wm.body.y, 32);
        this.wingmanSmokeClock = 0.16;
      }
    }
    if (step.fire) {
      const weapon = this.currentWeapon();
      const projectile = this.projectileDef(weapon.projectileKey);
      // The comeback burst fires a TWIN SPREAD — two bolts
      // fanned a few degrees apart — so the return reads on
      // screen as a lane being cleared, not just a faster
      // metronome of the same bolt (round 4: the burst fired
      // at 2.2x and nobody could see it).
      const strafing = wm.mode === 'strafe';
      const spread = wm.burst > 0 ? [-0.09, 0.09] : strafing ? [-0.05, 0.05] : [0];
      for (const angle of spread) {
        this.bolts.push({
          x: step.muzzle.x,
          y: step.muzzle.y,
          w: projectile.hitbox.w,
          h: projectile.hitbox.h,
          vx: Math.sin(angle) * projectile.speed,
          vy: -Math.cos(angle) * projectile.speed,
          // The break-away runs hot (round 14): triple damage and
          // piercing, so a decoupled pass kills down the column.
          // Round 15 parity: at tier 2 his standard bolt doubles —
          // when your weapon upgrades, his upgrades too.
          damage: strafing ? STRAFE_BOLT_DAMAGE : this.wingmanTier() >= 2 ? 2 : WINGMAN_BOLT_DAMAGE,
          fromWingman: true,
          fromStrafe: strafing,
          projectileKey: weapon.projectileKey,
          pierce: strafing ? STRAFE_BOLT_PIERCE : 0,
          hitTargets: new Set(),
        });
      }
    }
    // His tier-3 rocket (round 15): on his own clock, off his own
    // hull, chasing the nearest thing in the sky. It rides the
    // player's seeker machinery at his own slower speed.
    if (this.wingmanTier() >= 3 && wm.mode !== 'ejected') {
      this.wingmanRocketClock -= dt;
      if (this.wingmanRocketClock <= 0 && this.seekerTargets().length > 0) {
        this.wingmanRocketClock = WINGMAN_ROCKET_INTERVAL;
        const angle = -Math.PI / 2;
        this.seekers.push({
          x: wm.body.x, y: wm.body.y - 16, w: 8, h: 25,
          vx: Math.cos(angle) * WINGMAN_ROCKET_SPEED, vy: Math.sin(angle) * WINGMAN_ROCKET_SPEED,
          damage: WINGMAN_ROCKET_DAMAGE, angle, age: 0,
          speed: WINGMAN_ROCKET_SPEED, fromWingman: true, fromStrafe: wm.mode === 'strafe',
        });
        sfx.play('shoot');
      }
    }
  }

  /** The equipped max-rapid PULSE LANCE, when it is one: at full
   * rapid the lance stops pulsing and holds one solid beam
   * (round 14, Michael's ask). The beam melts anything small it
   * touches, but against capital targets it runs at half the
   * lance's bolt DPS — the first weapon stays the better gun. */
  private pulseBeamWeapon(): FighterWeapon | null {
    const profile = this.fighterReady ? this.campaignArmory?.weapon : undefined;
    return profile?.laserPulse && profile.family === 'pulse' ? profile : null;
  }

  private updatePulseBeam(dt: number): void {
    const weapon = this.pulseBeamWeapon();
    if (!weapon || this.mode !== 'play') { this.pulseBeam = null; return; }
    const heading = this.playerFacing + Math.PI / 2;
    const dirX = Math.sin(heading), dirY = -Math.cos(heading);
    const x1 = this.player.x + dirX * 24, y1 = this.player.y + dirY * 24;
    const BEAM_HALF = 12, MELT_DPS = 90;
    const bossDps = weapon.damage * weapon.shots.length / weapon.fireRate * 0.5;
    const candidates: Array<{ t: number; hit: () => void }> = [];
    const consider = (cx: number, cy: number, radius: number, hit: () => void): void => {
      const rx = cx - x1, ry = cy - y1;
      const t = rx * dirX + ry * dirY;
      if (t <= 0) return;
      const px = rx - dirX * t, py = ry - dirY * t;
      if (Math.hypot(px, py) > BEAM_HALF + radius) return;
      candidates.push({ t, hit });
    };
    for (const drone of this.drones) {
      if ((drone.hp ?? 0) <= 0) continue;
      consider(drone.x, drone.y, drone.w * 0.34, () => {
        drone.lastHitByWingman = false;
        drone.lastHitByStrafe = false;
        drone.hp = (drone.hp ?? 1) - MELT_DPS * dt;
        if ((drone.hp ?? 0) <= 0) this.registerKill(drone);
      });
    }
    for (const hazard of this.hazards) {
      if ((hazard.hp ?? 0) <= 0 || friendlyGround(hazard)) continue;
      consider(hazard.x, hazard.y, hazard.w * 0.39, () => { this.damageGround(hazard, MELT_DPS * dt); });
    }
    if (this.boss?.state === 'fight') {
      const boss = this.boss;
      consider(boss.x, boss.y, boss.w * 0.42, () => { if (!this.bossShielded()) this.damageBoss(bossDps * dt); });
    }
    if (this.warship?.state === 'fight') {
      for (const system of this.warshipDirector.targetableSystems) {
        const rect = this.warshipSystemBox(system);
        consider(rect.x + rect.w / 2, rect.y + rect.h / 2, Math.hypot(rect.w, rect.h) * 0.35, () => { this.damageWarshipSystem(system, bossDps * dt); });
      }
    }
    candidates.sort((a, b) => a.t - b.t);
    const winner = candidates[0] as { t: number; hit: () => void } | undefined;
    const reach = winner ? winner.t : 1400;
    this.pulseBeam = { x1, y1, x2: x1 + dirX * reach, y2: y1 + dirY * reach, hit: winner !== undefined };
    if (winner) {
      // One target takes the beam — the first thing in the column.
      winner.hit();
      this.beamSparkClock -= dt;
      if (this.beamSparkClock <= 0) { this.ring(this.pulseBeam.x2, this.pulseBeam.y2); this.beamSparkClock = 0.06; }
    }
  }

  private updateBolts(dt: number): void {
    this.updatePulseBeam(dt);
    this.boltClock -= dt;
    if (this.boltClock <= 0 && !this.pulseBeamWeapon()) {
      const weapon = this.currentWeapon();
      const profile=this.fighterReady?this.campaignArmory?.weapon:undefined;
      const projectile = this.projectileDef(weapon.projectileKey);
      const ship = this.playerDef();
      const cadenceRemainder=profile?Math.max(-.05,this.boltClock):0;
      this.boltClock = weapon.fireRate * (ship.fireRate / DEFAULT_SHIP.fireRate);
      this.boltClock+=cadenceRemainder;
      // The volley is authored nose-up. Rotating it by the fighter's heading is
      // what lets you flank a boss and still be shooting AT it: the barrels and
      // their spread swing round together rather than the shots being re-aimed
      // one by one from a fixed muzzle.
      const heading = this.playerFacing + Math.PI / 2;
      const cos = Math.cos(heading);
      const sin = Math.sin(heading);
      for (const shot of this.currentVolley()) {
        const muzzleX = shot.offsetX;
        const muzzleY = -24;
        this.bolts.push({
          x: this.player.x + muzzleX * cos - muzzleY * sin,
          y: this.player.y + muzzleX * sin + muzzleY * cos,
          w: projectile.hitbox.w,
          h: projectile.hitbox.h,
          vx: Math.sin(shot.angle + heading) * (profile?.speed??projectile.speed),
          vy: -Math.cos(shot.angle + heading) * (profile?.speed??projectile.speed),
          damage: weapon.damage,
          projectileKey: weapon.projectileKey,
          pierce: weapon.pierce ?? 0,
          weapon:profile??weapon,hitTargets:new Set(),clearsShots:weapon.clearsShots,
        });
      }
      sfx.play('shoot');
    }
    for (const bolt of this.bolts) {
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
    }
    // Bolts used to be culled only off the top, which is all a nose-up gun could
    // reach. A rotated volley can leave by any edge.
    this.bolts = this.bolts.filter((bolt) => (
      bolt.y > -40 && bolt.y < this.h + 40 && bolt.x > -40 && bolt.x < this.w + 40
    ));
  }

  private updatePickups(dt: number): void {
    for (const pickup of this.pickups) pickup.y += pickup.vy * dt;
    this.pickups = this.pickups.filter((pickup) => pickup.y < this.h + 40);
  }

  /**
   * Spawn one formation of `enemyKey` at a random lane: the pick
   * itself, its swarm count when the director ordered one, and a
   * heavy's wing. Shared by the solo spawn clock and the campaign
   * filler stream so both skies are built the same way; `directed`
   * marks the hulls as the director's (campaign recall reads it).
   */
  private spawnFormation(enemyKey: string, directed: boolean): void {
    const def = this.enemyDef(enemyKey);
    const x = 30 + Math.random() * Math.max(1, this.w - 60);
    const spawnOne = (xPos: number): void => {
      this.drones.push({
        x: xPos,
        y: -35,
        w: def.hitbox.w,
        h: def.hitbox.h,
        vx: 0,
        vy: this.enemySpeed(def),
        hp: this.enemyHp(def),
        maxHp: this.enemyHp(def),
        enemyKey,
        age: 0,
        anchorX: xPos,
        phase: Math.random() * Math.PI * 2,
        direction: Math.random() < 0.5 ? -1 : 1,
        fireClock: 0.25 + Math.random() * 0.35,
        stance: 'entering',
        stationX: xPos,
        stationY: this.pickStationY(),
        stanceClock: 0,
        patience: ENEMY_PATIENCE_MIN + Math.random() * ENEMY_PATIENCE_VARY,
        dodgeCooldown: 0,
        atRest: false,
        escort: false,
        filler: directed,
      });
    };
    spawnOne(x);
    // A director swarm order sends its count on the one clock
    // tick — several hulls shoulder to shoulder, not a queue.
    // The count was already paid for against the room budget
    // inside the decision, so the arena cap still holds.
    const sends = this.wingmanEnabled ? this.directorCount : 1;
    for (let i = 1; i < sends; i += 1) {
      spawnOne(Math.max(30, Math.min(this.w - 30, x + (i % 2 === 0 ? 1 : -1) * 44 * Math.ceil(i / 2))));
    }
    // A heavy arrives as a formation, not as one big ship on its own. The
    // wing is what makes the size read compositionally: small hulls beside a
    // large one give the eye the comparison, and give the player a reason
    // to choose a target.
    if (def.hull === 'heavy') this.spawnHeavyWing(x, directed);
  }

  private updateDrones(dt: number): void {
    this.droneClock -= dt;
    // The whole formation is budgeted BEFORE anything is spawned.
    //
    // This gate used to ask only whether there was SOME room, then choose the
    // enemy afterwards. A heavy costs four slots and brings two more in its
    // wing, so a field with one slot free could admit a six-slot formation:
    // measured at wave 3, cap 6, load 5 went straight to load 11, and the
    // worst case ran five slots past the cap. A cap that a single spawn can
    // clear by 5 is not a cap, and the screen becomes the wall the slot
    // system exists to prevent.
    //
    // All of it sits INSIDE the clock gate. The first version of this fix
    // costed the formation before checking the clock, so arenaLoad() reduced
    // over every drone and pickFormation burned a Math.random() on every
    // frame at 60Hz -- wasted work, and it perturbed the global random
    // sequence that spawn placement and enemy phase also draw from.
    if (this.droneClock <= 0) {
      const room = this.arenaEnemyCap() - this.arenaLoad();
      const enemyKey = room > 0 ? (this.wingmanEnabled ? this.directorPick(room) : this.pickFormation(room)) : undefined;
      if (enemyKey !== undefined) {
        const def = this.enemyDef(enemyKey);
        this.droneClock = Math.min(def.spawnRate, spawnInterval(this.wave)) * (this.wingmanEnabled ? this.directorCadence : 1);
        this.spawnFormation(enemyKey, this.wingmanEnabled);
      } else {
        // Nothing that fits. Wait rather than spawn part of a formation -- half
        // a heavy's wing is a worse outcome than a slightly thinner screen.
        this.droneClock = ARENA_FULL_RETRY;
      }
    }
    this.moveDrones(dt);
    // The wave is a PACING clock, not a score readout. It used
    // to be recomputed straight from the score every frame —
    // and score accrues all through a boss fight (the pressure
    // drones alone are worth hundreds), so the moment a boss
    // fell the wave teleported: 5 -> 10, 9 -> 16, whole bands of
    // waves never played, and the next boss arrived 1.5 s later
    // (Grok's playtest, both rounds, worse in round 2). Now the
    // wave climbs ONE step at a time, a few seconds of play
    // apart, until it reaches what the score has earned — and
    // it never runs backward: an escape penalty costs score,
    // not ground already won (the counter used to flip 2->1->2
    // at the 500 line, re-arming the director's per-wave rails
    // each flip).
    // Earned on BASE score (kills at their printed value),
    // never on chain-paid score — the multiplier is the
    // player's reward, not a pacing input (round 4, C2).
    const earnedWave = 1 + Math.floor(this.baseScore / 500);
    if (earnedWave > this.wave) {
      this.waveStepClock -= dt;
      if (this.waveStepClock <= 0) {
        this.wave += 1;
        this.waveStepClock = WAVE_STEP_SECONDS;
      }
    } else {
      this.waveStepClock = 0;
    }
  }

  private moveDrones(dt: number): void {
    for (const drone of this.drones) {
      const def = this.enemyDef(drone.enemyKey);
      drone.age += dt;
      drone.stanceClock -= dt;
      drone.dodgeCooldown = Math.max(0, drone.dodgeCooldown - dt);
      const speed = this.enemySpeed(def);

      if (drone.stance === 'entering') {
        drone.y += speed * dt;
        drone.x += (drone.stationX - drone.x) * Math.min(1, dt * 1.6);
        if (drone.y >= drone.stationY) {
          drone.y = drone.stationY;
          drone.stance = 'holding';
          drone.stanceClock = 0.8 + Math.random() * 1.6;
        }
      } else if (drone.stance === 'holding') {
        this.holdStation(drone, def, speed, dt);
        if (drone.stanceClock <= 0) {
          drone.stanceClock = 1.2 + Math.random() * 2.2;
          // A dive is a committed attack run that returns to station, not a
          // one-way trip through the play area.
          if (Math.random() < ENEMY_TACTICS[def.behavior].dive) {
            drone.stance = 'diving';
            drone.stanceClock = 1.5 + Math.random() * 0.9;
          }
        }
      } else if (drone.stance === 'diving') {
        const toPlayer = clamp(this.player.x - drone.x, -1, 1);
        drone.x += toPlayer * speed * 1.15 * dt;
        drone.y += speed * 0.95 * dt;
        const lane = this.playerLane();
        if (drone.stanceClock <= 0 || drone.y > lane.bottom - 12) {
          drone.stance = 'holding';
          drone.stanceClock = 1.4 + Math.random() * 1.8;
          drone.stationX = this.pickStationX();
        }
      } else {
        // Fleeing: break for the nearest horizontal edge and climb out.
        drone.x += drone.direction * speed * 1.5 * dt;
        drone.y -= speed * 0.65 * dt;
      }

      if (drone.stance === 'holding' || drone.stance === 'diving'
        || (drone.stance === 'entering' && drone.y >= def.draw.h / 2)) {
        this.enemyFire(drone, def, dt);
      }

      if (drone.stance !== 'fleeing') {
        this.dodgeIncomingFire(drone, speed, dt);
        // Patience runs down only while actually fighting.
        drone.patience -= dt;
        if (drone.patience <= 0) {
          drone.stance = 'fleeing';
          drone.direction = drone.x < this.w / 2 ? -1 : 1;
        }
        drone.x = clamp(drone.x, 24, this.w - 24);
        drone.y = clamp(drone.y, 18, this.playerLane().bottom - 8);
      }
    }

    const before = this.drones.length;
    this.drones = this.drones.filter((drone) => {
      const gone = drone.y < -70 || drone.x < -70 || drone.x > this.w + 70;
      if (!gone) return true;
      // An enemy that gets away costs points, never health. Letting one slip
      // past should sting, not end the run.
      this.score = Math.max(0, this.score - ENEMY_ESCAPE_PENALTY);
      this.escapedThisWave += 1;
      debugLog.log('combat', 'enemy escaped', {
        enemy: drone.enemyKey, penalty: ENEMY_ESCAPE_PENALTY, score: this.score,
      });
      return false;
    });

    // Clearing a group by force is worth more than outlasting it.
    if (before > 0 && this.drones.length === 0 && this.killedThisWave > 0 && this.escapedThisWave === 0) {
      this.score += WAVE_CLEAR_BONUS;
      this.awardXp(XP_WAVE_CLEAR);
      this.missionBannerText = `FORMATION CLEARED  +${WAVE_CLEAR_BONUS}`;
      this.missionBannerClock = 1.8;
      debugLog.log('combat', 'formation cleared', { kills: this.killedThisWave, bonus: WAVE_CLEAR_BONUS });
    }
    if (this.drones.length === 0) {
      this.killedThisWave = 0;
      this.escapedThisWave = 0;
    }
  }

  /** How live the enemy guns are, as a rate multiplier: 0
   *  during the opening grace, GRACE_RAMP_FLOOR the moment it
   *  ends, 1 once the ramp completes. Fire intervals divide by
   *  this, so the opening volleys are sparse and readable and
   *  the pressure spools up instead of switching on (round 4,
   *  G2). Keyed to the run clock only (G1). */
  private openingRamp(): number {
    if (this.runClock < OPENING_GRACE_SECONDS) return 0;
    const t = (this.runClock - OPENING_GRACE_SECONDS) / GRACE_RAMP_SECONDS;
    if (t >= 1) return 1;
    return GRACE_RAMP_FLOOR + (1 - GRACE_RAMP_FLOOR) * t;
  }

  /** An armed enemy shoots at the player while it is holding or diving. */
  private enemyFire(drone: EnemyActor, def: EnemyDef, dt: number): void {
    if (!def.fireRate || !def.projectileSpeed) return;
    // The opening grace (Grok's game-feel verdict): the great
    // shooters are generous early — their first seconds teach
    // power and movement, and the first death should feel like
    // the player's fault. Wave 1 used to kill a player who
    // hadn't learned to move in 6-8 seconds. So for the first
    // seconds of a RUN the fleet flies and menaces but holds
    // fire entirely — keyed to the clock alone since round 4,
    // because keying it to wave 1 let an early wave step cancel
    // it silently (G1) — then the guns spool up over the ramp,
    // announced two seconds ahead (G2).
    if (this.runClock < OPENING_GRACE_SECONDS) return;
    drone.fireClock -= dt;
    if (drone.fireClock > 0) return;
    const tactics = ENEMY_TACTICS[def.behavior];
    // A rhythm shooter holds fire until it stops moving. Missing that beat
    // costs it the shot rather than delaying it, so the tempo stays readable.
    if (tactics.firesAtRest && drone.stance === 'holding' && !drone.atRest) {
      drone.fireClock = 0.12;
      return;
    }
    const doctrine = ENEMY_DOCTRINES[def.doctrine ?? 'pressure'];

    const dx = this.player.x - drone.x;
    const dy = this.player.y - drone.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    // Only shoot when the player is roughly below: no blind shots upward.
    if (dy / length < ENEMY_FIRE_ARC) return;
    // A failed aiming check must leave the gun ready for the next valid aim.
    // The opening ramp stretches the interval: at the floor the
    // fleet fires at about a third of its full tempo.
    drone.fireClock = (def.fireRate * doctrine.interval + Math.random() * ENEMY_FIRE_JITTER) / this.openingRamp();

    const aim = Math.atan2(dy, dx);
    const speed = def.projectileSpeed * doctrine.speed;
    // The doctrine's own fan, widened by the movement tactic's spread only
    // where the tactic already had one. A dive-bomber's shots stay looser than
    // a station-keeper's, which is the read the movement was already teaching.
    const spread = doctrine.spread + tactics.spread * 0.5;
    const middle = (doctrine.shots - 1) / 2;
    for (let i = 0; i < doctrine.shots; i += 1) {
      const angle = aim + (i - middle) * spread;
      this.hostileShots.push({
        x: drone.x,
        y: drone.y + drone.h * 0.4,
        w: doctrine.size,
        h: doctrine.size,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        damage: 1,
        color: def.accent,
        projectileKey: doctrine.projectileKey,
        weaponVisual: def.key === 'fast_scout' ? 'laser'
          : def.doctrine === 'burst' ? 'plasma'
          : def.doctrine === 'salvo' ? 'missile'
          : def.doctrine === 'broadside' ? 'shrapnel' : 'pulse',
        size: doctrine.size,
        homing: doctrine.homing,
        track: doctrine.homing ? SALVO_TRACK_SECONDS : undefined,
      });
    }
    sfx.play('enemyShoot');
    debugLog.sample('efire', 3000, 'combat', 'enemy fired', { enemy: drone.enemyKey });
  }

  /** How many enemies may share the arena at once, by wave. */
  private arenaEnemyCap(): number {
    // Numbers are the other half of the pressure curve: a run that has been
    // going a while should have more screen to clear, whatever gun turned up.
    const forPressure = Math.floor(this.pressureScale() / 2);
    return Math.min(ARENA_MAX_ENEMIES_CAP + 3, ARENA_MAX_ENEMIES_BASE + Math.floor(this.wave / 2) + forPressure);
  }

  /**
   * What the field currently costs, counting size rather than heads.
   *
   * One heavy occupies four lights' worth of room. Without this the cap counts
   * ships, so a run that starts rolling heavies fills the screen with them and
   * the hierarchy stops meaning anything -- everything is big, so nothing is.
   */
  /**
   * The lights that come up beside a heavy.
   *
   * Deliberately the lightest hull available rather than a random pick: the
   * point is the size contrast, and a wing of mediums would blur it.
   */
  /**
   * The light hull that flies alongside a heavy.
   *
   * One function so the COST and the SPAWN cannot disagree: budgeting the
   * wing off one key while spawning another is how a formation ends up
   * costing more than it was charged for.
   */
  private wingKey(): string | undefined {
    return availableEnemyKeys(ENEMIES, this.wave).find((key) => ENEMIES[key].hull === 'light');
  }

  /** Every slot the formation will occupy, wing included. */
  private formationCost(enemyKey: string): number {
    const hull = this.enemyDef(enemyKey).hull;
    let cost = HULL_COMBAT[hull].slots;
    if (hull !== 'heavy') return cost;
    const wing = this.wingKey();
    if (wing) cost += HEAVY_WING * HULL_COMBAT[this.enemyDef(wing).hull].slots;
    return cost;
  }

  /**
   * What to spawn next, or nothing if no formation fits in `room`.
   *
   * The roll is taken first and kept whenever it fits, so a field with space
   * behaves exactly as before. Only when the roll wants something too big
   * does this substitute -- the largest formation that DOES fit, so a nearly
   * full arena still takes a light rather than going quiet.
   */
  private pickFormation(room: number): string | undefined {
    const rolled = selectEnemyKey(ENEMIES, this.wave, Math.random());
    if (this.formationCost(rolled) <= room) return rolled;
    return availableEnemyKeys(ENEMIES, this.wave)
      .filter((key) => this.formationCost(key) <= room)
      .sort((a, b) => this.formationCost(b) - this.formationCost(a))[0];
  }

  private spawnHeavyWing(centreX: number, filler = false): void {
    const key = this.wingKey();
    if (!key) return;
    const def = this.enemyDef(key);
    for (let i = 0; i < HEAVY_WING; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = clamp(centreX + side * (46 + Math.random() * 22), 26, this.w - 26);
      this.drones.push({
        x,
        y: -35 - (i + 1) * 18,
        w: def.hitbox.w,
        h: def.hitbox.h,
        vx: 0,
        vy: this.enemySpeed(def),
        hp: this.enemyHp(def),
        maxHp: this.enemyHp(def),
        enemyKey: key,
        age: 0,
        anchorX: x,
        phase: Math.random() * Math.PI * 2,
        direction: side as -1 | 1,
        fireClock: 0.25 + Math.random() * 0.35,
        stance: 'entering',
        stationX: x,
        stationY: this.pickStationY(),
        stanceClock: 0,
        patience: ENEMY_PATIENCE_MIN + Math.random() * ENEMY_PATIENCE_VARY,
        dodgeCooldown: 0,
        atRest: false,
        escort: false,
        filler,
      });
    }
  }

  private arenaLoad(): number {
    return this.drones.reduce((load, drone) => load + HULL_COMBAT[this.enemyDef(drone.enemyKey).hull].slots, 0);
  }

  /** Station-keeping drift so a held position still reads as flying, not parking. */
  private holdStation(drone: EnemyActor, def: EnemyDef, speed: number, dt: number): void {
    const tactics = ENEMY_TACTICS[def.behavior];
    const beat = drone.age * tactics.swaySpeed + drone.phase;

    let targetX: number;
    if (def.behavior === 'zigzag') {
      // Dash, stop, dash. A triangle wave sharpened toward its ends, so the
      // ship snaps across and then sits still for the moment you can hit it.
      const wave = Math.asin(Math.sin(beat)) / (Math.PI / 2);
      targetX = drone.stationX + Math.sign(wave) * Math.pow(Math.abs(wave), 0.42) * tactics.sway;
    } else if (def.behavior === 'dive') {
      // A hunter lines up over the player instead of over its own station.
      targetX = clamp(this.player.x, 30, this.w - 30);
    } else {
      targetX = drone.stationX + Math.sin(beat) * tactics.sway;
    }

    const targetY = drone.stationY + Math.cos(drone.age * 1.1 + drone.phase) * 16;
    // The weaver needs to actually cross ground, so it is not speed-capped as
    // hard as the others.
    const lateral = def.behavior === 'sine' ? Math.min(speed * 1.35, 210) : Math.min(speed, 150);
    drone.x += clamp(targetX - drone.x, -1, 1) * lateral * dt;
    drone.y += clamp(targetY - drone.y, -1, 1) * 60 * dt;

    // Rhythm shooters fire at the ends of their travel, where they pause. That
    // pause is both the tell and the window.
    drone.atRest = Math.abs(targetX - drone.x) < 14;
  }

  /** Sidestep a bolt that is about to arrive. This is what reads as "smart". */
  private dodgeIncomingFire(drone: EnemyActor, speed: number, dt: number): void {
    if (drone.dodgeCooldown > 0) return;
    for (const bolt of this.bolts) {
      const closing = bolt.y - drone.y;
      if (closing < 0 || closing > ENEMY_DODGE_RANGE) continue;
      const offset = bolt.x - drone.x;
      if (Math.abs(offset) > drone.w * 0.9) continue;
      const away = offset >= 0 ? -1 : 1;
      drone.x += away * speed * 1.35 * dt;
      drone.stationX = clamp(drone.x + away * 40, 30, this.w - 30);
      drone.dodgeCooldown = ENEMY_DODGE_COOLDOWN;
      return;
    }
  }

  private pickStationX(): number {
    return 34 + Math.random() * Math.max(1, this.w - 68);
  }

  private pickStationY(): number {
    const top = this.h * ENEMY_STATION_TOP;
    return top + Math.random() * Math.max(1, this.h * ENEMY_STATION_BOTTOM - top);
  }

  /** The repair-beacon ration clock (round 19): ticked from
   *  frame() on every combat path — the main update and the
   *  cloud descent — so the 90s ration actually runs down in
   *  the campaign, where updateHazards is not always reached. */
  private tickBeaconCooldown(dt: number): void {
    if (this.beaconCooldown > 0) this.beaconCooldown = Math.max(0, this.beaconCooldown - dt);
  }

  private updateHazards(dt: number): void {
    // The beacon cooldown used to tick here (round 12), but
    // updateHazards only runs on one branch of update() — the
    // campaign's descent branch never calls it at all, so a
    // beacon raised in the descent froze the ration for the
    // rest of the run (Grok's re-play, carried over twice).
    // The tick lives in frame() now, once per play frame on
    // every combat path. See tickBeaconCooldown.
    if (this.wave < DEFAULT_HAZARD.minWave) return;

    this.hazardClock -= dt;
    if (this.hazardClock <= 0) {
      // Emplacements used to arrive one at a time and always pinned to x=54 or
      // x=w-54, so the ground threat was a thin line down each edge. They come
      // in batteries now, scattered across a band, and the batteries grow with
      // the wave.
      const battery = 1 + Math.min(2, Math.floor((this.wave - 1) / 4));
      for (let i = 0; i < battery; i++) {
        const def = HAZARDS[selectHazardKey(this.wave)] ?? DEFAULT_HAZARD;
        const side: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
        const edgeBand = Math.min(this.w * 0.3, 150);
        const x = def.placement === 'lane'
          ? 70 + Math.random() * Math.max(1, this.w - 140)
          : side < 0
            ? 40 + Math.random() * edgeBand
            : this.w - 40 - Math.random() * edgeBand;
        this.hazards.push({
          x,
          y: -def.draw.h - i * 46,
          w: def.hitbox.w,
          h: def.hitbox.h,
          vx: 0,
          vy: this.currentStage().scrollSpeed,
          hp: this.hazardHp(def),
          hazardKey: def.key,
          fireClock: 0.5 + Math.random() * 0.7,
          side,
        });
      }
      const def = HAZARDS[selectHazardKey(this.wave)] ?? DEFAULT_HAZARD;
      this.hazardClock = Math.max(2.4, def.spawnRate - (this.wave - def.minWave) * 0.22);
    }

    this.moveHazards(dt);
  }

  private moveHazards(dt: number): void {
    // The opening grace covers ground fire too: a turret does
    // not get to teach a different lesson than the fleet does.
    // Its state machine simply holds at idle until the grace
    // ends — no tells, no beams, no rounds. Clock-keyed like
    // the fleet's grace since round 4 (G1); past the grace the
    // ground attack spools up on the same ramp — its state
    // machine simply runs slow while the ramp climbs.
    const openingGrace = this.runClock < OPENING_GRACE_SECONDS;
    const ramp = this.openingRamp();
    let activeGround=this.hazards.filter(groundAttacking).length;
    for (const hazard of this.hazards) {
      const hazardDef = this.hazardDef(hazard.hazardKey);
      hazard.y += hazard.vy * dt;
      if(hazard.ground){
        const wasActive=groundAttacking(hazard);
        for(const shot of openingGrace ? [] : tickGround(hazard,dt*ramp,this.player,this.h,activeGround<2)){
          this.hostileShots.push({...groundMuzzle(hazard),w:shot.size,h:shot.size,vx:Math.cos(shot.angle)*shot.speed,vy:Math.sin(shot.angle)*shot.speed,
            damage:shot.damage,color:'#ff3030',projectileKey:shot.key,size:shot.size,homing:shot.homing,track:shot.track,interceptible:shot.interceptible,groundGroup:hazard.ground.group});
        }
        activeGround+=Number(groundAttacking(hazard))-Number(wasActive);continue;
      }
      if (!hazardDef.fires) continue;
      if (openingGrace) continue;
      hazard.fireClock -= dt;
      // The firing window used a fixed 96px bottom margin, which on a short
      // landscape screen left almost no band in which a turret could shoot.
      if (hazard.y < 20 || hazard.y > this.h - 28 || hazard.fireClock > 0) continue;

      const dx = this.player.x - hazard.x;
      const dy = this.player.y - hazard.y;
      const length = Math.max(1, Math.hypot(dx, dy));
      this.hostileShots.push({
        x: hazard.x,
        y: hazard.y,
        w: 9,
        h: 9,
        vx: (dx / length) * hazardDef.projectileSpeed,
        vy: (dy / length) * hazardDef.projectileSpeed,
        damage: 1,
        color: hazardDef.accent,
        projectileKey: 'enemy_missile',
      });
      hazard.fireClock = hazardDef.fireRate / ramp;
    }
    this.hazards = this.hazards.filter((hazard) => hazard.y < this.h + 60);
  }

  /** Every actual damage path observes linked shields and friendly beacons. */
  private damageGround(hazard:HazardActor,damage:number):void {
    if((hazard.hp??0)<=0||friendlyGround(hazard)||linkedRelay(hazard,this.hazards))return;
    const linked=hazard.ground?.role==='relay'&&this.hazards.some(other=>linkedRelay(other,this.hazards)===hazard);
    hazard.hp=(hazard.hp??1)-damage;if(hazard.hp>0)return;
    const def=this.hazardDef(hazard.hazardKey);this.score+=def.score;this.special=Math.min(100,this.special+12);this.awardXp(def.score*XP_PER_SCORE);this.campaignArmory?.awardWeaponPoints(1);
    this.ring(hazard.x,hazard.y);sfx.play('explode',1.2);
    if(hazard.ground?.role==='relay'){
      const group=hazard.ground.group;
      for(const other of this.hazards)if(other.ground?.group===group){other.ground.phase='recover';other.ground.remaining=2.5;}
      this.hostileShots=this.hostileShots.filter(shot=>shot.groundGroup!==group);
      this.restoredGround.push({x:hazard.x,y:hazard.y,life:9});
      if(linked)this.groundRestorationPending=true;
      this.missionBannerText='RELAY DOWN // LINKED GUNS EXPOSED';this.missionBannerClock=2.8;
      // A repair beacon used to rise from EVERY dead relay — in
      // the city acts that was a free heal every few seconds and
      // the player's hull stopped meaning anything (Michael's
      // playtest, 2026-11-29). Now: at most one per 90 seconds,
      // and only when the hull is actually hurting.
      if (this.beaconCooldown <= 0 && (this.player.hp ?? 0) < this.playerDef().hp * 0.85) {
        this.beaconCooldown = 90;
        const beacon=this.hazardDef('clarity_beacon');
        this.hazards.push({x:hazard.x,y:hazard.y,w:beacon.hitbox.w,h:beacon.hitbox.h,hp:1,vx:0,vy:hazard.vy,hazardKey:beacon.key,side:1,fireClock:0,ground:groundDefense(beacon.key,group)});
      }
    }
  }

  private updateHostileShots(dt: number): void {
    for (const shot of this.hostileShots) {
      // A salvo round steers for a couple of seconds, then commits. The timer
      // is what makes it dodgeable: a missile that tracked forever would be an
      // unavoidable hit rather than a threat you have to break away from, and
      // the whole point of the Whale Scout is that it is worth killing first.
      if (shot.homing && (shot.track ?? 0) > 0) {
        shot.track = (shot.track ?? 0) - dt;
        const speed = Math.hypot(shot.vx, shot.vy);
        const want = Math.atan2(this.player.y - shot.y, this.player.x - shot.x);
        // turnToward already crosses the -PI/+PI seam correctly; the boss duel
        // leans on it for the same reason.
        const angle = turnToward(Math.atan2(shot.vy, shot.vx), want, shot.homing * dt);
        shot.vx = Math.cos(angle) * speed;
        shot.vy = Math.sin(angle) * speed;
      }
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
    }
    this.hostileShots = this.hostileShots.filter((shot) => (
      shot.x > -30 && shot.x < this.w + 30 && shot.y > -30 && shot.y < this.h + 30
    ));
  }

  private startBossIfReady(): void {
    if (this.boss || this.missionDirector.activeMission) return;
    const bossKey = nextBossKey(BOSSES, this.wave, this.completedBosses);
    if (!bossKey) return;
    this.screenClock = 0;
    this.screenCooldown = 0;
    const def = this.bossDef(bossKey);
    this.drones = [];
    this.hazards = [];
    this.hostileShots = [];
    this.dropBossResupply();
    // These used to arrive in silence. The boss track leads the entrance here
    // the same way it does for Gary Fog.
    this.cueMusic('boss_fight');
    this.boss = {
      x: this.w / 2,
      y: -def.draw.h,
      w: def.hitbox.w,
      h: def.hitbox.h,
      vx: 0,
      vy: 0,
      hp: Math.round(def.hp * this.loadoutScale(def)),
      maxHp: Math.round(def.hp * this.loadoutScale(def)),
      bossKey,
      state: 'intro',
      age: 0,
      fireClock: def.phases[0].fireRate,
      contactClock: 0,
      phaseIndex: 0,
      targetX: this.w / 2,
      attackIndex: 0,
      attackState: 'telegraph',
      attackClock: BOSS_ATTACKS.aimed_volley.telegraph,
      attackAim: this.w / 2,
    };
    // The director speaks for his flagship (Grok's playtest: his
    // boss voice stayed silent through whole boss fights). An
    // entrance line now, a halfway line when the fight turns.
    this.bossHalfTaunted = false;
    this.bossSayGap = 0;
    this.stageBossEntrance(bossKey);
  }

  /**
   * Where a boss settles, and how far it may drift.
   *
   * These were fixed pixel values (rest at y=118, +/-20 of sine) tuned for a
   * tall screen. On a 274px landscape phone that parks the boss halfway down,
   * crowding the fighter against the bottom and leaving the boss almost no
   * room to move. Proportional now: high in the frame, with a drift band that
   * scales with the screen.
   */
  private bossRestY(): number {
    return clamp(this.h * 0.24, 58, 132);
  }

  private bossDriftY(): number {
    return clamp(this.h * 0.075, 12, 30);
  }

  private updateBoss(dt: number): void {
    const boss = this.boss;
    if (!boss) return;
    this.updateScreen(boss, dt);
    const def = this.bossDef(boss.bossKey);
    boss.age += dt;
    boss.contactClock = Math.max(0, boss.contactClock - dt);

    if (boss.state === 'intro') {
      // The creeping entrance belongs to every guardian, not only to Gary.
      //
      // This was the third place keyed to 'gary_fog' by hand. Leaving it would
      // have been the subtlest of the three failures: the new bosses would
      // still spawn and still fight, but they would snap into frame on the
      // 1.45s wave-boss path below instead of creeping in under their own
      // music -- landing as ordinary spawns, which is precisely the thing the
      // placement exists to avoid.
      const guardian = guardianPlanFor(this.missionDirector.currentAct?.key);
      if (guardian && guardian.bossKey === boss.bossKey) {
        if (boss.age < 0) return;
        const t = clamp(boss.age / guardian.creepSeconds, 0, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        boss.y = -def.draw.h + (this.bossRestY() + def.draw.h) * eased;
        if (boss.age >= guardian.creepSeconds + guardian.postEntranceHoldSeconds) {
          boss.state = 'fight';
          boss.y = this.bossRestY();
          boss.age = 0;
          this.missionBannerText = `${def.label} // ENGAGE`;
          this.missionBannerClock = 2.2;
        }
        return;
      }

      boss.y += (this.bossRestY() - boss.y) * Math.min(1, dt * 3.4);
      if (boss.age >= 1.45) {
        boss.state = 'fight';
        boss.y = this.bossRestY();
        boss.age = 0;
      }
      return;
    }

    const nextPhaseIndex = bossPhaseIndex(def, boss.hp ?? boss.maxHp, boss.maxHp);
    if (nextPhaseIndex !== boss.phaseIndex) {
      // A new phase opens with its AUTHORED first attack (round 15).
      // The script is a fixed rotation and the index used to carry
      // across phases, so a phase's opener fired only if the carry
      // happened to land on it — Gary's escort screen "opens the
      // last phase" by design, yet a fast kill (a stronger wingman
      // after the round-15 parity pass) burned the phase before the
      // rotation ever reached index 0, and the screen never
      // launched at all. Resetting on the phase boundary makes the
      // authored opener a promise, not a coincidence.
      boss.phaseIndex = nextPhaseIndex;
      boss.attackIndex = 0;
      const opener = (def.phases[nextPhaseIndex].attacks ?? [])[0];
      if (opener) {
        boss.attackState = 'telegraph';
        boss.attackClock = BOSS_ATTACKS[opener].telegraph;
        this.aimBossAttack(boss, opener);
      }
    }
    const phase = def.phases[boss.phaseIndex];
    if (Math.abs(boss.targetX - boss.x) < 12) boss.targetX = 52 + Math.random() * Math.max(1, this.w - 104);
    // A duel needs the boss to be somewhere other than a fixed altitude --
    // "make it to where the balls can move around the screen". It drifts across
    // a wide band on a slow second wave, so it comes down to meet you and then
    // pulls back up, and the fighter has to keep repositioning.
    const roam = clamp(this.h * 0.2, 30, 120);
    const centre = this.bossRestY() + roam;
    const script = phase.attacks ?? [];
    // A charge drives the boss itself. Letting the idle drift keep writing y
    // would cancel the dive, so during one the boss only steers itself, and
    // afterwards it eases back to the drift instead of snapping.
    const charging = script.length > 0
      && boss.attackState === 'active'
      && this.bossAttack(boss, script) === 'charge';
    if (!charging) {
      const drift = centre + Math.sin(boss.age * 1.7) * this.bossDriftY() + Math.sin(boss.age * 0.43) * roam;
      boss.y += (drift - boss.y) * Math.min(1, dt * 3.2);
      boss.x += Math.sign(boss.targetX - boss.x) * phase.moveSpeed * dt;
    }

    this.bossPressure(dt);

    if (script.length > 0) {
      this.runBossScript(boss, phase, script, dt);
      return;
    }

    boss.fireClock -= dt;
    if (boss.fireClock <= 0) {
      this.fireBossVolley(boss, phase);
      boss.fireClock = phase.fireRate;
    }
  }

  /**
   * Keeps drones arriving while a boss is up.
   *
   * The arena emptied completely the moment a boss spawned, which turned every
   * boss into a one-on-one where holding position and firing was the whole
   * plan. A trickle -- capped, so it stays a fight and not a wall -- means the
   * screen has to be managed while the boss is read. Escorts count toward the
   * cap, so a screened boss does not also bury the player.
   */
  private bossPressure(dt: number): void {
    this.bossSpawnClock -= dt;
    if (this.bossSpawnClock > 0) return;
    this.bossSpawnClock = BOSS_PRESSURE_INTERVAL;
    if (this.drones.length >= BOSS_PRESSURE_CAP) return;

    // Directed, not rolled. This trickle used to pick by dice —
    // which meant the boss voice's owner commanded nothing in
    // his own fights, and "mercy" never reached here: pressure
    // sent Whale Scouts at a player on one hit point (Grok's
    // playtest: 7 of 7 hurt-run whales were boss pressure). With
    // the mode on, the director chooses — room 6, any single
    // hull in his book — and his rails ride along: under mercy
    // the heavies leave this table too, and when he says send
    // nothing, nothing comes. With the mode off, the old dice
    // pick stands untouched. The pressure ship flies alone, as
    // it always has here; the wing is an open-sky formation.
    let enemyKey: string;
    if (this.wingmanEnabled) {
      const decision = this.askDirector(6);
      if (!decision.key) return;
      enemyKey = decision.key;
    } else {
      enemyKey = selectEnemyKey(ENEMIES, this.wave, Math.random());
    }
    const def = this.enemyDef(enemyKey);
    const x = 30 + Math.random() * Math.max(1, this.w - 60);
    this.drones.push({
      x,
      y: -35,
      w: def.hitbox.w,
      h: def.hitbox.h,
      vx: 0,
      vy: this.enemySpeed(def),
      hp: this.enemyHp(def),
      maxHp: this.enemyHp(def),
      enemyKey,
      age: 0,
      anchorX: x,
      phase: Math.random() * Math.PI * 2,
      direction: Math.random() < 0.5 ? -1 : 1,
      fireClock: 0.25 + Math.random() * 0.35,
      stance: 'entering',
      stationX: x,
      stationY: this.pickStationY(),
      stanceClock: 0,
      patience: ENEMY_PATIENCE_MIN + Math.random() * ENEMY_PATIENCE_VARY,
      dodgeCooldown: 0,
      atRest: false,
      escort: false,
    });
  }

  /** The attack this boss is winding up, running, or recovering from. */
  private bossAttack(boss: BossActor, script: readonly BossAttackKey[]): BossAttackKey {
    return script[boss.attackIndex % script.length];
  }

  /**
   * Runs one phase's attack script.
   *
   * Fixed order, never shuffled: the point is that the sequence can be
   * learned. A move telegraphs, fires, then leaves the boss open, and the
   * script advances only after the recovery -- so a player who reads the tell
   * gets a guaranteed punish window every single cycle.
   */
  private runBossScript(boss: BossActor, phase: BossPhaseDef, script: readonly BossAttackKey[], dt: number): void {
    const key = this.bossAttack(boss, script);
    const timing = BOSS_ATTACKS[key];
    boss.attackClock -= dt;

    if (boss.attackState === 'telegraph') {
      // The aim is locked at the START of the tell, not when the shot goes
      // out. Otherwise the warning marker chases the player and there is
      // nothing to dodge -- the tell has to become a promise.
      if (boss.attackClock <= 0) {
        this.fireBossAttack(boss, phase, key);
        boss.attackState = timing.active > 0 ? 'active' : 'recover';
        boss.attackClock = timing.active > 0 ? timing.active : timing.recover;
      }
      return;
    }

    if (boss.attackState === 'active') {
      this.sustainBossAttack(boss, phase, key, dt);
      if (boss.attackClock <= 0) {
        boss.attackState = 'recover';
        boss.attackClock = timing.recover;
      }
      return;
    }

    if (boss.attackClock <= 0) {
      boss.attackIndex += 1;
      const next = BOSS_ATTACKS[this.bossAttack(boss, script)];
      boss.attackState = 'telegraph';
      boss.attackClock = next.telegraph;
      this.aimBossAttack(boss, this.bossAttack(boss, script));
    }
  }

  /** Locks in where the next attack will land, at the moment the tell starts. */
  private aimBossAttack(boss: BossActor, key: BossAttackKey): void {
    boss.attackAim = key === 'fog_wall'
      // The gap opens where the player is standing when the wall is called.
      // Staying put is safe; the punish is for panicking mid-tell.
      ? clamp(this.player.x, 40, this.w - 40)
      : this.player.x;
  }

  private fireBossAttack(boss: BossActor, phase: BossPhaseDef, key: BossAttackKey): void {
    const originY = boss.y + boss.h * 0.35;
    if (key === 'aimed_volley') {
      this.fireBossVolley(boss, phase);
      return;
    }

    if (key === 'fog_wall') {
      // A curtain across the whole width with one hole in it. Read the tell,
      // stand in the hole.
      const gapIndex = Math.round(((boss.attackAim - 40) / Math.max(1, this.w - 80)) * (FOG_WALL_SHOTS - 1));
      for (let i = 0; i < FOG_WALL_SHOTS; i += 1) {
        if (Math.abs(i - gapIndex) < FOG_WALL_GAP / 2 + 0.5) continue;
        const x = 40 + (i / (FOG_WALL_SHOTS - 1)) * (this.w - 80);
        this.pushBossShot(x, originY, Math.PI / 2, phase.projectileSpeed * 0.82, phase.accent);
      }
      sfx.play('enemyShoot');
      return;
    }

    if (key === 'radial') {
      const skip = Math.floor(Math.random() * RADIAL_SHOTS);
      for (let i = 0; i < RADIAL_SHOTS; i += 1) {
        if (Math.abs(i - skip) < RADIAL_GAP / 2 + 0.5) continue;
        const angle = (i / RADIAL_SHOTS) * Math.PI * 2;
        this.pushBossShot(boss.x, boss.y, angle, phase.projectileSpeed * 0.9, phase.accent);
      }
      sfx.play('enemyShoot');
      return;
    }

    if (key === 'escort_screen') {
      this.launchEscorts(boss);
      return;
    }

    if (key === 'charge') {
      sfx.play('enemyShoot');
      return;
    }

    // sweep_beam fires continuously in sustainBossAttack.
  }

  private sustainBossAttack(boss: BossActor, phase: BossPhaseDef, key: BossAttackKey, dt: number): void {
    if (key === 'charge') {
      // Dives at the column it marked, then the recovery pulls it back up.
      boss.x += clamp(boss.attackAim - boss.x, -1, 1) * BOSS_CHARGE_SPEED * dt;
      boss.y += BOSS_CHARGE_SPEED * 0.62 * dt;
      boss.y = Math.min(boss.y, this.playerLane().bottom - 46);
      return;
    }

    if (key === 'sweep_beam') {
      boss.fireClock -= dt;
      if (boss.fireClock > 0) return;
      boss.fireClock = 0.075;
      const swing = Math.sin(boss.age * 3.1) * 0.7;
      this.pushBossShot(boss.x, boss.y + boss.h * 0.35, Math.PI / 2 + swing, phase.projectileSpeed, phase.accent);
    }
  }

  /**
   * Launches the escort screen.
   *
   * They come out of the boss and fan down, so they are on screen and
   * shootable rather than dropping in from off the top. Their patience is
   * capped: if the player cannot clear them the escorts break off on their own
   * and the shield falls, so the fight can never deadlock behind an escort
   * that drifted somewhere awkward.
   */
  private launchEscorts(boss: BossActor): void {
    // A spent screen has to cool down first, so the beat cannot outrun the
    // player's ability to clear it.
    if (this.screenCooldown > 0 || this.screenClock > 0) return;
    // REFILL to the cap, never add to it. The old loop pushed a full set every
    // time the script came round, which is how four launches became twenty
    // live escorts.
    const alive = this.drones.filter((drone) => drone.escort && drone.stance !== 'fleeing').length;
    const wanted = Math.max(0, ESCORT_COUNT - alive);
    if (wanted === 0) return;
    this.screenClock = SCREEN_SECONDS;
    const key = this.escortKeyFor(boss);
    const def = this.enemyDef(key);
    for (let i = 0; i < wanted; i += 1) {
      const spread = (i - (wanted - 1) / 2) * 46;
      const x = clamp(boss.x + spread, 26, this.w - 26);
      this.drones.push({
        x,
        y: boss.y + boss.h * 0.3,
        w: def.hitbox.w,
        h: def.hitbox.h,
        vx: 0,
        vy: def.baseSpeed,
        hp: this.enemyHp(def),
        maxHp: this.enemyHp(def),
        enemyKey: key,
        age: 0,
        anchorX: x,
        phase: Math.random() * Math.PI * 2,
        direction: i < wanted / 2 ? -1 : 1,
        fireClock: 0.25 + Math.random() * 0.35,
        stance: 'entering',
        stationX: x,
        stationY: this.pickStationY(),
        stanceClock: 0,
        patience: ESCORT_PATIENCE,
        dodgeCooldown: 0,
        atRest: false,
        escort: true,
      });
    }
    this.missionBannerText = 'ESCORTS LAUNCHED // SHIELD UP';
    this.missionBannerClock = 2.2;
    sfx.play('enemyShoot');
  }

  /** True while any launched escort is still fighting. */
  private bossShielded(): boolean {
    if (this.screenClock <= 0) return false;
    return this.drones.some((drone) => drone.escort && drone.stance !== 'fleeing');
  }

  /**
   * Who a boss sends up.
   *
   * Every screen used to be `availableEnemyKeys(...)[0]`, i.e. regulator
   * drones, whatever the boss and whatever the wave -- so all four bosses
   * screened themselves with the same 1hp weaver.
   */
  private escortKeyFor(boss: BossActor): string {
    const byBoss: Record<string, string> = {
      gary_fog: 'fog_raider',
      regulatory_behemoth: 'regulator_drone',
      clarity_destroyer: 'whale_scout',
      final_clarity: 'rug_fighter',
    };
    const key = byBoss[boss.bossKey];
    if (key && ENEMIES[key]) return key;
    return availableEnemyKeys(ENEMIES, this.wave)[0] ?? 'regulator_drone';
  }

  /**
   * Runs the screen clock, and ends it the way it has to end.
   *
   * Three exits, and all three open the boss. Every escort dead: the screen is
   * cleared early, which is the skilful one. The clock expires with escorts
   * still flying: OVERLOAD -- the survivors stop screening and the boss is
   * forced into a recover window, so the player who could not clear it still
   * gets the punish. Or the boss dies first.
   */
  private updateScreen(boss: BossActor, dt: number): void {
    if (this.screenCooldown > 0) this.screenCooldown = Math.max(0, this.screenCooldown - dt);
    // An escort that has broken off is not screening any more, so it stops
    // being an escort. Without this it keeps the flag while no longer counting
    // toward the cap, and a refill can put more than ESCORT_COUNT of them on
    // the field -- which is the stacking this whole change exists to stop.
    for (const drone of this.drones) if (drone.escort && drone.stance === 'fleeing') drone.escort = false;
    if (this.screenClock <= 0) return;
    const alive = this.drones.filter((drone) => drone.escort && drone.stance !== 'fleeing').length;
    if (alive === 0) {
      this.endScreen(boss, false);
      return;
    }
    this.screenClock -= dt;
    if (this.screenClock > 0) return;
    this.endScreen(boss, true);
  }

  /** Every exit starts the same exposure window, including a rapid full clear. */
  private endScreen(boss: BossActor, overloaded: boolean): void {
    this.screenClock = 0;
    this.screenCooldown = SCREEN_COOLDOWN;
    for (const drone of this.drones) if (drone.escort) drone.escort = false;
    boss.attackState = 'recover';
    boss.attackClock = SCREEN_OVERLOAD_RECOVER;
    this.missionBannerText = overloaded ? 'SHIELD OVERLOAD // BOSS EXPOSED' : 'SCREEN CLEARED // BOSS EXPOSED';
    this.missionBannerClock = 1.8;
    sfx.play('deny');
  }

  private pushBossShot(x: number, y: number, angle: number, speed: number, color: string): void {
    this.hostileShots.push({
      x,
      y,
      w: 10,
      h: 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage: 1,
      color,
      projectileKey: 'enemy_red_bullet',
    });
  }

  private fireBossVolley(boss: BossActor, phase: BossPhaseDef): void {
    const aimed = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
    const centerAngle = phase.pattern === 'sweep' ? aimed + Math.sin(boss.age * 2.2) * 0.55 : aimed;
    const middle = (phase.projectileCount - 1) / 2;
    for (let index = 0; index < phase.projectileCount; index += 1) {
      const offset = (index - middle) * phase.spread;
      const burstOffset = phase.pattern === 'burst' ? Math.sin(boss.age * 5 + index) * 0.08 : 0;
      const angle = centerAngle + offset + burstOffset;
      this.hostileShots.push({
        x: boss.x,
        y: boss.y + boss.h * 0.35,
        w: 10,
        h: 10,
        vx: Math.cos(angle) * phase.projectileSpeed,
        vy: Math.sin(angle) * phase.projectileSpeed,
        damage: 1,
        color: phase.accent,
        projectileKey: 'enemy_red_bullet',
      });
    }
  }

  /** Secondary effects -- splash and chain -- for BOTH the campaign armory
   * and the arcade ladder. They use the same damage gates as direct fire. They never
   * jump a Warship phase or damage a friendly beacon. One projectile can touch
   * a given actor once, even while a lance overlaps it on successive frames. */
  private secondaryImpact(bolt:ProjectileActor,direct:Actor):void {
    const weapon=bolt.weapon;if(!weapon||(!weapon.splash&&!weapon.chain))return;
    const targets:Array<{actor:Actor;hit:(damage:number)=>void}>=[];
    const eligible=(actor:Actor)=>actor!==direct&&!bolt.hitTargets?.has(actor)&&(actor.hp??0)>0&&actor.x>=0&&actor.x<=this.w&&actor.y>=0&&actor.y<=this.h;
    for(const drone of this.drones)if(eligible(drone))targets.push({actor:drone,hit:damage=>{drone.hp=(drone.hp??0)-damage;if((drone.hp??0)<=0)this.registerKill(drone);}});
    for(const hazard of this.hazards)if(eligible(hazard)&&!friendlyGround(hazard)&&!linkedRelay(hazard,this.hazards))targets.push({actor:hazard,hit:damage=>{this.damageGround(hazard,damage);}});
    const boss=this.boss;if(boss?.state==='fight'&&eligible(boss)&&!this.bossShielded())targets.push({actor:boss,hit:damage=>{if(this.boss===boss)this.damageBoss(damage);}});
    if(weapon.splash){
      this.weaponEffects.push({x:direct.x,y:direct.y,radius:weapon.splash,life:.22});
      for(const target of targets){
        if(Math.hypot(target.actor.x-direct.x,target.actor.y-direct.y)>weapon.splash)continue;
        (bolt.hitTargets??=new Set()).add(target.actor);target.hit(bolt.damage*.45);
      }
    }else{
      let origin=direct;
      for(let jump=0;jump<(weapon.chain??0);jump++){
        const nearby=targets.filter(t=>!bolt.hitTargets?.has(t.actor)&&(t.actor.hp??0)>0&&Math.hypot(t.actor.x-origin.x,t.actor.y-origin.y)<=100&&Math.hypot(t.actor.x-direct.x,t.actor.y-direct.y)<=280).sort((a,b)=>Math.hypot(a.actor.x-origin.x,a.actor.y-origin.y)-Math.hypot(b.actor.x-origin.x,b.actor.y-origin.y));
        const next=nearby[0];if(!next)break;
        this.weaponEffects.push({x:origin.x,y:origin.y,endX:next.actor.x,endY:next.actor.y,radius:0,life:.18});
        (bolt.hitTargets??=new Set()).add(next.actor);next.hit(bolt.damage*.7);origin=next.actor;
      }
    }
    if(this.weaponEffects.length>64)this.weaponEffects.splice(0,this.weaponEffects.length-64);
  }

  private collisions(): void {
    // A piercing bolt spends one charge per target instead of dying on contact,
    // so CLARITY LANCE punches a whole column rather than the first thing it
    // meets. `spend` returns true once the bolt is finally used up.
    const spend = (bolt: ProjectileActor): boolean => {
      if (bolt.pierce > 0) {
        bolt.pierce -= 1;
        return false;
      }
      bolt.life = 0;
      return true;
    };

    for (const bolt of this.bolts) {
      for(const incoming of this.hostileShots){
        if(incoming.life===0||!overlap(box(bolt,.8),box(incoming,1)))continue;
        if(!incoming.interceptible&&!bolt.clearsShots)continue;
        incoming.life=0;this.ring(incoming.x,incoming.y);
        if(bolt.clearsShots)continue;
        bolt.life=0;break;
      }
      if(bolt.life===0)continue;
      for (const drone of this.drones) {
        if ((drone.hp ?? 0) <= 0||bolt.hitTargets?.has(drone)) continue;
        if (overlap(box(bolt, 0.65), box(drone, 0.68))) {
          (bolt.hitTargets??=new Set()).add(drone);
          const spent = spend(bolt);
          drone.lastHitByWingman = bolt.fromWingman === true;
          if (bolt.fromStrafe) drone.lastHitByStrafe = true;
          drone.hp = (drone.hp ?? 1) - bolt.damage;
          if ((drone.hp ?? 0) <= 0) this.registerKill(drone);
          this.secondaryImpact(bolt,drone);
          if (spent) break;
        }
      }
      if (bolt.life === 0) continue;
      for (const hazard of this.hazards) {
        if ((hazard.hp ?? 0) <= 0||friendlyGround(hazard)||bolt.hitTargets?.has(hazard)) continue;
        if (overlap(box(bolt, 0.65), box(hazard, 0.78))) {
          (bolt.hitTargets??=new Set()).add(hazard);
          const shielded=!!linkedRelay(hazard,this.hazards);
          const spent = spend(bolt);
          this.damageGround(hazard,bolt.damage);
          if(!shielded)this.secondaryImpact(bolt,hazard);
          if (spent) break;
        }
      }
      if (bolt.life === 0) continue;
      if (this.warship?.state === 'fight') {
        for (const system of this.warshipDirector.targetableSystems) {
          if (!overlap(box(bolt, 0.65), this.warshipSystemBox(system))) continue;
          bolt.life = 0;
          this.damageWarshipSystem(system, bolt.damage);
          break;
        }
      }
      if (bolt.life === 0 || !this.boss || this.boss.state !== 'fight') continue;
      if (overlap(box(bolt, 0.65), box(this.boss, 0.84))) {
        const target=this.boss,shielded=this.bossShielded();
        bolt.life = 0;
        this.damageBoss(bolt.damage);
        if(!shielded)this.secondaryImpact(bolt,target);
      }
    }
    // Seekers land on whatever they reach first, then die -- they do not pierce.
    for (const seeker of this.seekers) {
      let spent = false;
      for (const drone of this.drones) {
        if ((drone.hp ?? 0) <= 0 || !overlap(box(seeker, 0.8), box(drone, 0.8))) continue;
        drone.hp = (drone.hp ?? 1) - seeker.damage;
        drone.lastHitByWingman = seeker.fromWingman === true;
        if (seeker.fromStrafe) drone.lastHitByStrafe = true;
        if ((drone.hp ?? 0) <= 0) this.registerKill(drone);
        spent = true;
        break;
      }
      if (!spent) {
        for (const hazard of this.hazards) {
          if ((hazard.hp ?? 0) <= 0 ||friendlyGround(hazard)|| !overlap(box(seeker, 0.8), box(hazard, 0.85))) continue;
          this.damageGround(hazard,seeker.damage);
          spent = true;
          break;
        }
      }
      if (!spent && this.boss?.state === 'fight' && overlap(box(seeker, 0.8), box(this.boss, 0.84))) {
        this.damageBoss(seeker.damage);
        spent = true;
      }
      if (!spent && this.warship?.state === 'fight') {
        for (const system of this.warshipDirector.targetableSystems) {
          if (!overlap(box(seeker, 0.8), this.warshipSystemBox(system))) continue;
          this.damageWarshipSystem(system, seeker.damage);
          spent = true;
          break;
        }
      }
      if (spent) {
        seeker.life = 0;
        this.ring(seeker.x, seeker.y);
      }
    }
    this.seekers = this.seekers.filter((seeker) => seeker.life !== 0);

    this.bolts = this.bolts.filter((bolt) => bolt.life !== 0);
    this.drones = this.drones.filter((drone) => (drone.hp ?? 0) > 0);
    this.hazards = this.hazards.filter((hazard) => (hazard.hp ?? 0) > 0);

    for (const drone of this.drones) {
      if (overlap(box(drone, 0.62), box(this.player, 0.55))) {
        drone.hp = 0;
        this.damagePlayer(1, drone.x, drone.y);
      }
    }
    this.drones = this.drones.filter((drone) => (drone.hp ?? 0) > 0);

    for (const hazard of this.hazards) {
      if(beamHits(hazard,this.player,this.w,this.h))this.damagePlayer(1,this.player.x,this.player.y);
      if (overlap(box(hazard, 0.76), box(this.player, 0.55))) {
        if(friendlyGround(hazard)){
          hazard.hp=0;this.player.hp=Math.min(this.playerDef().hp,(this.player.hp??0)+1);this.shield=Math.min(this.shieldMax,this.shield+25);
          this.missionBannerText='CLARITY BEACON // REPAIRED';this.missionBannerClock=2.8;this.ring(hazard.x,hazard.y);continue;
        }
        if(hazard.ground)this.damageGround(hazard,999);else hazard.hp=0;
        this.damagePlayer(1, hazard.x, hazard.y);
      }
    }
    this.hazards = this.hazards.filter((hazard) => (hazard.hp ?? 0) > 0);

    for (const shot of this.hostileShots) {
      if(shot.life===0)continue;
      if (overlap(box(shot, 0.8), box(this.player, 0.55))) {
        shot.life = 0;
        this.damagePlayer(shot.damage, shot.x, shot.y);
      }
    }
    this.hostileShots = this.hostileShots.filter((shot) => shot.life !== 0);

    // The wingman takes fire on the same terms as the player —
    // hostile shots and ramming drones — behind a short grace
    // clock so one burst cannot melt him in a single frame. At
    // zero hull he ejects; a reinforcement hull follows (round 11).
    if (this.wingman && this.wingman.mode !== 'ejected') {
      const wb = this.wingman.body;
      const wingmanHpBefore = wb.hp;
      if (this.wingmanHitClock <= 0) {
        for (const shot of this.hostileShots) {
          if (shot.life === 0) continue;
          if (overlap(box(shot, 0.8), box(wb, 0.55))) {
            shot.life = 0;
            // Capped per hit (round 15): heavy ordnance hurts him,
            // it does not one-shot him through the grace clock.
            wb.hp -= Math.min(shot.damage, WINGMAN_HIT_CAP);
            this.wingmanHitClock = 0.85;
            // Whatever is closest to him is what's on him —
            // the save combo's threat tag (round 7).
            this.wingmanThreat = this.nearestDroneTo(wb.x, wb.y, null);
            break;
          }
        }
      }
      if (this.wingmanHitClock <= 0) {
        for (const drone of this.drones) {
          if ((drone.hp ?? 0) > 0 && overlap(box(drone, 0.62), box(wb, 0.55))) {
            drone.hp = 0;
            wb.hp -= 1;
            this.wingmanHitClock = 0.85;
            this.wingmanThreat = this.nearestDroneTo(wb.x, wb.y, drone);
            break;
          }
        }
      }
      this.hostileShots = this.hostileShots.filter((shot) => shot.life !== 0);
      this.drones = this.drones.filter((drone) => (drone.hp ?? 0) > 0);
      if (wb.hp > 0 && wb.hp < wingmanHpBefore && this.wingmanHurtSayClock <= 0) {
        // XRPMan checks on him when he takes real hits (round 12).
        this.wingmanHurtSayClock = 35;
        this.stageBanterExchange(WINGMAN_HURT_EXCHANGES[Math.floor(Math.random() * WINGMAN_HURT_EXCHANGES.length)]);
      }
      if (wb.hp <= 0) {
        this.actStats.wingmanLost = true;
        this.sayWingman(ejectWingman(this.wingman), 1);
        // His own ship dies in his own green (round 24).
        this.ring(wb.x, wb.y, { rck: true, scale: 1.3 });
        this.wingman = null;
        this.wingmanDown = true;
        // Reinforcements (round 11, Michael's ask): he is never
        // gone for the rest of the run — a fresh hull is already
        // burning toward the player, and the net says so.
        this.wingmanReinforceClock = WINGMAN_REINFORCE_SECONDS;
        this.stageBanterExchange([{ speaker: 'wingman', text: WINGMAN_REINFORCE_LINE }]);
      }
    }

    if (this.boss && this.boss.state === 'fight' && this.boss.contactClock <= 0 && overlap(box(this.boss, 0.78), box(this.player, 0.55))) {
      this.damagePlayer(1, this.player.x, this.player.y);
      this.boss.contactClock = 0.9;
    }

    for (const pickup of this.pickups) {
      if (overlap(box(pickup, 0.78), box(this.player, 0.62))) {
        if(this.applyPickup(pickup.pickupKey)!==false)pickup.life = 0;
      }
    }
    this.pickups = this.pickups.filter((pickup) => pickup.life !== 0);
  }

  private warshipSystemCenter(system: WarshipSystemState): { x: number; y: number } {
    const warship = this.warship;
    if (!warship) return { x: 0, y: 0 };
    return {
      x: warship.x + system.x * REGULATORY_WARSHIP.draw.w,
      y: warship.y + system.y * REGULATORY_WARSHIP.draw.h,
    };
  }

  private warshipSystemBox(system: WarshipSystemState): Rect {
    const center = this.warshipSystemCenter(system);
    return { x: center.x - system.w / 2, y: center.y - system.h / 2, w: system.w, h: system.h };
  }

  private damageWarshipSystem(system: WarshipSystemState, damage: number): void {
    if (this.warship?.state !== 'fight') return;
    const before = this.warshipDirector.phase;
    const hit = this.warshipDirector.hit(system.key, damage);
    if (!hit.accepted) return;
    const center = this.warshipSystemCenter(system);
    this.ring(center.x, center.y);
    if (hit.destroyedNow) this.special = Math.min(100, this.special + 24);
    if (this.warshipDirector.phase !== before) {
      this.hostileShots = [];
      this.missionBannerText = this.warshipDirector.objective;
      this.missionBannerClock = 2.8;
    }
    if (this.warshipDirector.phase === 'disabled') this.completeRegulatoryWarship();
  }

  private completeRegulatoryWarship(): void {
    const warship = this.warship;
    const mission = this.missionDirector.activeMission;
    if (!warship || warship.state === 'disabled' || !mission || !this.activePlanetKey) return;

    warship.state = 'disabled';
    this.score += REGULATORY_WARSHIP.score;
    this.hostileShots = [];
    this.bolts = [];
    this.seekers = [];
    this.drones = [];
    this.hazards = [];
    this.special = 100;

    const boarding = mission.checkpoints.find((checkpoint) => checkpoint.resumeActKey === 'boarding');
    if (boarding) {
      this.progress = recordMissionCheckpoint(this.progress, {
        planetKey: this.activePlanetKey,
        missionKey: mission.key,
        checkpointKey: boarding.key,
        checkpointLabel: boarding.label,
        resumeActKey: boarding.resumeActKey,
        shipKey: this.selectedShipKey,
        weaponTier: this.weaponTier(),
        bombs: this.bombs,
        score: this.score,
        savedAt: Date.now(),
        ...this.upgradeSnapshot(),
      });
      this.saveProgress();
    }

    this.missionDirector.advance();
    this.wave = Math.max(1, this.missionDirector.currentActIndex + 1);
    this.cueMusic('warship_disabled');
    this.missionBannerText = 'WARSHIP DISABLED // HANGAR BREACH OPEN';
    this.missionBannerClock = 2.8;
  }

  private updateRings(dt: number): void {
    for (const item of this.rings) item.life = (item.life ?? 0) - dt;
    this.rings = this.rings.filter((item) => (item.life ?? 0) > 0);
    if (this.ringClock > 0) {
      this.ringClock -= dt;
      this.drones = this.drones.filter((drone) => {
        const hit = Math.hypot(drone.x - this.player.x, drone.y - this.player.y) < this.pulseRadius();
        if (hit) {
          this.score += 25;
          this.ring(drone.x, drone.y);
        }
        return !hit;
      });
      if (this.boss && this.boss.state === 'fight' && !this.pulseHitBoss) {
        const hit = Math.hypot(this.boss.x - this.player.x, this.boss.y - this.player.y) < this.pulseRadius() + this.boss.w * 0.35;
        if (hit) {
          this.pulseHitBoss = true;
          this.damageBoss(hasFogBreaker(this.progress) ? 6 : 4);
        }
      }
    }
  }

  private updateDebris(dt: number): void {
    for(const effect of this.weaponEffects)effect.life-=dt;
    this.weaponEffects=this.weaponEffects.filter(effect=>effect.life>0);
    const drag = 1 - Math.min(1, dt * 3.5);
    for (const p of this.debris) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
      p.life -= dt;
    }
    this.debris = this.debris.filter((p) => p.life > 0);
  }

  private render(): void {
    if (this.mode !== this.loggedMode) {
      debugLog.log('mode', `mode -> ${this.mode}`, { planet: this.activePlanetKey ?? null });
      this.loggedMode = this.mode;
    }
    this.ctx.clearRect(0, 0, this.w, this.h);
    this.background();
    if (this.mode === 'title') this.title();
    if (this.mode === 'play') this.play();
    if (this.mode === 'results') this.results();
    if (this.mode === 'victory') this.victory();
    if (this.reportAssets || (this.showAssets && this.diagnostics)) this.assetPanel();
    this.sampleEarthReview();
  }

  private background(): void {
    const stage = this.earthEntry?STAGES.deep_space_lane:this.currentStage();
    const sky = this.ctx.createLinearGradient(0, 0, 0, this.h);
    sky.addColorStop(0, stage.sky);
    sky.addColorStop(1, '#02060b');
    this.ctx.fillStyle = sky;
    this.ctx.fillRect(0, 0, this.w, this.h);
    const illustrated = this.drawStageBackdrop(stage);
    if (!this.missionDirector.activeMission) {
      this.ctx.strokeStyle = `${stage.accent}${illustrated ? '0c' : '18'}`;
      const gridOffset = (this.clock * stage.scrollSpeed) % 46;
      for (let y = gridOffset - 46; y < this.h; y += 46) line(this.ctx, 0, y, this.w, y);
      for (let x = 0; x < this.w; x += 46) line(this.ctx, x, 0, x, this.h);
    }
    if (!illustrated) this.drawStageStructures(stage);
    if(stage.key==='deep_space_lane'&&this.missionDirector.activeMission)this.drawOrbitalStars();
    if(this.cloudDescent===null)this.drawStageProps(stage);
    if(this.earthEntry)this.drawEarthEntryPlanet();
  }

  private drawStageProps(stage: StageDef): void {
    const props = Object.values(ENVIRONMENT_PROPS).filter((prop) => prop.stages.includes(stage.key));
    if (props.length === 0) return;
    const spacing = 168;
    const travel = this.missionDirector.activeMission ? (stage.key==='deep_space_lane'?this.orbitalTravel*.72:this.groundTravel) : this.clock * stage.scrollSpeed * 0.72;
    const base = Math.floor(travel / spacing);
    const offset = travel % spacing;

    this.ctx.save();
    this.ctx.globalAlpha = 0.62;
    for (let row = -1; row <= Math.ceil(this.h / spacing) + 1; row += 1) {
      const index = row - base;
      const prop = props[Math.abs(index) % props.length];
      const y = row * spacing + offset;
      const side = index % 2 === 0 ? -1 : 1;
      const inset = Math.min(26, prop.draw.w * 0.24);
      const x = side < 0 ? inset : this.w - inset;
      if(stage.key==='deep_space_lane'){
        for(let fragment=0;fragment<5;fragment++){
          const scale=[.58,.22,.35,.16,.28][fragment];
          const dx=[0,24,-16,34,8][fragment]*side;
          const dy=[0,-30,26,46,64][fragment];
          this.drawCentered(prop.sprite,x+dx,y+dy,prop.draw.w*scale,prop.draw.h*scale);
        }
      }else this.drawCentered(prop.sprite, x, y, prop.draw.w, prop.draw.h);
    }
    this.ctx.restore();
  }

  private drawStageBackdrop(stage: StageDef): boolean {
    const earth=!!this.missionDirector.activeMission;
    if(earth&&stage.key==='deep_space_lane'&&this.drawSpacePath())return true;
    if(earth&&['ledger_city','regulatory_outpost'].includes(stage.key)&&this.drawSurfacePath())return true;
    const ref = earth ? EARTH_BACKDROPS[stage.key] ?? stage.background : this.boss || this.warship ? { category: 'backgrounds', id: 'boss_arena' } : stage.background;
    const image = this.assets.getImage(ref.category, ref.id);
    if (!image || image.width <= 0 || image.height <= 0) return false;

    if(earth){
      this.ctx.save();
      const height=image.height*this.w/image.width;
      const travel=stage.key==='deep_space_lane'?this.orbitalTravel:this.groundTravel;
      for(const tile of groundTiles(travel,this.h,height)){
        this.ctx.save();this.ctx.translate(0,tile.y+(tile.mirror?height:0));
        if(tile.mirror)this.ctx.scale(1,-1);
        this.ctx.drawImage(image,0,0,this.w,height);this.ctx.restore();
      }
      const shade=this.ctx.createLinearGradient(0,0,0,this.h);
      shade.addColorStop(0,'rgba(0,4,2,.06)');shade.addColorStop(1,'rgba(0,4,2,.2)');
      this.ctx.fillStyle=shade;this.ctx.fillRect(0,0,this.w,this.h);this.ctx.restore();return true;
    }

    const scale = Math.max(this.w / image.width, this.h / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    const x = (this.w - drawWidth) / 2;
    const offset = (this.clock * stage.scrollSpeed * 0.32) % drawHeight;

    this.ctx.save();
    this.ctx.globalAlpha = 0.7;
    this.ctx.drawImage(image, x, offset - drawHeight, drawWidth, drawHeight);
    this.ctx.drawImage(image, x, offset, drawWidth, drawHeight);
    this.ctx.globalAlpha = 1;
    const shade = this.ctx.createLinearGradient(0, 0, 0, this.h);
    shade.addColorStop(0, 'rgba(2,6,11,0.18)');
    shade.addColorStop(0.55, 'rgba(2,6,11,0.34)');
    shade.addColorStop(1, 'rgba(2,6,11,0.5)');
    this.ctx.fillStyle = shade;
    this.ctx.fillRect(0, 0, this.w, this.h);
    this.ctx.restore();
    return true;
  }

  private drawSurfacePath():boolean {
    const height=this.w*1.5;
    const descending=this.cloudDescent!==null;
    const clouds=descending||this.cityHasCloudTail;
    const position=descending?this.cloudDescent!/CLOUD_DESCENT_DURATION*10:this.cityPathPosition+(clouds?10:0);
    let drawn=false;
    this.ctx.save();this.ctx.fillStyle='#071324';this.ctx.fillRect(0,0,this.w,this.h);
    for(const tile of surfaceTiles(position,this.h,height,clouds)){
      const image=this.assets.getImage(tile.ref.category,tile.ref.id);if(!image)continue;
      drawn=true;this.ctx.drawImage(image,0,tile.y,this.w,height);
      const band=height*.1;
      for(const bottom of [false,true]){
        const y=tile.y+(bottom?height-band:0);
        const shade=this.ctx.createLinearGradient(0,y,0,y+band);
        shade.addColorStop(0,bottom?'rgba(7,19,36,0)':'#071324');
        shade.addColorStop(1,bottom?'#071324':'rgba(7,19,36,0)');
        this.ctx.fillStyle=shade;this.ctx.fillRect(0,y,this.w,band);
      }
    }
    this.ctx.fillStyle='rgba(0,4,10,.12)';this.ctx.fillRect(0,0,this.w,this.h);
    this.ctx.restore();return drawn;
  }

  private drawSpacePath():boolean {
    const height=this.w*1.5;
    let drawn=false;
    this.ctx.save();
    this.ctx.fillStyle='#000';this.ctx.fillRect(0,0,this.w,this.h);
    for(const tile of spaceTiles(this.orbitalTravel,this.h,height)){
      const ref=SPACE_PATH[tile.index];
      const image=this.assets.getImage(ref.category,ref.id);
      if(!image)continue;
      drawn=true;this.ctx.drawImage(image,0,tile.y,this.w,height);
      // Fade both edges to the same black seam; drifting stars continue across it.
      const band=height*.12;
      for(const bottom of [false,true]){
        const y=tile.y+(bottom?height-band:0);
        const shade=this.ctx.createLinearGradient(0,y,0,y+band);
        shade.addColorStop(0,bottom?'rgba(0,0,0,0)':'#000');
        shade.addColorStop(1,bottom?'#000':'rgba(0,0,0,0)');
        this.ctx.fillStyle=shade;this.ctx.fillRect(0,y,this.w,band);
      }
    }
    this.ctx.restore();return drawn;
  }

  /** Three lightweight parallax layers keep a clear flight direction, even
   * during the launch reveal and when an illustration fails to load. */
  private drawOrbitalStars():void {
    this.ctx.save();
    for(let layer=0;layer<3;layer++){
      this.ctx.fillStyle=layer===2?'#b5ffd0':'#80a5c0';this.ctx.globalAlpha=.24+layer*.18;
      for(let i=0;i<24;i++){
        const x=((i*73+layer*131)%997)/997*this.w;
        const y=(((i*137+layer*71)%991)/991*this.h+this.orbitalTravel*(.22+layer*.38))%(this.h+12)-6;
        this.ctx.fillRect(x,y,layer===2?1.6:1,layer===2?4:1.5);
      }
    }
    this.ctx.restore();
  }

  private beginEarthEntry():void {
    if(this.earthEntry)return;
    this.earthEntry={elapsed:0,fromX:this.player.x/this.w,fromY:this.player.y/this.h};
    this.drones=[];this.hazards=[];this.hostileShots=[];this.bolts=[];this.seekers=[];this.pickups=[];
    this.upgradeOffer=[]; // Boss reward stays banked until flight resumes.
    this.missionBannerText='SPACE SECTION CLEARED // ENTERING EARTH';this.missionBannerClock=0;
  }

  private updateEarthEntry(dt:number):void {
    const entry=this.earthEntry;if(!entry)return;
    entry.elapsed+=dt;
    const pose=earthEntryPose(entry.elapsed,entry.fromX,entry.fromY);
    this.player.x=this.w*pose.x;this.player.y=this.h*pose.y;
    if(!pose.complete)return;
    this.earthEntry=null;this.earthArrivalFade=.6;
    this.player.x=this.w/2;this.player.y=this.h*.83;this.playerFacing=-Math.PI/2;
    this.cloudDescent=0;this.cityPathPosition=0;
    this.cloudDescentDirector.start('cloud_descent');
    this.missionBannerText='EARTH ENTRY COMPLETE // CLOUD DESCENT';this.missionBannerClock=2.8;
  }

  private drawEarthEntryPlanet():void {
    const entry=this.earthEntry;if(!entry)return;
    const pose=earthEntryPose(entry.elapsed,entry.fromX,entry.fromY);
    const image=this.assets.getImage(EARTH_ENTRY_BACKGROUND.category,EARTH_ENTRY_BACKGROUND.id);
    this.ctx.save();this.ctx.globalAlpha=pose.planetAlpha;
    if(image&&image.width>0&&image.height>0){
      const size=Math.min(this.w*.72,this.h*.48)*pose.planetZoom;
      this.ctx.drawImage(image,this.w/2-size/2,this.h*.22-size/2,size,size);
    }else{
      const horizon=this.assets.getImage(EARTH_ENTRY_FALLBACK.category,EARTH_ENTRY_FALLBACK.id);
      if(horizon&&horizon.width>0&&horizon.height>0){
        const scale=Math.max(this.w/horizon.width,this.h/horizon.height)*pose.planetZoom;
        const width=horizon.width*scale,height=horizon.height*scale;
        this.ctx.translate(this.w/2,this.h/2);this.ctx.scale(1,-1);
        this.ctx.drawImage(horizon,-width/2,-height/2,width,height);
      }else{
        this.ctx.fillStyle='#082e22';this.ctx.strokeStyle='#00ff00';this.ctx.lineWidth=5;
        this.ctx.beginPath();this.ctx.arc(this.w/2,this.h*.22,Math.min(this.w*.3,this.h*.2)*pose.planetZoom,0,Math.PI*2);this.ctx.fill();this.ctx.stroke();
      }
    }
    this.ctx.restore();
  }

  private drawEarthEntryFlight():void {
    const entry=this.earthEntry;if(!entry)return;
    const pose=earthEntryPose(entry.elapsed,entry.fromX,entry.fromY);
    this.ctx.save();this.ctx.globalAlpha=pose.shipAlpha;
    this.ctx.translate(this.player.x,this.player.y);this.ctx.scale(pose.shipScale,pose.shipScale);this.ctx.translate(-this.player.x,-this.player.y);
    this.drawPlayer();
    // RCK flies the entry too (round 19): round 16 made his
    // UPDATE run through the entry, but this cinematic never
    // DREW him — Grok counted 0 of 411 entry frames with the
    // wingman on screen. He rides the same posed transform,
    // on the player's wing, where his spring holds him.
    this.drawWingman();
    this.ctx.restore();this.drawDebris();
    this.ctx.fillStyle='#00ff00';this.ctx.textAlign='center';this.ctx.font='800 12px ui-sans-serif,system-ui';
    this.ctx.fillText('SPACE SECTION CLEARED',this.w/2,this.h*.88);
    this.ctx.fillText('ENTERING EARTH',this.w/2,this.h*.92);
    this.ctx.fillStyle=`rgba(0,0,0,${pose.fade})`;this.ctx.fillRect(0,0,this.w,this.h);
  }

  private drawStageStructures(stage: StageDef): void {
    const spacing = 104;
    const offset = (this.clock * stage.scrollSpeed) % spacing;
    let index = 0;
    for (let y = offset - spacing; y < this.h + spacing; y += spacing) {
      const width = 34 + ((index * 17) % 38);
      const height = 72 + ((index * 23) % 30);
      this.ctx.fillStyle = stage.structure;
      this.ctx.strokeStyle = `${stage.accent}66`;
      this.ctx.fillRect(0, y, width, height);
      this.ctx.strokeRect(0, y, width, height);
      this.ctx.fillRect(this.w - width, y + 18, width, height);
      this.ctx.strokeRect(this.w - width, y + 18, width, height);

      this.ctx.fillStyle = `${stage.accent}88`;
      for (let wy = y + 12; wy < y + height - 8; wy += 18) {
        this.ctx.fillRect(Math.max(8, width - 18), wy, 6, 4);
        this.ctx.fillRect(this.w - width + 10, wy + 18, 6, 4);
      }
      index += 1;
    }
  }

  private title(): void {
    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#00ff00';
    this.ctx.font = '700 28px ui-sans-serif, system-ui';
    this.ctx.fillText('CODED: XRP', this.w / 2, this.h * 0.34);
    this.ctx.fillStyle = '#00ff00';
    this.ctx.font = '600 16px ui-sans-serif, system-ui';
    this.ctx.fillText('THE HUNT FOR CLARITY', this.w / 2, this.h * 0.39);
    this.ctx.strokeStyle = '#00ff00';
    this.ctx.strokeRect(this.w / 2 - 78, this.h * 0.54 - 24, 156, 48);
    this.ctx.fillStyle = '#d8ffe8';
    this.ctx.font = '700 18px ui-sans-serif, system-ui';
    this.ctx.fillText('START', this.w / 2, this.h * 0.54 + 7);
    this.ctx.font = '12px ui-sans-serif, system-ui';
    this.ctx.fillStyle = 'rgba(216,255,232,0.7)';
    this.ctx.fillText('Drag to fly • Space pulse • B bomb • P pause', this.w / 2, this.h * 0.64);
    const wmRect = this.wingmanToggleRect();
    this.ctx.font = '600 12px ui-sans-serif, system-ui';
    this.ctx.fillStyle = this.wingmanEnabled ? '#00ff00' : 'rgba(216,255,232,0.45)';
    this.ctx.fillText(
      this.wingmanEnabled ? 'RCK IN THE GAME: ON — HE FLIES YOUR WING AND COMMANDS THE FLEET' : 'RCK IN THE GAME: OFF — TAP HERE OR PRESS W TO BRING HIM IN',
      this.w / 2, wmRect.y + wmRect.h / 2 + 4,
    );
  }

  private wingmanToggleRect(): Rect {
    const w = Math.min(this.w - 32, 340);
    const h = 26;
    return { x: this.w / 2 - w / 2, y: this.h * 0.7 - h / 2, w, h };
  }

  private results(): void {
    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#ff3355';
    this.ctx.font = '700 26px ui-sans-serif, system-ui';
    this.ctx.fillText('GAME OVER', this.w / 2, this.h * 0.3);
    this.ctx.fillStyle = '#d8ffe8';
    this.ctx.font = '600 14px ui-sans-serif, system-ui';
    // With a run grade to show, the stack rides higher so the
    // stats line clears the RESTART button (round 8 — on the
    // old layout it sat on the button's top edge).
    const g = this.runGrade;
    this.ctx.fillText(`SCORE ${this.score}`, this.w / 2, this.h * (g ? 0.4 : 0.42));
    this.ctx.fillText(`BEST ${this.progress.highScore} • HIGHEST WAVE ${this.progress.highestWave}`, this.w / 2, this.h * (g ? 0.46 : 0.5));
    if (g) {
      const wing = g.wingmanLived === null ? '' : g.wingmanLived ? ' • WINGMAN LIVED' : ' • WINGMAN LOST';
      this.ctx.fillStyle = '#00ff00';
      this.ctx.font = '800 15px ui-sans-serif, system-ui';
      this.ctx.fillText(`RUN GRADE ${g.grade}`, this.w / 2, this.h * 0.52);
      this.ctx.fillStyle = 'rgba(216,255,232,0.66)';
      this.ctx.font = '600 10px ui-sans-serif, system-ui';
      this.ctx.fillText(`KILLS ${g.kills} • BEST CHAIN x${g.bestMult} • HITS ${g.hits}${wing}`, this.w / 2, this.h * 0.52 + 16);
    }

    const save = this.resumeCheckpoint();
    const buttons = this.resultsButtons();
    if (save) {
      this.button(buttons.primary, `CONTINUE // ${save.checkpointLabel}`, '#00ff00');
      this.button(buttons.secondary, 'RESTART MISSION', 'rgba(216,255,232,0.5)');
    } else {
      this.button(buttons.primary, 'RESTART', '#00ff00');
    }
  }

  /** The save a GAME OVER can continue from, if one applies to this mission. */
  private resumeCheckpoint(): MissionCheckpointSnapshot | undefined {
    const mission = this.missionDirector.activeMission;
    if (!mission || !this.activePlanetKey) return undefined;
    const stored = missionCheckpointFor(this.progress, this.activePlanetKey);
    if (!stored) return undefined;
    const usable = stored.missionKey === mission.key
      && stored.planetKey === this.activePlanetKey
      && mission.acts.some((act) => act.key === stored.resumeActKey);
    return usable ? stored : undefined;
  }

  private resultsButtons(): { primary: Rect; secondary: Rect } {
    const w = Math.min(this.w - 64, 260);
    const h = 34;
    const x = (this.w - w) / 2;
    const top = this.h * 0.58;
    return {
      primary: { x, y: top, w, h },
      secondary: { x, y: top + h + 8, w, h },
    };
  }

  private victory(): void {
    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#00ff00';
    this.ctx.font = '900 28px ui-sans-serif, system-ui';
    this.ctx.fillText('CLARITY RESTORED', this.w / 2, this.h * 0.32);
    this.ctx.fillStyle = '#00ff00';
    this.ctx.font = '700 17px ui-sans-serif, system-ui';
    this.ctx.fillText('THE LEDGER IS CLEAR', this.w / 2, this.h * 0.38);
    this.ctx.fillStyle = '#d8ffe8';
    this.ctx.font = '600 15px ui-sans-serif, system-ui';
    this.ctx.fillText(`FINAL SCORE ${this.score}`, this.w / 2, this.h * 0.47);
    this.ctx.fillText(`CAMPAIGN VICTORIES ${this.progress.victories}`, this.w / 2, this.h * 0.52);
    this.ctx.strokeStyle = '#00ff00';
    this.ctx.strokeRect(this.w / 2 - 92, this.h * 0.62 - 24, 184, 48);
    this.ctx.fillStyle = '#d8ffe8';
    this.ctx.font = '800 15px ui-sans-serif, system-ui';
    this.ctx.fillText('RUN IT AGAIN', this.w / 2, this.h * 0.62 + 6);
  }

  private play(): void {
    if(this.earthEntry){this.drawEarthEntryFlight();return;}
    if(this.cloudDescent!==null){
      for (const drone of this.drones) this.drawDrone(drone);
      for (const bolt of this.bolts) this.drawBolt(bolt);
      this.drawPulseBeam();
      this.drawWeaponEffects();
      for (const seeker of this.seekers) this.drawSeeker(seeker);
      for (const shot of this.hostileShots) this.drawHostileShot(shot);
      for (const pickup of this.pickups) this.drawPickup(pickup);
      this.drawPlayer();this.drawWingman();for(const item of this.rings)this.drawRing(item);this.drawDebris();
      if (this.ringClock > 0) this.drawPulse();
      if (this.bombClock > 0) this.drawBombWave();
      this.hud();
      this.ctx.save();this.ctx.textAlign='center';this.ctx.fillStyle='#b5ffd0';
      this.ctx.font='800 13px ui-sans-serif,system-ui';
      this.ctx.fillText('DESCENDING THROUGH CLOUDS',this.w/2,32);
      this.ctx.fillText('LEDGER CITY APPROACH',this.w/2,52);
      this.padButton(this.zone.pause,this.paused?'▶':'❚❚','#00ff00');
      this.ctx.restore();
      if(this.paused)this.pause();
      if(this.earthArrivalFade>0){this.ctx.fillStyle=`rgba(0,0,0,${this.earthArrivalFade/.6})`;this.ctx.fillRect(0,0,this.w,this.h);}
      return;
    }
    this.drawGroundInfrastructure();
    for (const hazard of this.hazards) this.drawHazard(hazard);
    this.drawPlayer();
    this.drawWingman();
    for (const drone of this.drones) this.drawDrone(drone);
    if (this.boss) this.drawBoss(this.boss);
    // Over the boss, not under it: the bubble is the explanation for why shots
    // are bouncing, so it has to be the thing you see.
    if (this.boss?.state === 'fight' && this.bossShielded()) this.drawBossShield(this.boss);
    if (this.warship) this.drawRegulatoryWarship();
    for (const bolt of this.bolts) this.drawBolt(bolt);
    this.drawPulseBeam();
    this.drawWeaponEffects();
    for (const seeker of this.seekers) this.drawSeeker(seeker);
    for (const shot of this.hostileShots) this.drawHostileShot(shot);
    for (const pickup of this.pickups) this.drawPickup(pickup);
    for (const item of this.rings) this.drawRing(item);
    this.drawDebris();
    if (this.ringClock > 0) this.drawPulse();
    if (this.bombClock > 0) this.drawBombWave();
    this.hud();
    if (this.launchClock > 0) this.drawLaunchReveal();
    if (this.bossClearClock > 0) this.bossClearBanner();
    if (this.missionBannerClock > 0) this.drawMissionBanner();
    // Voice only (round 13, Michael's call): dialogue is heard,
    // never drawn — the caption strip blocked the view and the
    // text cycled too fast to read at game speed anyway.
    if (!this.bombHintShown && this.bombHintClock > 0) this.drawBombHint();
    if (this.upgradeOffer.length > 0) this.drawUpgradeChoice();
    if (this.actGrade) this.drawActGrade();
    if (this.paused) this.pause();
    if(this.earthArrivalFade>0){this.ctx.fillStyle=`rgba(0,0,0,${this.earthArrivalFade/.6})`;this.ctx.fillRect(0,0,this.w,this.h);}
  }

  /**
   * Teaches the double-tap, once.
   *
   * It waits a beat after the fighter is flying so it is not competing with
   * the launch cinematic, pulses so it reads as a prompt rather than a label,
   * and retires itself the first time a bomb goes off however it was fired.
   */
  private drawBombHint(): void {
    if (this.bombHintClock < BOMB_HINT_DELAY) return;
    const remaining = BOMB_HINT_DELAY + BOMB_HINT_LIFE - this.bombHintClock;
    if (remaining <= 0) return;
    this.ctx.save();
    this.ctx.textAlign = 'center';
    this.ctx.globalAlpha = Math.min(1, remaining) * (0.74 + 0.26 * Math.sin(this.clock * 5));
    this.ctx.fillStyle = '#ffd24a';
    this.ctx.font = '900 12px ui-sans-serif, system-ui';
    this.ctx.fillText('DOUBLE-TAP ANYWHERE TO DROP A BOMB', this.w / 2, this.h - 34);
    this.ctx.restore();
  }

  private drawLaunchReveal(): void {
    const elapsed = this.launchTotal - this.launchClock;
    const entranceStart = EARTH_LAUNCH_REVEAL.musicLead + EARTH_LAUNCH_REVEAL.entranceDelay;
    const entranceEnd = entranceStart + EARTH_LAUNCH_REVEAL.entranceDuration;
    const label = elapsed < entranceStart
      ? 'EARTH UNDER ATTACK'
      : elapsed < entranceEnd
        ? 'XRP MAN // DEPLOYING'
        : 'DEFEND EARTH';
    this.ctx.save();
    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#00ff00';
    this.ctx.font = '900 20px ui-sans-serif, system-ui';
    this.ctx.fillText(label, this.w / 2, this.h * 0.25);
    this.ctx.restore();
  }

  private drawCentered(ref: SpriteRef, cx: number, cy: number, dw: number, dh: number): boolean {
    return this.sprites.draw(ref.category, ref.id, cx - dw / 2, cy - dh / 2, dw, dh, this.clock);
  }

  /** Sprites are authored nose-up, so a heading of -PI/2 means no rotation. */
  private drawFacing(ref: SpriteRef, cx: number, cy: number, dw: number, dh: number, facing: number): boolean {
    this.ctx.save();
    this.ctx.translate(cx, cy);
    this.ctx.rotate(facing + Math.PI / 2);
    const drawn = this.sprites.draw(ref.category, ref.id, -dw / 2, -dh / 2, dw, dh, this.clock);
    this.ctx.restore();
    return drawn;
  }

  /**
   * A rim light: one soft wash that peaks at the silhouette's edge.
   *
   * Transparent in the middle and transparent again outside, so it never lies
   * over the sprite and never closes into a disc. It goes down BEFORE the hull
   * for the same reason.
   *
   * The gradient is built at the origin and cached per colour and radius --
   * there are only a handful of distinct pairs, and a fresh gradient per ship
   * per frame is a few thousand allocations a second for a halo.
   */
  private drawRimGlow(x: number, y: number, size: number, color: string): void {
    const radius = size * RIM_GLOW_SCALE;
    if (radius <= 0) return;
    const key = `${color}:${radius.toFixed(1)}`;
    let glow = this.rimGlows.get(key);
    if (!glow) {
      glow = this.ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
      glow.addColorStop(0, 'transparent');
      glow.addColorStop(RIM_GLOW_EDGE, color);
      glow.addColorStop(1, 'transparent');
      this.rimGlows.set(key, glow);
    }
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.globalAlpha = RIM_GLOW_ALPHA;
    c.fillStyle = glow;
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  /**
   * A shield, drawn as an outline that is doing something.
   *
   * A hairline ring that breathes, plus one brighter arc travelling around it.
   * No fill at any opacity: the hull underneath is the thing the player is
   * aiming at and steering, and covering it is what made the old bubble read
   * as a bug rather than as a shield.
   *
   * `strength` (0..1) only moves the opacity. A shield down to its last
   * segment should look thin, not smaller -- the radius is where the hull is.
   */
  private drawShieldField(x: number, y: number, radius: number, color: string, strength: number): void {
    if (radius <= 0) return;
    const held = clamp(strength, 0, 1);
    // Offset by position so two ships side by side do not pulse in lockstep.
    const live = radius * (1 + SHIELD_RIPPLE * Math.sin(this.clock * 5 + x * 0.05 + y * 0.03));
    const c = this.ctx;
    c.save();
    c.strokeStyle = color;
    c.lineWidth = SHIELD_RING_WIDTH;
    c.globalAlpha = 0.3 + 0.35 * held;
    c.beginPath();
    c.arc(x, y, live, 0, Math.PI * 2);
    c.stroke();
    // The travelling arc sits just outside the ring rather than on top of it,
    // so what you see is two lines and one of them is moving. Painted at the
    // same radius it only brightened a quarter of a solid ring, which still
    // read as a lid.
    const sweep = this.clock * SHIELD_SWEEP_RATE;
    c.globalAlpha = 0.55 + 0.4 * held;
    c.beginPath();
    c.arc(x, y, live * SHIELD_SWEEP_OFFSET, sweep, sweep + SHIELD_SWEEP_ARC);
    c.stroke();
    c.restore();
  }

  /** RCK's ship: the player's sprite in his own green, nose-up,
   *  tagged so the player always knows which hull is his. */
  private drawWingman(): void {
    if (!this.wingman || this.wingman.mode === 'ejected') return;
    const def = this.playerDef();
    const wb = this.wingman.body;
    const size = Math.max(def.draw.w, def.draw.h);
    // Overdrive aura while he is decoupled (round 14): a pulsing
    // ring so the break-away reads as a state, not just a path.
    if (this.wingman.mode === 'strafe') {
      const pulse = 0.72 + Math.sin(performance.now() / 90) * 0.14;
      this.ctx.save();
      this.ctx.strokeStyle = '#00ff00';
      this.ctx.shadowColor = '#00ff00';
      this.ctx.shadowBlur = 18;
      this.ctx.globalAlpha = 0.85;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.arc(wb.x, wb.y, size * pulse, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.restore();
    }
    this.drawRimGlow(wb.x, wb.y, size, '#00ff00');
    const drawn = this.drawFacing(def.sprite, wb.x, wb.y, def.draw.w, def.draw.h, -Math.PI / 2);
    if (!drawn) {
      this.ctx.save();
      this.ctx.translate(wb.x, wb.y);
      this.ctx.strokeStyle = '#00ff00';
      this.ctx.fillStyle = 'rgba(0,255,0,0.15)';
      this.ctx.beginPath();
      this.ctx.moveTo(0, -24);
      this.ctx.lineTo(18, 18);
      this.ctx.lineTo(0, 10);
      this.ctx.lineTo(-18, 18);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.restore();
    }
    this.ctx.save();
    this.ctx.textAlign = 'center';
    this.ctx.font = '700 9px ui-sans-serif, system-ui';
    this.ctx.fillStyle = '#00ff00';
    this.ctx.fillText('RCK', wb.x, wb.y - size / 2 - 6);
    // A thin hull bar, only once he has taken damage — his state
    // should be readable at a glance, not a second HUD to study.
    if (wb.hp < this.wingman.maxHp) {
      const w = 34;
      this.ctx.fillStyle = 'rgba(0,255,0,0.25)';
      this.ctx.fillRect(wb.x - w / 2, wb.y + size / 2 + 4, w, 3);
      this.ctx.fillStyle = '#00ff00';
      this.ctx.fillRect(wb.x - w / 2, wb.y + size / 2 + 4, w * Math.max(0, wb.hp / this.wingman.maxHp), 3);
    }
    this.ctx.restore();
  }

  /**
   * The dialogue strip (moved 2026-11-29, Michael's playtest call):
   * at the top of the screen the box drowned — score, stage name,
   * objective, the DOM buttons and a two-thirds-solid backing all
   * fought it, and stacked entries chopped each other. It now
   * lives at the BOTTOM, above the touch controls: a near-solid
   * comms panel, one speaker on stage at a time (the longest-held
   * line), a filled speaker chip, and up to three lines of text.
   * The staging/queue machinery is untouched — this is purely
   * where and how the staged line is drawn.
   */
  private drawDialogueBox(): void {
    // Retired in round 13: voice only. The staging machinery that
    // fed this box (queues, holds, the voice emitter) is unchanged
    // — lines are staged exactly as before, they are just heard
    // instead of shown. Kept as a no-op so the render path's shape
    // survives for any future subtitle toggle Michael asks for.
  }

  /** The talk-scene presentation (round 17): the stopped
   * conversation at the start of things — the run's opening and
   * every boss entrance. A dim over the held world, the current
   * speaker's own picture in a circle, their name in their
   * color, and the line they are reading. Michael asked for
   * the faces by name: XRPMan wears his Telegram picture, RCK
   * wears his, and a boss wears his own ship art — so whose
   * voice is whose is never a guessing game again. Drawn only
   * from frame()'s scene branch, over the frozen render. */
  /** Whose head the talking-head draws: the boss of the
   *  current talk scene before the fight, the live boss during
   *  it, the warship while it holds the sky. A boss who is dead
   *  resolves to nothing — he is never seen again (round 24). */
  private bossTalkFace(): { image: HTMLImageElement | undefined; name: string; isFace: boolean; jawSplit: number } | null {
    const key = this.talkScene?.bossKey ?? this.boss?.bossKey ?? (this.warship?.state === 'fight' ? 'regulatory_warship' : null);
    if (!key) return null;
    // Round 25 (Michael: "That's not a head. That's a
    // spaceship."): a boss with a real face — drawn from his
    // character sheet — talks from the face. A boss whose
    // sheet is not drawn yet talks from his ship art until
    // it is.
    const def = key === 'regulatory_warship' ? null : this.bossDef(key);
    if (def?.face) {
      return { image: this.assets.getImage(def.face.category, def.face.id), name: def.label, isFace: true, jawSplit: 0.6 };
    }
    if (key === 'regulatory_warship') {
      // The warship is a ship — but she has a captain, and
      // since round 27 he has a face (his character sheet).
      // The ship herself is the fallback until it loads.
      const captain = this.assets.getImage('portraits', 'regulatory_warship_face');
      if (captain) return { image: captain, name: 'REGULATORY WARSHIP', isFace: true, jawSplit: 0.6 };
      return { image: this.assets.getImage('bosses', 'regulatory_warship'), name: 'REGULATORY WARSHIP', isFace: false, jawSplit: 0 };
    }
    if (!def) return null;
    return { image: this.assets.getImage(def.sprite.category, def.sprite.id), name: def.label, isFace: false, jawSplit: 0 };
  }

  /** A face in a circle that talks (round 25, Michael's
   *  rule): the jaw works and the head bobs at a speech
   *  cadence driven by talkT — a clock that advances only
   *  while the speaker's voice is actually playing. When
   *  the voice stops, talkT stops, and the face freezes
   *  exactly where it was. The jaw is the lower face
   *  stretched down a few pixels from a split just under
   *  the mouth; pivoting at the split hides the seam. */
  private drawTalkingFace(image: HTMLImageElement, cx: number, cy: number, radius: number, talkT: number, ringColor: string, jawSplit: number): void {
    const ctx = this.ctx;
    const bob = (Math.sin(talkT * 24) * 1.5 + Math.sin(talkT * 37 + 1.3) * 0.9) * (radius / 38);
    const jaw = Math.max(0, Math.sin(talkT * 13) * 0.6 + Math.sin(talkT * 29) * 0.4) * Math.min(4, radius * 0.11);
    const y = cy + bob;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,8,10,0.92)';
    ctx.fill();
    if (image.complete && image.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, y, radius, 0, Math.PI * 2);
      ctx.clip();
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      const sx = (image.naturalWidth - side) / 2;
      const sy = (image.naturalHeight - side) / 2;
      const splitSrc = side * jawSplit;
      const splitDest = radius * 2 * jawSplit;
      // Upper face: fixed. Lower face: stretched down by
      // the jaw amount, pivoting at the split.
      ctx.drawImage(image, sx, sy, side, splitSrc, cx - radius, y - radius, radius * 2, splitDest);
      ctx.drawImage(image, sx, sy + splitSrc, side, side - splitSrc, cx - radius, y - radius + splitDest, radius * 2, radius * 2 - splitDest + jaw);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(cx, y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  /** The boss's talking head (round 24, Michael's call): a
   *  little head at the very top of the screen, in a loop —
   *  bobbing and breathing at a speech cadence while his voice
   *  plays, the way an avatar loop talks. In a talk scene it
   *  sits big at top-center; mid-fight it tucks under the STAR
   *  MAP corner, clear of his health bar. Name only — his
   *  words are never written on the screen. */
  private drawBossTalkHead(big: boolean, t: number): void {
    const face = this.bossTalkFace();
    if (!face) return;
    const ctx = this.ctx;
    const radius = big ? 38 : 24;
    const cx = big ? this.w / 2 : this.w - 42;
    const cy = big ? 74 : 88;
    if (face.isFace && face.image) {
      // A real face talks the round-25 way: jaw and bob off
      // the talk clock (frozen when his voice stops), the
      // red halo breathing with it, his name under the
      // circle — never his words.
      const pulse = 0.62 + 0.38 * Math.sin(t * 9);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,40,40,${(0.14 * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.restore();
      this.drawTalkingFace(face.image, cx, cy, radius, t, '#ff5252', face.jawSplit);
      ctx.save();
      ctx.fillStyle = '#ff5252';
      ctx.font = `800 ${big ? 11 : 9}px ui-sans-serif,system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(face.name, cx, cy + radius + (big ? 16 : 13));
      ctx.restore();
      return;
    }
    // Ship art (a boss whose face is not drawn yet): the
    // round-24 hover — bobbing and breathing at a speech
    // cadence, two uneven rhythms layered so it does not
    // tick like a metronome.
    const bob = Math.sin(t * 24) * 1.5 + Math.sin(t * 37 + 1.3) * 0.9;
    const squash = 1 + Math.sin(t * 29 + 0.6) * 0.028;
    const ringPulse = 0.62 + 0.38 * Math.sin(t * 9);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy + bob, radius + 5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,40,40,${(0.14 * ringPulse).toFixed(3)})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + bob, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,4,4,0.9)';
    ctx.fill();
    if (face.image && face.image.complete && face.image.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + bob, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(cx, cy + bob);
      ctx.scale(1, squash);
      const side = Math.min(face.image.naturalWidth, face.image.naturalHeight);
      const sx = (face.image.naturalWidth - side) / 2;
      const sy = (face.image.naturalHeight - side) / 2;
      ctx.drawImage(face.image, sx, sy, side, side, -radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    } else {
      ctx.fillStyle = '#ff5252';
      ctx.font = `800 ${Math.round(radius)}px ui-sans-serif,system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(face.name.charAt(0), cx, cy + bob + 1);
    }
    ctx.beginPath();
    ctx.arc(cx, cy + bob, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,82,82,${ringPulse.toFixed(3)})`;
    ctx.lineWidth = big ? 3 : 2;
    ctx.stroke();
    ctx.fillStyle = '#ff5252';
    ctx.font = `800 ${big ? 11 : 9}px ui-sans-serif,system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(face.name, cx, cy + bob + radius + (big ? 16 : 13));
    ctx.restore();
  }

  private drawTalkScene(): void {
    const scene = this.talkScene;
    if (!scene) return;
    const line = scene.lines[scene.index];
    if (!line) return;
    const ctx = this.ctx;
    const colors: Record<string, string> = { wingman: '#00ff00', xrpman: '#ffd75e', boss: '#ff5252' };
    const color = colors[line.speaker] ?? '#ffffff';
    let name = 'RCK';
    let image: HTMLImageElement | undefined = this.talkAvatars.wingman;
    if (line.speaker === 'xrpman') { name = 'XRPMAN'; image = this.talkAvatars.xrpman; }
    if (line.speaker === 'boss') {
      if (scene.bossKey === 'regulatory_warship') {
        // The warship is not in the guardian registry (bossDef
        // would fall back to Gary) — it carries its own name
        // and its own art.
        name = 'REGULATORY WARSHIP';
        image = this.assets.getImage('bosses', 'regulatory_warship');
      } else {
        const def = scene.bossKey ? this.bossDef(scene.bossKey) : null;
        name = def?.label ?? 'THE ENEMY';
        image = def ? this.assets.getImage(def.sprite.category, def.sprite.id) : undefined;
      }
    }
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, this.w, this.h);
    // The bad guy never gets a dialogue box (round 24,
    // Michael's call): when the boss speaks, his head pops up
    // at the top of the screen, animated talking, and his
    // words are heard, never written out. The heroes keep
    // their panel below.
    if (line.speaker === 'boss') {
      this.drawBossTalkHead(true, scene.talkClock);
      const pulse = 0.55 + 0.45 * Math.sin(scene.clock * 5);
      ctx.fillStyle = `rgba(242,255,245,${pulse.toFixed(2)})`;
      ctx.font = '800 11px ui-sans-serif,system-ui';
      ctx.textAlign = 'right';
      ctx.fillText('▼ TAP', this.w - 26, this.h - 24);
      ctx.restore();
      return;
    }
    const panelH = Math.min(148, Math.max(104, this.h * 0.3));
    const panelY = this.h - panelH - 14;
    const panelX = 14;
    const panelW = this.w - 28;
    ctx.fillStyle = 'rgba(3,10,5,0.94)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 14);
    ctx.fill();
    ctx.stroke();
    // The face: a circle portrait that TALKS while its
    // owner's voice plays and freezes when the voice stops
    // (round 25) — RCK and XRPMan get the same treatment
    // as the boss.
    const radius = Math.min(36, panelH / 2 - 14);
    const cx = panelX + radius + 16;
    const cy = panelY + panelH / 2;
    if (image && image.complete && image.naturalWidth > 0) {
      this.drawTalkingFace(image, cx, cy, radius, scene.talkClock, color, line.speaker === 'xrpman' ? 0.66 : 0.64);
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fill();
      ctx.fillStyle = color;
      ctx.font = `800 ${Math.round(radius)}px ui-sans-serif,system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name.charAt(0), cx, cy + 1);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // Name and the line being read.
    const textX = cx + radius + 14;
    const textW = panelX + panelW - textX - 14;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.font = '800 13px ui-sans-serif,system-ui';
    ctx.fillText(name, textX, panelY + 24);
    ctx.fillStyle = '#f2fff5';
    ctx.font = '15px ui-sans-serif,system-ui';
    const words = line.text.split(' ');
    const wrapped: string[] = [];
    let current = '';
    for (const word of words) {
      const trial = current ? `${current} ${word}` : word;
      if (ctx.measureText(trial).width > textW && current) { wrapped.push(current); current = word; }
      else current = trial;
    }
    if (current) wrapped.push(current);
    wrapped.slice(0, 4).forEach((text, i) => ctx.fillText(text, textX, panelY + 48 + i * 20));
    // The way forward: it reads itself, and a tap turns the page.
    const pulse = 0.55 + 0.45 * Math.sin(scene.clock * 5);
    ctx.fillStyle = `rgba(242,255,245,${pulse.toFixed(2)})`;
    ctx.font = '800 11px ui-sans-serif,system-ui';
    ctx.textAlign = 'right';
    ctx.fillText('▼ TAP', panelX + panelW - 12, panelY + panelH - 10);
    ctx.restore();
  }

  private drawPlayer(): void {
    const def = this.playerDef();
    const size = Math.max(def.draw.w, def.draw.h);
    this.drawRimGlow(this.player.x, this.player.y, size, def.accent);
    const drawn = this.drawFacing(def.sprite, this.player.x, this.player.y, def.draw.w, def.draw.h, this.playerFacing);
    if (!drawn) {
      this.ctx.save();
      this.ctx.translate(this.player.x, this.player.y);
      this.ctx.rotate(this.playerFacing + Math.PI / 2);
      this.ctx.strokeStyle = def.accent;
      this.ctx.fillStyle = 'rgba(0,255,128,0.15)';
      this.ctx.beginPath();
      this.ctx.moveTo(0, -24);
      this.ctx.lineTo(18, 18);
      this.ctx.lineTo(0, 10);
      this.ctx.lineTo(-18, 18);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.restore();
    }
    // The ring that used to live here was unconditional and took the hull's
    // accent, so it was on when there was no shield to show and green only if
    // you happened to be flying the default ship. It is the shield now, in the
    // one colour, and only when there is one.
    if (this.shield > 0) {
      this.drawShieldField(
        this.player.x,
        this.player.y,
        size * SHIELD_RING_SCALE,
        PLAYER_SHIELD_COLOR,
        this.shield / Math.max(1, this.shieldMax),
      );
    }
  }

  /**
   * The mini-destroyer treatment.
   *
   * `enemies/whale_scout` is a near-duplicate of `enemies/fast_scout`: the same
   * swept hull, the same green-and-red panelling, differing mainly in width.
   * Rendered at 46px next to a 20px light that reads as "the same ship, but
   * bigger", which is not a class -- it is a zoom.
   *
   * So the heavy's silhouette is authored here rather than waiting on art: a
   * blunt armour shoulder line across the hull and four gun hardpoints at the
   * corners, which is the shape a destroyer has and a fighter does not.
   * Outline only -- nothing is filled over the hull, so the sprite underneath
   * stays the thing you are shooting at.
   *
   * Reversible: when a distinct Whale hull arrives (requested through the
   * asset channel), drop this and the class keeps working on size alone.
   */
  private drawHeavyHull(drone: EnemyActor, def: EnemyDef): void {
    const c = this.ctx;
    const w = def.draw.w;
    const h = def.draw.h;
    c.save();
    c.translate(drone.x, drone.y);
    c.strokeStyle = def.accent;
    c.globalAlpha = 0.85;
    c.lineWidth = 2;
    // The shoulder: a wide flat prow, the read that says "this one is armoured".
    c.beginPath();
    c.moveTo(-w * 0.46, -h * 0.06);
    c.lineTo(-w * 0.3, -h * 0.3);
    c.lineTo(w * 0.3, -h * 0.3);
    c.lineTo(w * 0.46, -h * 0.06);
    c.stroke();
    // Four hardpoints, because a destroyer's guns are where you can see them.
    c.lineWidth = 3;
    for (const [hx, hy] of [[-0.42, -0.02], [0.42, -0.02], [-0.3, 0.28], [0.3, 0.28]]) {
      c.beginPath();
      c.moveTo(w * hx, h * hy);
      c.lineTo(w * hx, h * (hy - 0.16));
      c.stroke();
    }
    c.restore();
  }

  private drawDrone(drone: EnemyActor): void {
    const def = this.enemyDef(drone.enemyKey);
    this.drawRimGlow(drone.x, drone.y, Math.max(def.draw.w, def.draw.h), def.accent);
    const image = this.assets.getImage(def.sprite.category, def.sprite.id);
    const drawn = image
      ? drawBrightEnemy(this.ctx, image, drone.x, drone.y, def.draw.w, def.draw.h)
      : this.drawCentered(def.sprite, drone.x, drone.y, def.draw.w, def.draw.h);
    // Identification ring only; it adds no shield health or collision area.
    this.ctx.save();
    this.ctx.strokeStyle = '#ff3355';
    this.ctx.globalAlpha = 0.62;
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    this.ctx.ellipse(drone.x, drone.y, def.draw.w * 0.62, def.draw.h * 0.62, 0, 0, Math.PI * 2);
    this.ctx.stroke();
    this.ctx.restore();
    const width = Math.max(22, def.draw.w);
    bar(this.ctx, clamp(drone.x - width / 2, 2, this.w - width - 2),
      Math.max(4, drone.y - def.draw.h * 0.62 - 8), width, 4,
      (drone.hp ?? 0) / Math.max(1, drone.maxHp), '#ff5555');
    if (def.hull === 'heavy') this.drawHeavyHull(drone, def);
    if (!drawn) {
      this.ctx.save();
      this.ctx.translate(drone.x, drone.y);
      this.ctx.strokeStyle = def.accent;
      this.ctx.fillStyle = 'rgba(255,51,85,0.15)';
      this.ctx.beginPath();
      this.ctx.moveTo(0, 18);
      this.ctx.lineTo(18, -10);
      this.ctx.lineTo(0, -18);
      this.ctx.lineTo(-18, -10);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.restore();
    }

    // An escort is the only enemy carrying a shield, and it is carrying the
    // BOSS's -- so it gets the outline while the screen is up. That is worth
    // showing: it names the four ships you have to clear, instead of leaving
    // the player to work out which drones the bubble is counting.
    if (drone.escort && this.bossShielded()) {
      this.drawShieldField(
        drone.x,
        drone.y,
        Math.max(def.draw.w, def.draw.h) * SHIELD_RING_SCALE,
        ENEMY_SHIELD_COLOR,
        1,
      );
    }
  }

  /** The solid lance beam: a glowing sheath with a bright core,
   * drawn from the nose to whatever it is melting (or off the
   * top of the world when the column is clear). */
  private drawPulseBeam(): void {
    const beam = this.pulseBeam;
    if (!beam || this.mode !== 'play') return;
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = '#00ff00';
    ctx.shadowColor = '#00ff00';
    ctx.shadowBlur = 16;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 7 + Math.random() * 1.5;
    line(ctx, beam.x1, beam.y1, beam.x2, beam.y2);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#efffef';
    ctx.lineWidth = 2.5;
    line(ctx, beam.x1, beam.y1, beam.x2, beam.y2);
    if (beam.hit) {
      ctx.fillStyle = '#efffef';
      ctx.beginPath();
      ctx.arc(beam.x2, beam.y2, 5 + Math.random() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawWeaponEffects():void {
    const ctx=this.ctx;ctx.save();ctx.strokeStyle='#00ff00';ctx.shadowColor='#00ff00';ctx.shadowBlur=10;ctx.lineWidth=2;
    for(const effect of this.weaponEffects){
      ctx.globalAlpha=Math.min(1,effect.life/.1);
      if(effect.endX!==undefined&&effect.endY!==undefined){
        const midX=(effect.x+effect.endX)/2,midY=(effect.y+effect.endY)/2;
        ctx.beginPath();ctx.moveTo(effect.x,effect.y);ctx.lineTo(midX-4,midY-5);ctx.lineTo(midX+4,midY+5);ctx.lineTo(effect.endX,effect.endY);ctx.stroke();
      }else{ctx.beginPath();ctx.arc(effect.x,effect.y,effect.radius*(1-effect.life/.25),0,Math.PI*2);ctx.stroke();}
    }
    ctx.restore();
  }

  private drawBolt(bolt: ProjectileActor): void {
    if(bolt.weapon){
      const ctx=this.ctx,family=bolt.weapon.family,angle=Math.atan2(bolt.vy,bolt.vx);
      ctx.save();ctx.translate(bolt.x,bolt.y);ctx.rotate(angle);ctx.strokeStyle='#00ff00';ctx.fillStyle='#00ff00';ctx.shadowColor='#00ff00';ctx.shadowBlur=8;
      if('laserPulse' in bolt.weapon&&bolt.weapon.laserPulse){
        ctx.strokeStyle='#00ff00';ctx.lineWidth=6;line(ctx,-52,0,13,0);ctx.strokeStyle='#efffef';ctx.lineWidth=2;line(ctx,-48,0,13,0);
      }else if(family==='rocket'){
        ctx.fillStyle='#14251b';ctx.strokeStyle='#00ff00';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(11,0);ctx.lineTo(1,-4);ctx.lineTo(-8,-4);ctx.lineTo(-6,0);ctx.lineTo(-8,4);ctx.lineTo(1,4);ctx.closePath();ctx.fill();ctx.stroke();ctx.lineWidth=3;line(ctx,-8,0,-24,0);
      }else if(family==='plasma'){
        ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,12,7,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ddffdd';ctx.beginPath();ctx.ellipse(0,0,7,3,0,0,Math.PI*2);ctx.fill();
      }else if(family==='ledger'){
        ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-20,0);ctx.lineTo(-9,-4);ctx.lineTo(-6,3);ctx.lineTo(8,-2);ctx.lineTo(16,0);ctx.stroke();
      }else{
        ctx.lineWidth=family==='pulse'?5:2;line(ctx,-(family==='pulse'?23:10),0,9,0);ctx.strokeStyle='#eaffea';ctx.lineWidth=1;line(ctx,-12,0,9,0);
      }
      ctx.restore();return;
    }
    const projectile = this.projectileDef(bolt.projectileKey);
    // Bolts fly in any direction now that a duel rotates the volley, and the
    // Lance round is a long beam with an obvious nose, so draw along the
    // heading rather than always pointing up.
    const facing = Math.atan2(bolt.vy, bolt.vx);
    if (this.drawFacing(projectile.sprite, bolt.x, bolt.y, projectile.draw.w, projectile.draw.h, facing)) return;
    this.ctx.strokeStyle = '#00ff00';
    this.ctx.lineWidth = 3;
    line(this.ctx, bolt.x - bolt.vx * 0.012, bolt.y - bolt.vy * 0.012, bolt.x + bolt.vx * 0.012, bolt.y + bolt.vy * 0.012);
  }

  private drawGroundInfrastructure():void {
    const ctx=this.ctx;ctx.save();
    // The scrolling side conduits that used to run down Ledger
    // City and the outpost are gone (round 23, Michael's play
    // shots): long bracket lines with square nodes at both screen
    // edges, red before restoration and green after — on a phone
    // they read as stray line drawings floating over the city,
    // not as anything in the world. Same call as the green plus
    // below: the restoration state still tracks; it just isn't
    // painted as line art over the streets.
    // Restored ground used to be marked with a big green plus here.
    // Michael (2026-11-30, Ryan's iPad shot): get rid of the green
    // plus — it read as a stray UI cross floating over the city.
    // The restoration state still tracks; it just isn't painted.
    ctx.shadowBlur=0;
    for(const hazard of this.hazards){
      const state=hazard.ground;if(!state||!groundVisible(hazard,this.h))continue;
      const relay=linkedRelay(hazard,this.hazards);
      if(relay){
        ctx.strokeStyle='#ff3030';ctx.lineWidth=2;ctx.setLineDash([5,5]);line(ctx,relay.x,relay.y,hazard.x,hazard.y);ctx.setLineDash([]);
        ctx.beginPath();ctx.ellipse(hazard.x,hazard.y,hazard.w*.8,hazard.h*.8,0,0,Math.PI*2);ctx.stroke();
      }
      if(state.phase==='tell'||state.phase==='active'){
        const beam=groundBeam(hazard,this.w,this.h);
        ctx.strokeStyle=state.phase==='active'?'#ff3030':'rgba(255,48,48,.7)';ctx.lineWidth=state.phase==='active'?16:2;
        ctx.setLineDash(state.phase==='tell'?[9,7]:[]);
        if(state.role==='laser')line(ctx,beam.x,beam.y,beam.x2,beam.y2);
        else line(ctx,beam.x,beam.y,beam.x+Math.cos(state.angle)*40,beam.y+Math.sin(state.angle)*40);
        ctx.setLineDash([]);
        if(state.phase==='active'){ctx.strokeStyle='#ffd4d4';ctx.lineWidth=3;line(ctx,beam.x,beam.y,beam.x2,beam.y2);}
      }
    }
    if(this.hazards.some(h=>h.ground?.role==='jammer'&&(h.hp??0)>0&&groundVisible(h,this.h))){
      ctx.fillStyle='#210b13';ctx.fillRect(this.w/2-110,92,220,21);ctx.fillStyle='#ff3030';ctx.textAlign='center';ctx.font='800 10px ui-sans-serif,system-ui';ctx.fillText('NAV SIGNAL JAMMED · DESTROY SOURCE',this.w/2,106,214);
    }
    ctx.restore();
  }

  private drawHazard(hazard: HazardActor): void {
    const def = this.hazardDef(hazard.hazardKey);
    const ground=hazard.ground,art=ground?GROUND_ART[ground.role]:undefined;
    const image=art?this.assets.getImage('hazards',art.id):null;
    let drawn=false;
    if(ground?.role==='beacon'){
      // The heal pickup is drawn as a red-cross package in the
      // overlay pass below (Michael, 2026-11-30) — no base sprite.
      drawn=true;
    }else if(art&&image){
      const angle=ground!.phase==='tell'||ground!.phase==='active'?ground!.angle:Math.atan2(this.player.y-hazard.y,this.player.x-hazard.x);
      this.ctx.save();this.ctx.translate(hazard.x,hazard.y);if(art.rotate)this.ctx.rotate(angle+Math.PI/2);
      this.ctx.drawImage(image,-art.size/2,-art.size*art.pivotY,art.size,art.size);this.ctx.restore();drawn=true;
    }else drawn=this.drawCentered(def.sprite, hazard.x, hazard.y, def.draw.w, def.draw.h);

    if (!drawn) {
      const aim = Math.atan2(this.player.y - hazard.y, this.player.x - hazard.x);
      this.ctx.save();
      this.ctx.translate(hazard.x, hazard.y);
      this.ctx.fillStyle = 'rgba(25,10,5,0.88)';
      this.ctx.strokeStyle = def.accent;
      this.ctx.lineWidth = 2;
      this.ctx.fillRect(-18, -18, 36, 36);
      this.ctx.strokeRect(-18, -18, 36, 36);
      if (def.fires) {
        this.ctx.rotate(aim);
        this.ctx.fillStyle = def.accent;
        this.ctx.fillRect(0, -3, 24, 6);
      }
      this.ctx.restore();
    }

    if(ground){
      this.ctx.save();this.ctx.translate(hazard.x,hazard.y);this.ctx.strokeStyle=friendlyGround(hazard)?'#00ff00':'#ff3030';this.ctx.lineWidth=3;
      if(!image&&['turret','cannon','laser','plasma','missile'].includes(ground.role)){
        const angle=ground.phase==='tell'||ground.phase==='active'?ground.angle:Math.atan2(this.player.y-hazard.y,this.player.x-hazard.x);
        line(this.ctx,0,0,Math.cos(angle)*22,Math.sin(angle)*22);
      }else if(ground.role==='beacon'){
        // A red-cross package (Michael, 2026-11-30): a pale medkit
        // case with a bold red cross, ringed in soft red so it reads
        // as the heal pickup from across the screen.
        const pulse=30+Math.sin(performance.now()/300)*2;
        this.ctx.strokeStyle='#ff4040';this.ctx.shadowColor='#ff2020';this.ctx.shadowBlur=12;
        this.ctx.beginPath();this.ctx.arc(0,0,pulse,0,Math.PI*2);this.ctx.stroke();
        this.ctx.shadowBlur=0;
        this.ctx.fillStyle='#e9edf0';this.ctx.strokeStyle='#ff2020';this.ctx.lineWidth=3;
        this.ctx.fillRect(-21,-17,42,34);this.ctx.strokeRect(-21,-17,42,34);
        this.ctx.fillStyle='#8a939c';this.ctx.fillRect(-8,-22,16,6);
        this.ctx.fillStyle='#ff2020';
        this.ctx.fillRect(-4,-11,8,22);this.ctx.fillRect(-11,-4,22,8);
      }else if(ground.role==='jammer'){
        for(const r of [18,28]){this.ctx.beginPath();this.ctx.arc(0,-10,r,Math.PI*1.1,Math.PI*1.9);this.ctx.stroke();}
      }
      this.ctx.restore();
      if(groundVisible(hazard,this.h)&&ground.role==='beacon'){
        const text=GROUND_LABEL[ground.role],width=Math.min(this.w-16,text.length*6.2+12),x=clamp(hazard.x-width/2,8,this.w-width-8),y=hazard.y+def.draw.h/2+9;
        this.ctx.save();this.ctx.fillStyle='#061018';this.ctx.fillRect(x,y-10,width,16);this.ctx.fillStyle=ground.role==='beacon'?'#ff6b6b':friendlyGround(hazard)?'#00ff00':'#ff5555';this.ctx.textAlign='center';this.ctx.font='800 10px ui-sans-serif,system-ui';this.ctx.fillText(text,x+width/2,y+2,width-8);this.ctx.restore();
      }
    }
    if(!friendlyGround(hazard))bar(this.ctx, hazard.x - 20, hazard.y - def.draw.h / 2 - 8, 40, 4, (hazard.hp ?? 0) / def.hp, def.accent);
  }

  private drawHostileShot(shot: HostileProjectile): void {
    if (shot.weaponVisual) {
      drawEnemyWeapon(this.ctx, shot.weaponVisual, shot.x, shot.y,
        Math.atan2(shot.vy, shot.vx), shot.size ?? 8);
      return;
    }
    if(shot.groundGroup&&(shot.size??0)>=19){
      this.ctx.save();this.ctx.strokeStyle='#ff3030';this.ctx.fillStyle=shot.damage>1?'#ffd0c7':'#ff3030';this.ctx.lineWidth=3;this.ctx.shadowColor='#ff3030';this.ctx.shadowBlur=9;
      this.ctx.beginPath();this.ctx.arc(shot.x,shot.y,(shot.size??19)/2,0,Math.PI*2);this.ctx.fill();this.ctx.stroke();this.ctx.restore();return;
    }
    const projectile = this.projectileDef(shot.projectileKey);
    const image = this.assets.getImage(projectile.sprite.category, projectile.sprite.id);
    if (image) {
      this.ctx.save();
      this.ctx.translate(shot.x, shot.y);
      this.ctx.rotate(Math.atan2(shot.vy, shot.vx) + Math.PI / 2);
      this.ctx.drawImage(image, -projectile.draw.w / 2, -projectile.draw.h / 2, projectile.draw.w, projectile.draw.h);
      this.ctx.restore();
      return;
    }
    this.ctx.save();
    this.ctx.strokeStyle = shot.color;
    this.ctx.shadowColor = shot.color;
    this.ctx.shadowBlur = 8;
    this.ctx.lineWidth = 4;
    line(this.ctx, shot.x - shot.vx * 0.025, shot.y - shot.vy * 0.025, shot.x, shot.y);
    this.ctx.restore();
  }

  /**
   * Draws the tell, so the script can actually be read.
   *
   * A telegraph the player cannot see is just a delay. Each move paints the
   * shape of what is coming, in the space where it will land, filling up over
   * the wind-up so the timing is legible too. The recovery paints the opposite
   * signal -- the boss glows open, because that is when hitting it counts.
   */
  private drawBossTell(boss: BossActor, phase: BossPhaseDef, script: readonly BossAttackKey[]): void {
    const key = this.bossAttack(boss, script);
    const timing = BOSS_ATTACKS[key];
    const c = this.ctx;

    if (boss.attackState === 'recover') {
      const t = clamp(boss.attackClock / Math.max(0.01, timing.recover), 0, 1);
      c.save();
      c.globalAlpha = 0.3 + 0.35 * t;
      c.strokeStyle = '#00ff00';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(boss.x, boss.y, Math.max(boss.w, boss.h) * 0.72, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 0.85;
      c.fillStyle = '#00ff00';
      c.textAlign = 'center';
      c.font = '900 10px ui-sans-serif, system-ui';
      c.fillText('OPEN', boss.x, boss.y - Math.max(boss.w, boss.h) * 0.72 - 6);
      c.restore();
      return;
    }

    if (boss.attackState !== 'telegraph') return;
    // 0 at the start of the wind-up, 1 the instant it fires.
    const charge = 1 - clamp(boss.attackClock / Math.max(0.01, timing.telegraph), 0, 1);

    c.save();
    c.strokeStyle = phase.accent;
    c.fillStyle = phase.accent;
    c.lineWidth = 2;
    c.globalAlpha = 0.35 + 0.45 * charge;

    if (key === 'fog_wall') {
      // Paint the curtain, and leave the gap unpainted. Stand in the gap.
      const gapIndex = Math.round(((boss.attackAim - 40) / Math.max(1, this.w - 80)) * (FOG_WALL_SHOTS - 1));
      for (let i = 0; i < FOG_WALL_SHOTS; i += 1) {
        if (Math.abs(i - gapIndex) < FOG_WALL_GAP / 2 + 0.5) continue;
        const x = 40 + (i / (FOG_WALL_SHOTS - 1)) * (this.w - 80);
        c.fillRect(x - 3, boss.y + boss.h * 0.35, 6, 10 + 26 * charge);
      }
    } else if (key === 'charge') {
      // The column it is about to dive down.
      c.globalAlpha = 0.16 + 0.24 * charge;
      c.fillRect(boss.attackAim - 26, boss.y, 52, this.h - boss.y);
      c.globalAlpha = 0.6 + 0.4 * charge;
      c.beginPath();
      c.moveTo(boss.attackAim - 13, boss.y + 34);
      c.lineTo(boss.attackAim + 13, boss.y + 34);
      c.lineTo(boss.attackAim, boss.y + 52);
      c.closePath();
      c.fill();
    } else if (key === 'radial') {
      c.beginPath();
      c.arc(boss.x, boss.y, 26 + 54 * charge, 0, Math.PI * 2);
      c.stroke();
    } else if (key === 'sweep_beam') {
      const swing = Math.sin(boss.age * 3.1) * 0.7 + Math.PI / 2;
      c.globalAlpha = 0.28 + 0.4 * charge;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(boss.x, boss.y);
      c.lineTo(boss.x + Math.cos(swing) * this.h, boss.y + Math.sin(swing) * this.h);
      c.stroke();
    } else {
      // An aimed volley: a short lead line down the firing angle.
      const angle = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(boss.x, boss.y);
      c.lineTo(boss.x + Math.cos(angle) * (40 + 70 * charge), boss.y + Math.sin(angle) * (40 + 70 * charge));
      c.stroke();
    }

    c.globalAlpha = 0.9;
    c.fillStyle = phase.accent;
    c.textAlign = 'center';
    c.font = '900 9px ui-sans-serif, system-ui';
    c.fillText(timing.label, boss.x, boss.y - Math.max(boss.w, boss.h) * 0.6);
    c.restore();
  }

  /**
   * The escort shield.
   *
   * A boss that simply stops taking damage looks broken, so the shield has to
   * be visible and the count has to say what to shoot instead. What it must
   * NOT do is hide the boss: it was a #36a3ff disc filled at 0.34-0.50 across
   * 0.86x the largest boss on the field, which is most of the screen during
   * the phase where reading the attack tell matters most. It is the same
   * outline every shield uses now, in the enemy colour -- and blue is the
   * player's own HUD shield bar, which was a second reason it read wrong.
   */
  private drawBossShield(boss: BossActor): void {
    const remaining = this.drones.filter((drone) => drone.escort && drone.stance !== 'fleeing').length;
    // Sized off the DRAWN silhouette, not the hitbox. `boss.w/h` is the
    // collision box, which after scaling is about a quarter smaller than the
    // art: Gary Fog collides at 59x54 and draws at 76x81. The old 0.86x
    // hitbox radius does clear all four bosses as they are drawn today, but
    // only by coincidence -- it tracks a number the player cannot see. This
    // one tracks the one they can, so it keeps clearing the ship if either
    // is retuned.
    const def = this.bossDef(boss.bossKey);
    const radius = Math.max(def.draw.w, def.draw.h) * SHIELD_RING_SCALE;
    this.drawShieldField(boss.x, boss.y, radius, ENEMY_SHIELD_COLOR, 1);
    const c = this.ctx;
    c.save();
    c.fillStyle = '#d8ffe8';
    c.textAlign = 'center';
    c.font = '900 10px ui-sans-serif, system-ui';
    // Above the field, but never up in the HUD strip and never down in the
    // bottom row of buttons -- both of which it landed in on the first try.
    c.fillText(
      `SHIELDED • CLEAR ${remaining} ESCORT${remaining === 1 ? '' : 'S'}`,
      clamp(boss.x, 74, this.w - 74),
      clamp(boss.y - radius - 8, 52, this.h - 58),
    );
    c.restore();
  }

  private drawBoss(boss: BossActor): void {
    const def = this.bossDef(boss.bossKey);
    const phase = def.phases[boss.phaseIndex];
    const script = phase.attacks ?? [];
    if (boss.state === 'fight' && script.length > 0 && !this.bossShielded()) {
      this.drawBossTell(boss, phase, script);
    }
    // The boss keeps its nose on the player too, so the duel reads as two
    // fighters circling rather than one thing shooting downwards.
    const facing = boss.state === 'fight' ? this.bossFacing : Math.PI / 2;
    const drawn = this.drawFacing(def.sprite, boss.x, boss.y, def.draw.w, def.draw.h, facing);
    if (!drawn) {
      this.ctx.save();
      this.ctx.translate(boss.x, boss.y);
      this.ctx.rotate(facing - Math.PI / 2 + Math.sin(Math.max(0, boss.age) * 1.4) * 0.06);
      this.ctx.fillStyle = 'rgba(5,8,18,0.92)';
      this.ctx.strokeStyle = phase.accent;
      this.ctx.lineWidth = 4;
      this.ctx.beginPath();
      this.ctx.moveTo(0, 62);
      this.ctx.lineTo(64, 18);
      this.ctx.lineTo(48, -52);
      this.ctx.lineTo(0, -68);
      this.ctx.lineTo(-48, -52);
      this.ctx.lineTo(-64, 18);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.fillStyle = `${phase.accent}55`;
      this.ctx.fillRect(-34, -24, 68, 45);
      this.ctx.strokeRect(-34, -24, 68, 45);
      this.ctx.restore();
    }

    this.ctx.save();
    this.ctx.strokeStyle = phase.accent;
    this.ctx.globalAlpha = 0.5 + Math.sin(this.clock * 5) * 0.2;
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.arc(boss.x, boss.y, Math.max(def.draw.w, def.draw.h) * 0.48, 0, Math.PI * 2);
    this.ctx.stroke();
    this.ctx.restore();

    if (boss.state === 'intro') {
      this.ctx.textAlign = 'center';
      this.ctx.fillStyle = phase.accent;
      this.ctx.font = '700 12px ui-sans-serif, system-ui';
      this.ctx.fillText(boss.age < 0 ? 'GUARDIAN SIGNAL' : 'WARNING', this.w / 2, this.h * 0.52 - 17);
      this.ctx.font = '800 20px ui-sans-serif, system-ui';
      this.ctx.fillText(def.label, this.w / 2, this.h * 0.52 + 9, this.w - 36);
    }
  }

  private drawRegulatoryWarship(): void {
    const warship = this.warship;
    if (!warship) return;
    const disabled = warship.state === 'disabled';
    this.ctx.save();
    if (disabled) this.ctx.globalAlpha = 0.78;
    this.drawCentered(REGULATORY_WARSHIP.sprite, warship.x, warship.y, REGULATORY_WARSHIP.draw.w, REGULATORY_WARSHIP.draw.h);
    this.ctx.restore();

    if (warship.state === 'intro') {
      this.ctx.textAlign = 'center';
      this.ctx.fillStyle = '#ff8a3d';
      this.ctx.font = '900 18px ui-sans-serif, system-ui';
      this.ctx.fillText('CAPITAL SHIP INBOUND', this.w / 2, this.h * 0.51);
      return;
    }

    for (const system of this.warshipDirector.allSystems) {
      const center = this.warshipSystemCenter(system);
      if (system.destroyed) {
        this.ctx.strokeStyle = 'rgba(255,51,85,0.7)';
        this.ctx.lineWidth = 3;
        line(this.ctx, center.x - 8, center.y - 8, center.x + 8, center.y + 8);
        line(this.ctx, center.x + 8, center.y - 8, center.x - 8, center.y + 8);
        continue;
      }
      if (!system.exposed) continue;
      const pulse = 0.55 + Math.sin(this.clock * 7) * 0.25;
      this.ctx.save();
      this.ctx.globalAlpha = pulse;
      this.ctx.strokeStyle = '#ffd24a';
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(center.x - system.w / 2, center.y - system.h / 2, system.w, system.h);
      this.ctx.restore();
      bar(this.ctx, center.x - 18, center.y + system.h / 2 + 4, 36, 4, system.remainingHp / system.hp, '#ffd24a');
    }

    if (this.warshipDirector.phase === 'shield' && this.warshipDirector.targetableSystems.length === 0) {
      this.ctx.save();
      this.ctx.strokeStyle = 'rgba(54,163,255,0.7)';
      this.ctx.lineWidth = 5;
      this.ctx.beginPath();
      this.ctx.ellipse(warship.x, warship.y, 112, 96, 0, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.restore();
    }
  }

  /**
   * The homing rocket. Uses projectiles/seeker_missile when that art exists and
   * falls back to a procedural dart with a burning tail until it does -- the
   * same pattern as every other sprite here, so dropping the image into the
   * manifest is the whole integration.
   */
  private drawSeeker(seeker: SeekerActor): void {
    const def = this.projectileDef('seeker_missile');
    if (this.drawFacing(def.sprite, seeker.x, seeker.y, def.draw.w, def.draw.h, seeker.angle)) return;

    this.ctx.save();
    this.ctx.translate(seeker.x, seeker.y);
    this.ctx.rotate(seeker.angle + Math.PI / 2);
    const flicker = 0.6 + 0.4 * Math.sin(this.clock * 30 + seeker.age * 12);
    this.ctx.globalAlpha = flicker;
    this.ctx.fillStyle = '#00ff00';
    this.ctx.beginPath();
    this.ctx.moveTo(0, 14);
    this.ctx.lineTo(-4, 4);
    this.ctx.lineTo(4, 4);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.globalAlpha = 1;
    this.ctx.fillStyle = '#d8ffe8';
    this.ctx.beginPath();
    this.ctx.moveTo(0, -12);
    this.ctx.lineTo(5, 6);
    this.ctx.lineTo(-5, 6);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.strokeStyle = '#00ff00';
    this.ctx.lineWidth = 1.5;
    this.ctx.stroke();
    this.ctx.restore();
  }

  /**
   * Draws a pickup, and -- more importantly -- draws WHICH pickup it is.
   *
   * The four pickup sprites are all a green glyph inside the same blue ring.
   * Side by side at full size they are clearly different; in flight at 22px on
   * a phone they are the same object, so whatever you got felt like the wrong
   * thing was wired up. The art is unchanged; each drop now carries its own
   * coloured aura and a stamped tag, which is what actually gets read at speed.
   */
  private drawPickup(pickup: PickupActor): void {
    const def = this.pickupDef(pickup.pickupKey);
    if (!def) return;
    const pulse = 0.72 + 0.28 * Math.sin(this.clock * 6 + pickup.x * 0.05);
    const radius = Math.max(def.draw.w, def.draw.h) * 0.62;

    this.ctx.save();
    this.ctx.translate(pickup.x, pickup.y);
    this.ctx.globalAlpha = 0.9 * pulse;
    this.ctx.strokeStyle = def.tint;
    this.ctx.lineWidth = 2.4;
    this.ctx.beginPath();
    this.ctx.arc(0, 0, radius, 0, Math.PI * 2);
    this.ctx.stroke();
    this.ctx.globalAlpha = 0.16 * pulse;
    this.ctx.fillStyle = def.tint;
    this.ctx.fill();
    this.ctx.restore();

    const drawn = this.drawCentered(def.sprite, pickup.x, pickup.y, def.draw.w, def.draw.h);

    this.ctx.save();
    this.ctx.translate(pickup.x, pickup.y);
    if (!drawn) {
      // Sprite missing: the aura alone is not a shape, so keep a glyph.
      this.ctx.rotate(this.clock * 2.4);
      this.ctx.strokeStyle = def.tint;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(0, -radius * 0.6);
      this.ctx.lineTo(radius * 0.6, 0);
      this.ctx.lineTo(0, radius * 0.6);
      this.ctx.lineTo(-radius * 0.6, 0);
      this.ctx.closePath();
      this.ctx.stroke();
      this.ctx.rotate(-this.clock * 2.4);
    }
    this.ctx.font = '700 7px "Courier New", monospace';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.lineWidth = 2.5;
    this.ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    const tag=def.effect==='weapon_upgrade'&&this.campaignArmory?.state.level!==undefined?'WPN':def.tag;
    this.ctx.strokeText(tag, 0, radius + 8);
    this.ctx.fillStyle = def.tint;
    this.ctx.fillText(tag, 0, radius + 8);
    this.ctx.restore();
  }

  private drawRing(item: Actor): void {
    const maxLife = item.maxLife ?? BURST_LIFE;
    const alpha = Math.max(0, (item.life ?? 0) / maxLife);
    const radius = ((1 - alpha) * BURST_MAX_RADIUS + BURST_MIN_RADIUS) * (item.scale ?? 1);
    this.ctx.save();
    this.ctx.globalAlpha = Math.min(1, alpha);
    // Each burst plays its OWN animation: the sheet is stepped by this ring's
    // age, not the global clock, or every burst on screen would show the same
    // frame regardless of when it started.
    const age = maxLife - (item.life ?? 0);
    // Round 24: the explosion sheet is the kill. RCK's kills
    // play the green twin. The older spark/ring art stays as
    // fallback so a missing asset never blanks a kill.
    const sheet = item.rck ? EXPLOSION_RCK : EXPLOSION;
    const drawn = this.sprites.draw(sheet.sprite.category, sheet.sprite.id, item.x - radius, item.y - radius, radius * 2, radius * 2, age)
      || this.sprites.draw(HIT_SPARK.sprite.category, HIT_SPARK.sprite.id, item.x - radius, item.y - radius, radius * 2, radius * 2, age)
      || this.drawCentered(BURST_RING.sprite, item.x, item.y, radius * 2, radius * 2);
    this.ctx.restore();
    if (drawn) return;
    this.ctx.strokeStyle = `rgba(0,255,136,${alpha})`;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(item.x, item.y, radius, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  private drawDebris(): void {
    this.ctx.save();
    this.ctx.lineCap = 'round';
    for (const p of this.debris) {
      const a = Math.max(0, p.life / p.max);
      this.ctx.globalAlpha = a;
      this.ctx.strokeStyle = `hsl(${p.hue}, 100%, ${55 + a * 25}%)`;
      this.ctx.lineWidth = p.size * (0.4 + a * 0.6);
      line(this.ctx, p.x, p.y, p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    }
    this.ctx.globalAlpha = 1;
    this.ctx.restore();
  }

  /** Pulse reach: the Fog Breaker widens it, and so does every PULSE upgrade. */
  private pulseRadius(): number {
    const base = hasFogBreaker(this.progress) ? CLARITY_PULSE.radius * 1.25 : CLARITY_PULSE.radius;
    return base * this.pulsePower;
  }

  private drawPulse(): void {
    const alpha = Math.max(0, this.ringClock / (hasFogBreaker(this.progress) ? 0.55 : 0.35));
    const color = hasFogBreaker(this.progress) ? '54,163,255' : '0,255,136';
    const radius = this.pulseRadius();
    this.ctx.strokeStyle = `rgba(${color},${alpha})`;
    this.ctx.lineWidth = hasFogBreaker(this.progress) ? 6 : 4;
    this.ctx.beginPath();
    this.ctx.arc(this.player.x, this.player.y, (1 - alpha) * radius, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  /**
   * The level-up screen. Text and shape only: there is no upgrade artwork in
   * the repo yet (pickups/ holds three images and ui/, weapons/ and icons/ are
   * empty), so each card draws its own glyph rather than referencing art that
   * would show up as a missing asset.
   */
  /** The end-of-act grade card (round 7): one screen, four
   *  numbers and a letter — the reason to run the act again.
   *  Same visual family as the upgrade choice; dismisses on
   *  tap or when its clock runs out (handled in update and
   *  the tap handler). */
  private drawActGrade(): void {
    const g = this.actGrade;
    if (!g) return;
    this.ctx.save();
    this.ctx.fillStyle = 'rgba(2,6,11,0.78)';
    this.ctx.fillRect(0, 0, this.w, this.h);
    const pw = Math.min(this.w - 48, 300);
    const ph = 168;
    const px = (this.w - pw) / 2;
    const py = (this.h - ph) / 2;
    this.ctx.fillStyle = 'rgba(2,6,11,0.95)';
    this.ctx.strokeStyle = '#00ff00';
    this.ctx.lineWidth = 2;
    this.ctx.fillRect(px, py, pw, ph);
    this.ctx.strokeRect(px, py, pw, ph);
    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = 'rgba(216,255,232,0.66)';
    this.ctx.font = '700 10px ui-sans-serif, system-ui';
    this.ctx.fillText(g.title, this.w / 2, py + 26);
    this.ctx.fillStyle = '#00ff00';
    this.ctx.font = '900 54px ui-sans-serif, system-ui';
    this.ctx.fillText(g.grade, this.w / 2, py + 84);
    this.ctx.fillStyle = '#d8ffe8';
    this.ctx.font = '600 12px ui-sans-serif, system-ui';
    this.ctx.fillText(`KILLS ${g.kills} • BEST CHAIN x${g.bestMult} • HITS ${g.hits}`, this.w / 2, py + 116);
    if (g.wingmanLived !== null) {
      this.ctx.fillStyle = g.wingmanLived ? 'rgba(0,255,0,0.8)' : 'rgba(255,51,85,0.9)';
      this.ctx.font = '700 11px ui-sans-serif, system-ui';
      this.ctx.fillText(g.wingmanLived ? 'WINGMAN LIVED' : 'WINGMAN LOST', this.w / 2, py + 136);
    }
    this.ctx.fillStyle = 'rgba(216,255,232,0.4)';
    this.ctx.font = '600 9px ui-sans-serif, system-ui';
    this.ctx.fillText('TAP TO CONTINUE', this.w / 2, py + 156);
    this.ctx.restore();
  }

  private drawUpgradeChoice(): void {
    this.ctx.save();
    this.ctx.fillStyle = 'rgba(2,6,11,0.82)';
    this.ctx.fillRect(0, 0, this.w, this.h);

    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#00ff00';
    this.ctx.font = '900 15px ui-sans-serif, system-ui';
    // "RANK", to match the HUD and to stay out of the way of "Level 1".
    this.ctx.font = '900 19px ui-sans-serif, system-ui';
    this.ctx.fillText(`RANK ${this.xpLevel}`, this.w / 2, this.h * 0.16);
    this.ctx.fillStyle = 'rgba(216,255,232,0.66)';
    this.ctx.font = '700 9px ui-sans-serif, system-ui';
    const queued = this.pendingUpgrades > 1 ? ` • ${this.pendingUpgrades} TO SPEND` : '';
    this.ctx.fillText(`CHOOSE AN UPGRADE${queued}`, this.w / 2, this.h * 0.16 + 15);

    for (const card of this.upgradeCards()) {
      const info = this.upgradeInfo(card.kind);
      const open = this.upgradeAvailable(card.kind);
      const { x, y, w, h } = card.rect;
      // A finished track still shows -- the layout must not change shape as
      // the run fills up -- but it reads as spent and cannot be taken.
      this.ctx.globalAlpha = open ? 1 : 0.42;
      this.ctx.fillStyle = 'rgba(2,6,11,0.94)';
      this.ctx.strokeStyle = open ? info.accent : 'rgba(126,146,158,0.75)';
      this.ctx.lineWidth = 2;
      this.ctx.fillRect(x, y, w, h);
      this.ctx.strokeRect(x, y, w, h);

      this.drawUpgradeGlyph(card.kind, x + w / 2, y + h * 0.3, Math.min(w, h) * 0.17, open ? info.accent : '#7e929e');

      this.ctx.textAlign = 'center';
      this.ctx.fillStyle = open ? info.accent : '#9fb0ba';
      this.ctx.font = '900 11px ui-sans-serif, system-ui';
      this.ctx.fillText(fitText(this.ctx, info.title, w - 12), x + w / 2, y + h * 0.62);
      this.ctx.fillStyle = 'rgba(216,255,232,0.72)';
      this.ctx.font = '600 8px ui-sans-serif, system-ui';
      const spentDetail = this.allUpgradesMaxed() ? `TAP TO BANK +${ALL_MAXED_SCORE}` : 'FULLY UPGRADED';
      this.ctx.fillText(fitText(this.ctx, open ? info.detail : spentDetail, w - 12), x + w / 2, y + h * 0.62 + 13);
      this.ctx.fillStyle = 'rgba(216,255,232,0.4)';
      this.ctx.fillText(fitText(this.ctx, info.current, w - 12), x + w / 2, y + h * 0.62 + 25);
      this.ctx.globalAlpha = 1;

      if (!open) {
        this.ctx.fillStyle = '#ffd24a';
        this.ctx.font = '900 10px ui-sans-serif, system-ui';
        this.ctx.fillText('MAX', x + w / 2, y + 15);
      }
    }
    this.ctx.restore();
  }

  /** What each upgrade is called, does, and what the player already has. */
  private upgradeInfo(kind: UpgradeKind): { title: string; detail: string; current: string; accent: string } {
    if(kind==='weapon'){const next=this.campaignArmory?nextFighterFamily(this.campaignArmory.state):null;return{title:'WEAPON UPGRADE',detail:next?FAMILY_INFO[next].label:'ALL WEAPONS UNLOCKED',current:next?FAMILY_INFO[next].description:'CHOOSE STYLE IN WEAPONS',accent:'#00ff00'};}
    if(kind==='barrel'&&this.campaignArmory)return{title:this.campaignArmory.state.rapid===RAPID_CAP-1?'MAX FIRE + HOMING':'RAPID FIRE',detail:'+12% BASE FIRE FREQUENCY',current:this.campaignArmory.state.rapid===RAPID_CAP-1?(['bb','pulse'].includes(this.campaignArmory.state.family)?'LASER PULSE + TWIN ROCKETS':'TWIN HOMING ROCKETS'):`${this.campaignArmory.state.rapid}/${RAPID_CAP} · MAX ADDS HOMING`,accent:'#00ff00'};
    switch (kind) {
      case 'barrel':
        return {
          title: 'BARREL PAIR',
          detail: '+2 SHOTS • BOTH SIDES',
          current: `NOW: ${this.currentVolley().length} SHOT ${this.currentWeapon().label}`,
          accent: '#00ff00',
        };
      case 'shield':
        return {
          title: 'SHIELD PLATING',
          detail: '+1 SEGMENT • REFILLS',
          current: `NOW: ${this.shieldMax} SEGMENTS`,
          accent: '#00ff00',
        };
      case 'bomb':
        return {
          title: 'BOMB YIELD',
          detail: '+22% BLAST • +1 BOMB',
          current: `NOW: ${this.bombs}/${this.maxBombs()} RACK`,
          accent: '#00ff00',
        };
      case 'pulse':
        return {
          title: 'PULSE FIELD',
          detail: '+18% REACH • FASTER CHARGE',
          current: `NOW: ${Math.round(this.pulseRadius())}px`,
          accent: '#00ff00',
        };
    }
  }

  private drawUpgradeGlyph(kind: UpgradeKind, cx: number, cy: number, r: number, accent: string): void {
    this.ctx.save();
    this.ctx.strokeStyle = accent;
    this.ctx.fillStyle = accent;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    if (kind === 'shield') {
      // Hexagon, matching the shield-cell pickup.
      for (let i = 0; i < 6; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 3;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) this.ctx.moveTo(px, py);
        else this.ctx.lineTo(px, py);
      }
      this.ctx.closePath();
    } else if (kind === 'bomb') {
      this.ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
    } else {
      this.ctx.arc(cx, cy, r, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    }
    this.ctx.globalAlpha = 0.22;
    this.ctx.fill();
    this.ctx.globalAlpha = 1;
    this.ctx.stroke();
    this.ctx.restore();
  }

  private drawBombWave(): void {
    const progress = 1 - this.bombClock / BOMB_LIFE;
    const radius = progress * Math.hypot(this.w, this.h) * 0.62;
    this.ctx.save();
    this.ctx.strokeStyle = `rgba(255,210,74,${Math.max(0, 1 - progress)})`;
    this.ctx.lineWidth = 8 - progress * 5;
    this.ctx.beginPath();
    this.ctx.arc(this.player.x, this.player.y, radius, 0, Math.PI * 2);
    this.ctx.stroke();
    this.ctx.restore();
  }

  /**
   * Compact HUD.
   *
   * The readout used to run down the left edge to y=128 at 10-13px. On a
   * 274px-tall landscape phone that is nearly half the screen given over to
   * text the player reads once. Everything now lives in a ~40px strip along
   * the top at roughly half the old size and well under full opacity, so the
   * playfield gets the room back.
   */
  private hud(): void {
    const ship = this.playerDef();
    const mission = this.missionDirector.activeMission;
    const missionAct = this.missionDirector.currentAct;
    // Keep the left stack out of the top-right utility buttons.
    const leftWidth = Math.min(this.w * 0.5, this.zone.assets.cx - this.zone.assets.r - 24);

    this.ctx.save();
    this.ctx.textAlign = 'left';
    this.ctx.fillStyle = 'rgba(216,255,232,0.9)';
    this.ctx.font = '800 11px ui-sans-serif, system-ui';
    this.ctx.fillText(`SCORE ${this.score}`, 14, 15);

    // Health, then shield, then XP -- three 3px bars stacked under the score.
    // Shield only takes a row when the hull actually has one.
    bar(this.ctx, 14, 21, 72, 3, (this.player.hp ?? 0) / ship.hp, ship.accent);
    let barY = 26;
    if (this.shieldMax > 0) {
      bar(this.ctx, 14, barY, 72, 3, this.shield / this.shieldMax, '#00ff00');
      barY += 5;
    }
    bar(this.ctx, 14, barY, 72, 2, this.xp / this.xpForNextLevel(), '#00ff00');
    this.ctx.font = '800 8px ui-sans-serif, system-ui';
    this.ctx.fillStyle = 'rgba(0,255,136,0.8)';
    // "RANK", not "LV". Playtesters read `LV 4` on a level called Level 1 and
    // reported reaching "level four" -- two different meanings of the same
    // word, one of them wrong.
    this.ctx.fillText(`RANK ${this.xpLevel}`, 92, barY + 2.5);

    // Seekers are not a consumable -- once the tier is earned they reload
    // forever. The bar shows the reload, and the infinity mark says that is
    // all there is to it, so nobody plays around them thinking they are rare.
    if (this.xpLevel >= SEEKER_UNLOCK_LEVEL && leftWidth > 190) {
      const charge = 1 - clamp(this.seekerClock / SEEKER_INTERVAL, 0, 1);
      bar(this.ctx, 122, barY, 30, 2, charge, '#ff6b3d');
      this.ctx.fillStyle = 'rgba(255,107,61,0.85)';
      this.ctx.fillText('SEEKER \u221e', 156, barY + 2.5);
    }

    const weapon = this.currentWeapon();
    const gun = `${weapon.label}${this.barrels > 0 ? ` +${this.barrels}` : ''}`;
    const detail = mission && missionAct
      ? `${missionAct.label} • ${gun} • ${ship.label}`
      : `WAVE ${this.wave} • ${gun} • ${ship.label}`;
    this.ctx.font = '600 8px ui-sans-serif, system-ui';
    this.ctx.fillStyle = 'rgba(216,255,232,0.5)';
    this.ctx.fillText(fitText(this.ctx, detail, leftWidth), 14, barY + 13);

    // The one line that tells the player what to do right now.
    let objective = mission && missionAct ? missionAct.objective : '';
    if (this.warship) objective = this.warshipDirector.objective;
    else if (this.earthEncounterDirector.active) {
      const groupLabel = this.earthEncounterDirector.currentGroupLabel ?? 'INBOUND';
      objective = `FORMATION ${this.earthEncounterDirector.currentGroupNumber}/${this.earthEncounterDirector.totalGroups} • ${groupLabel}`;
    } else if (missionAct?.mode === 'boss') objective = 'GUARDIAN SIGNAL DETECTED';
    else if (missionAct?.key === 'final_assault' && this.fogGateActive) objective = 'FOG BREAKER CUTTING THE ROUTE';
    if (objective) {
      this.ctx.fillStyle = this.fogGateActive ? 'rgba(54,163,255,0.85)' : 'rgba(216,255,232,0.44)';
      this.ctx.fillText(fitText(this.ctx, objective, leftWidth), 14, barY + 23);
    }

    // RCK's status, with the countdown Michael asked for
    // (round 20): when he is down, the reinforcement clock is
    // ON SCREEN, ticking — not a silent wait. When he has
    // bailed to repair, his hull climbing back shows instead.
    // A HUD readout, not a caption: it never covers the fight
    // and it answers "when is he back" at a glance.
    if (this.wingmanEnabled && this.mode === 'play') {
      this.ctx.font = '800 8px ui-sans-serif, system-ui';
      if (this.wingmanDown) {
        this.ctx.fillStyle = 'rgba(255,107,61,0.9)';
        this.ctx.fillText(`RCK DOWN — REINFORCEMENT IN ${Math.max(0, Math.ceil(this.wingmanReinforceClock))}s`, 14, barY + 33);
      } else if (this.wingman && this.wingman.mode === 'evade') {
        this.ctx.fillStyle = 'rgba(0,255,136,0.75)';
        const pct = Math.round(100 * (this.wingman.body.hp ?? 0) / Math.max(1, this.wingman.maxHp));
        this.ctx.fillText(`RCK REPAIRING — ${pct}%`, 14, barY + 33);
      }
    }

    // The x10 payoff flash (round 7): a brief wash over the
    // field when a chain tops out — under the HUD text that
    // follows, never strobing, gone in a third of a second.
    if (this.payoffFlash > 0) {
      this.ctx.fillStyle = `rgba(190,255,210,${(0.22 * (this.payoffFlash / 0.35)).toFixed(3)})`;
      this.ctx.fillRect(0, 0, this.w, this.h);
    }

    // The chain, BIG — round 4 found it as an 11px suffix on
    // the score line: readable when you look for it, invisible
    // in play, and the decay bar is what makes a player PLAY
    // for the chain. Multiplier at 20px (swelling on a
    // milestone flash), bar draining over the window beneath.
    if (this.chain.count > 0) {
      const pop = this.chainFlash > 0 ? Math.round(7 * (this.chainFlash / 0.35)) : 0;
      this.ctx.font = `800 ${20 + pop}px ui-sans-serif, system-ui`;
      this.ctx.fillStyle = this.chain.mult > 1 ? '#00ff00' : 'rgba(0,255,0,0.55)';
      // On a phone the top strip belongs to the DOM buttons and
      // the dialogue box: round 5's shots showed the readout
      // clipped by the fullscreen button ("HAIN x8") and its
      // decay bar buried under the box at the exact moment a
      // milestone fired. Down here it sits below the box's
      // worst case (two speakers, two lines each) and never
      // moves; it drops with the box during a boss entrance.
      const chainY = this.w < 560 ? 196 + (this.boss?.state === 'intro' ? 44 : 0) : barY + 46;
      this.ctx.fillText(`CHAIN x${this.chain.mult}`, 14, chainY);
      bar(this.ctx, 14, chainY + 5, 96, 4, chainFraction(this.chain), '#00ff00');
    }

    const stage = this.currentStage();
    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = stage.accent;
    this.ctx.globalAlpha = 0.72;
    this.ctx.font = '800 9px ui-sans-serif, system-ui';
    this.ctx.fillText(stage.label, this.w / 2, 15);
    this.ctx.globalAlpha = 1;

    if (this.boss && this.boss.state === 'fight') {
      const def = this.bossDef(this.boss.bossKey);
      const phase = def.phases[this.boss.phaseIndex];
      const bossBarWidth = Math.min(280, this.w - 80);
      const bossBarX = (this.w - bossBarWidth) / 2;
      this.ctx.fillStyle = phase.accent;
      this.ctx.font = '800 9px ui-sans-serif, system-ui';
      this.ctx.fillText(`${def.label} • PHASE ${this.boss.phaseIndex + 1}`, this.w / 2, 29);
      // Against the boss's own scaled maximum, not the tuning number.
      bar(this.ctx, bossBarX, 33, bossBarWidth, 5, (this.boss.hp ?? 0) / this.boss.maxHp, phase.accent);
    }
    if (this.warship?.state === 'fight') {
      this.ctx.fillStyle = '#ff8a3d';
      this.ctx.font = '800 9px ui-sans-serif, system-ui';
      this.ctx.fillText(`REGULATORY WARSHIP • ${this.warshipDirector.phase.toUpperCase()}`, this.w / 2, 29);
    }
    this.ctx.restore();

    this.padButton(this.zone.pause, this.paused ? '▶' : '❚❚', '#00ff00');
    if (this.diagnostics) this.padButton(this.zone.assets, 'D', 'rgba(255,210,74,0.75)');
    this.padButton(this.zone.bomb, 'BOMB', this.bombs > 0 ? '#00ff00' : 'rgba(0,255,0,0.35)', {
      badge: String(this.bombs),
      // The button stays, but it says out loud that you never have to reach
      // for it: the same bomb is two taps under the thumb already steering.
      caption: '2× TAP',
    });
    this.drawSpecialButton();
  }

  private bossClearBanner(): void {
    const alpha = Math.min(1, this.bossClearClock, 2.4 - this.bossClearClock);
    this.ctx.save();
    this.ctx.globalAlpha = Math.max(0, alpha);
    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#00ff00';
    this.ctx.font = '900 24px ui-sans-serif, system-ui';
    this.ctx.fillText('CLARITY GATE RESTORED', this.w / 2, this.h * 0.43);
    this.ctx.restore();
  }

  private drawMissionBanner(): void {
    const alpha = Math.min(1, this.missionBannerClock, 2.8 - this.missionBannerClock);
    this.ctx.save();
    this.ctx.globalAlpha = Math.max(0, alpha);

    // First these sat centred at 36% of the screen height, then top-right --
    // both land in the band the fighter and the diving enemies share. The
    // bottom strip is the one lane nothing else uses: enemies hold station in
    // the top half, and down here the fighter is already under the player's
    // thumb. With the pad cornered to the right, the whole left run is free.
    // Starts clear of the bottom-left utility row (LOG / sound), ends clear of
    // the action pad. STAR MAP moved to the top-right, so this row is shorter.
    const gapLeft = 110;
    const gapRight = this.zone.bomb.cx - this.zone.bomb.r - 12;
    const height = 18;
    const width = Math.min(280, Math.max(120, gapRight - gapLeft));
    const x = Math.max(10, gapLeft + (gapRight - gapLeft - width) / 2);
    // Sits one row up from the very bottom edge: the FULLSCREEN nudge parks
    // there until the player takes the game fullscreen, and two overlapping
    // bottom-centre elements is exactly the "in the way" this move was fixing.
    const y = this.h - height - 34;

    this.ctx.fillStyle = 'rgba(2,6,11,0.86)';
    this.ctx.strokeStyle = 'rgba(0,255,136,0.75)';
    this.ctx.lineWidth = 1;
    this.ctx.fillRect(x, y, width, height);
    this.ctx.strokeRect(x, y, width, height);

    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#d8ffe8';
    this.ctx.font = '800 9px ui-sans-serif, system-ui';
    this.ctx.fillText(fitText(this.ctx, this.missionBannerText, width - 12), x + width / 2, y + height / 2 + 3);
    this.ctx.restore();
  }

  /**
   * The Fog Breaker is the one control Level 1 never teaches. Two moments stall
   * outright until the player taps it -- the fog gate before the final assault,
   * and the warship's shield phase -- and a player who does not know that just
   * sees the mission stop. Those moments make the button blink and caption
   * itself, so the control teaches its own use the first time it matters.
   */
  /**
   * The pulse button's state.
   *
   * `blocked` used to mean "the mission is waiting on this press" and drove a
   * 2.5Hz blink. Nothing waits on the press any more -- the fog cuts itself --
   * so there is nothing to nag about and the button is just charged or not.
   */
  private specialCue(): { blocked: boolean; ready: boolean } {
    return { blocked: false, ready: this.special >= 100 };
  }

  /** Wide rectangular button for the menu screens (GAME OVER). */
  private button(rect: Rect, label: string, color: string): void {
    this.ctx.fillStyle = 'rgba(2,6,11,0.72)';
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = 1;
    this.ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    this.ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#d8ffe8';
    this.ctx.font = '700 12px ui-sans-serif, system-ui';
    this.ctx.fillText(fitText(this.ctx, label, rect.w - 14), rect.x + rect.w / 2, rect.y + rect.h / 2 + 4);
  }

  private drawSpecialButton(): void {
    const circle = this.zone.special;
    // Always PULSE. It read FOG BREAK once the upgrade landed, which is what
    // sent people hunting for something to break fog with.
    const label = 'PULSE';
    const { blocked, ready } = this.specialCue();
    // The charge meter used to be a bar across the top-right. Wearing it as a
    // ring on the button puts the number where the decision is.
    const charge = this.special / 100;

    if (!blocked) {
      this.padButton(circle, label, ready ? '#00ff00' : 'rgba(0,255,0,0.5)', { ring: charge });
      return;
    }

    // 2.5 Hz reads as "press me" without strobing.
    const beat = 0.5 + 0.5 * Math.sin(this.clock * Math.PI * 5);
    const accent = ready ? '#8fd6ff' : '#ffd24a';
    this.padButton(circle, label, accent, { ring: charge, glow: 0.16 + 0.34 * beat });

    this.ctx.save();
    this.ctx.globalAlpha = 0.5 + 0.5 * beat;
    this.ctx.textAlign = 'right';
    this.ctx.fillStyle = accent;
    this.ctx.font = '900 10px ui-sans-serif, system-ui';
    this.ctx.fillText(
      ready ? 'TAP TO BREAK THE FOG' : `CHARGING ${Math.floor(this.special)}%`,
      this.w - 14,
      circle.cy - circle.r - 10,
    );
    this.ctx.restore();
    this.ctx.textAlign = 'left';
  }

  /**
   * A round arcade button. The old ones were plain stroked rectangles; these
   * read as something you press -- a filled disc, a bright rim, an optional
   * count badge for BOMB and an optional charge ring for the special.
   */
  private padButton(
    circle: { cx: number; cy: number; r: number },
    label: string,
    color: string,
    options: { badge?: string; caption?: string; glow?: number; ring?: number } = {},
  ): void {
    const { cx, cy, r } = circle;
    this.ctx.save();

    if (options.glow) {
      this.ctx.globalAlpha = options.glow;
      this.ctx.fillStyle = color;
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.globalAlpha = 1;
    }

    this.ctx.beginPath();
    this.ctx.arc(cx, cy, r, 0, Math.PI * 2);
    this.ctx.fillStyle = 'rgba(2,6,11,0.6)';
    this.ctx.fill();
    this.ctx.lineWidth = 2;
    this.ctx.strokeStyle = color;
    this.ctx.stroke();

    // Inner rim: depth without needing artwork.
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    this.ctx.lineWidth = 1;
    this.ctx.strokeStyle = 'rgba(216,255,232,0.16)';
    this.ctx.stroke();

    if (options.ring !== undefined && options.ring > 0) {
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, r + 3.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, options.ring));
      this.ctx.lineWidth = 3;
      this.ctx.strokeStyle = color;
      this.ctx.stroke();
    }

    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#d8ffe8';
    this.ctx.font = `800 ${Math.max(8, Math.round(r * 0.34))}px ui-sans-serif, system-ui`;
    this.ctx.fillText(fitText(this.ctx, label, r * 1.85), cx, cy + r * 0.12);

    if (options.badge !== undefined) {
      const bx = cx + r * 0.72;
      const by = cy - r * 0.72;
      this.ctx.beginPath();
      this.ctx.arc(bx, by, r * 0.34, 0, Math.PI * 2);
      this.ctx.fillStyle = 'rgba(2,6,11,0.92)';
      this.ctx.fill();
      this.ctx.lineWidth = 1;
      this.ctx.strokeStyle = color;
      this.ctx.stroke();
      this.ctx.fillStyle = color;
      this.ctx.font = `800 ${Math.max(8, Math.round(r * 0.36))}px ui-sans-serif, system-ui`;
      this.ctx.fillText(options.badge, bx, by + r * 0.13);
    }

    if (options.caption !== undefined) {
      this.ctx.textAlign = 'center';
      this.ctx.fillStyle = color;
      this.ctx.globalAlpha = 0.7;
      this.ctx.font = `800 ${Math.max(7, Math.round(r * 0.24))}px ui-sans-serif, system-ui`;
      this.ctx.fillText(fitText(this.ctx, options.caption, r * 2.4), cx, cy + r * 0.52);
      this.ctx.globalAlpha = 1;
    }
    this.ctx.restore();
  }

  private assetPanel(): void {
    const counts = this.assets.counts();
    const missing = this.assets.missing().slice(0, 6);
    const open = this.showAssets;
    const h = open ? 124 + missing.length * 14 : 32;
    const x = 12;
    const y = 84;
    const w = Math.min(this.w - 24, 430);
    this.ctx.fillStyle = 'rgba(2,6,11,0.86)';
    this.ctx.strokeStyle = counts.missing || counts.error ? '#ffd24a' : '#00ff00';
    this.ctx.fillRect(x, y, w, h);
    this.ctx.strokeRect(x, y, w, h);
    this.ctx.textAlign = 'left';
    this.ctx.fillStyle = '#d8ffe8';
    this.ctx.font = '700 12px ui-sans-serif, system-ui';
    this.ctx.fillText(`ASSETS ${counts.loaded}/${counts.total} loaded • missing ${counts.missing} • errors ${counts.error}`, x + 10, y + 21);
    if (!open) return;
    this.ctx.fillStyle = 'rgba(216,255,232,0.78)';
    this.ctx.fillText('Manifest supports image and spritesheet entries.', x + 10, y + 43);
    this.ctx.fillText('D key or top-right D button toggles diagnostics.', x + 10, y + 61);
    this.ctx.fillStyle = '#ffd24a';
    missing.forEach((item, i) => this.ctx.fillText(`${item.status.toUpperCase()} ${item.category}:${item.id}`, x + 10, y + 84 + i * 14));
  }

  private pause(): void {
    this.ctx.fillStyle = 'rgba(2,6,11,0.72)';
    this.ctx.fillRect(0, 0, this.w, this.h);
    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#00ff00';
    this.ctx.font = '700 28px ui-sans-serif, system-ui';
    this.ctx.fillText('PAUSED', this.w / 2, this.h / 2);
  }

  private useSpecial(): void {
    // A dead press still answers, so the button never feels broken.
    if (this.special < 100) return void sfx.play('deny');
    this.special = 0;
    sfx.play('pulse');
    this.ringClock = hasFogBreaker(this.progress) ? 0.55 : 0.35;
    this.pulseHitBoss = false;

    // The Fog Breaker is a permanent upgrade to this pulse -- wider, longer,
    // and it sweeps the screen clear of fire. It no longer unlocks anything,
    // because a button that gates progress is a button people get stuck behind.
    if (hasFogBreaker(this.progress)) {
      this.hostileShots = [];
      for(const hazard of this.hazards)if(hazard.ground?.role==='jammer'&&groundVisible(hazard,this.h))this.damageGround(hazard,999);
    }
  }

  /** Opens the route to the capital ship. */
  private cutFogGate(): void {
    if (!this.fogGateActive) return;
    this.fogGateActive = false;
    this.fogCutClock = 0;
    this.hostileShots = [];
    this.ringClock = 0.55;
    this.earthEncounterDirector.start('final_assault');
    this.missionBannerText = 'FOG BREAKER // ROUTE EXPOSED';
    this.missionBannerClock = 2.8;
    sfx.play('pulse');
  }

  private useBomb(): void {
    if (this.bombs <= 0 || this.mode !== 'play') return void sfx.play('deny');
    this.bombHintShown = true;
    this.bombs -= 1;
    this.bombClock = BOMB_LIFE;
    sfx.play('bomb');
    for (const drone of this.drones) {
      this.score += 35;
      this.ring(drone.x, drone.y);
    }
    this.drones = [];
    // Break power feeds before their guns; repair beacons survive ordnance.
    for(const hazard of [...this.hazards].sort((a,b)=>Number(b.ground?.role==='relay')-Number(a.ground?.role==='relay'))){
      if(hazard.ground)this.damageGround(hazard,999);
      else{this.score+=75;this.ring(hazard.x,hazard.y);hazard.hp=0;}
    }
    this.hazards = this.hazards.filter(h=>(h.hp??0)>0);
    this.hostileShots = [];
    if (this.boss?.state === 'fight') {
      this.ring(this.boss.x, this.boss.y);
      this.damageBoss(Math.round(6 * this.bombPower));
    }
    if (this.warship?.state === 'fight') {
      for (const system of this.warshipDirector.targetableSystems) {
        this.damageWarshipSystem(system, 2);
      }
    }
  }

  /**
   * How much of a hit lands right now.
   *
   * A scripted boss is armoured while it winds up and attacks, and wide open
   * while it recovers. That is what makes reading the tell worth anything: you
   * cannot simply out-trade it, you have to survive the move and punish the
   * window. Bosses with no script take full damage as before.
   */
  private bossDamageScale(boss: BossActor): number {
    // The escort screen blocks outright rather than reducing. Auto-aim means
    // the player is always on target, so a percentage would just be a slower
    // version of the same fight; zero forces the screen to be cleared first.
    if (this.bossShielded()) return 0;
    const script = this.bossDef(boss.bossKey).phases[boss.phaseIndex]?.attacks ?? [];
    if (script.length === 0) return 1;
    return boss.attackState === 'recover' ? BOSS_EXPOSED : BOSS_ARMOURED;
  }

  private damageBoss(damage: number): void {
    const boss = this.boss;
    if (!boss || boss.state !== 'fight') return;
    const scale = this.bossDamageScale(boss);
    if (scale === 0) {
      // Say so, or a blocked hit reads as the game dropping shots.
      this.ring(boss.x, boss.y + boss.h * 0.2);
      return void sfx.play('deny');
    }
    boss.hp = Math.max(0, (boss.hp ?? boss.maxHp) - damage * scale);
    if ((boss.hp ?? 0) > 0) return void sfx.play('hit');
    sfx.play('bigExplode');

    const def = this.bossDef(boss.bossKey);
    const guardian = guardianPlanFor(this.missionDirector.currentAct?.key);
    const missionGuardian = guardian && guardian.bossKey === boss.bossKey ? guardian : null;
    this.completedBosses.add(boss.bossKey);
    this.score += this.chainKillScore(def.score);
    this.special = 100;
    // A boss is worth a free pick. Killing one used to hand over score and a
    // hull point and nothing you could choose, which made the biggest fight in
    // the level the least interesting thing to finish.
    this.pendingUpgrades += BOSS_UPGRADE_REWARD;
    this.player.hp = Math.min(this.playerDef().hp, (this.player.hp ?? this.playerDef().hp) + 1);
    // A boss dies like a boss (round 24): one big sheet burst
    // and two smaller ones off his shoulders — and his talking
    // head never appears again.
    this.ring(boss.x, boss.y, { scale: 2.3 });
    this.ring(boss.x - boss.w * 0.3, boss.y, { scale: 1.1 });
    this.ring(boss.x + boss.w * 0.3, boss.y, { scale: 1.1 });
    this.bossTalk = null;
    this.hostileShots = [];
    this.boss = null;

    // A GUARDIAN ACT MUST ADVANCE THE MISSION, or the level stops on it.
    //
    // Only Gary did. Every other boss fell through to `bossClearClock` below,
    // which is right for the wave ladder -- there is no act to finish out there
    // -- and fatal for a boss that IS an act: the Behemoth would die, the sky
    // would empty, and the mission would sit on a completed act forever with
    // nothing left to kill.
    if (missionGuardian) {
      const guardianPlan = missionGuardian;
      this.showActGrade(() => this.advanceFromGuardian(guardianPlan), 'GUARDIAN DOWN');
      return;
    }

    this.bossClearClock = 2.4;
    if (!this.stageBanterExchange(bossBanter(boss.bossKey, 'down'))
      && this.wingman && this.wingman.mode !== 'ejected') this.sayWingman(wingmanBossDownLine(this.wingman), 1);
    if (!this.missionDirector.activeMission && this.completedBosses.size === BOSS_LADDER.length) this.victoryPendingClock = 2.4;
  }

  /** The guardian advance, deferred behind the grade
   *  screen (round 7): the act grades first, then this runs
   *  exactly as it always did. */
  private advanceFromGuardian(missionGuardian: NonNullable<ReturnType<typeof guardianPlanFor>>): void {
    // The kill exchange plays as the next act opens (the grade
    // card held the stage while the guardian fell).
    this.stageBanterExchange(bossBanter(missionGuardian.bossKey, 'down'));
    const isGary = missionGuardian.rewardTechKey !== null;
    let banner = missionGuardian.defeatBanner;
    if (isGary) {
      // Guarded against checkpoint-reload farming inside recordGuardianDefeated.
      const alreadyOwned = hasFogBreaker(this.progress);
      this.progress = awardGaryFogVictory(this.progress);
      this.saveProgress();
      this.fogGateActive = true;
      banner = alreadyOwned
        ? 'GARY FOG DEFEATED // FOG BREAKER READY'
        : 'BOSS TECH ACQUIRED // FOG BREAKER PULSE';
    }

    const entered = this.missionDirector.advance();
    this.wave = Math.max(1, this.missionDirector.currentActIndex + 1);
    this.earthEncounterDirector.clear();
    this.cueMusic('level1');
    this.missionBannerText = banner;
    this.missionBannerClock = 2.8;
    // Bank the act we just moved into, so dying to what follows a guardian
    // does not replay the guardian. Flight acts get this from
    // completeMissionFlightAct; a boss act never reaches that path.
    this.recordCheckpointForCurrentAct();
    // final_assault runs on the fog gate rather than on authored spawns.
    if(missionGuardian.actKey==='regulatory_behemoth'&&entered?.key==='ledger_city')this.beginEarthEntry();
    else if (entered?.key !== 'final_assault') this.earthEncounterDirector.start(entered?.key ?? '');
  }

  /**
   * Shields soak damage before the hull does, and they come back on their own
   * after a quiet spell — which is what makes them worth spending a level on
   * rather than just being extra hit points.
   */
  private damagePlayer(damage: number, impactX: number, impactY: number): void {
    if (this.playerHitClock > 0) return;
    this.actStats.hits += 1;
    this.playerHitClock = 0.4;
    sfx.play('hurt');
    this.shieldQuietClock = 0;
    this.shieldRegenClock = 0;
    this.ring(impactX, impactY);

    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, damage);
      this.shield -= absorbed;
      damage -= absorbed;
      if (damage <= 0) return;
    }
    this.player.hp = (this.player.hp ?? this.playerDef().hp) - damage;
    // A hit that reaches the hull costs one notch of gun (round
    // 23, Michael's rule: "if you get hit, it goes back one").
    // Shield-absorbed hits cost nothing — the shield is doing its
    // job — and the killing blow costs nothing either; the
    // checkpoint retry keeps the gun the pilot banked.
    if ((this.player.hp ?? 0) > 0) this.knockWeaponDown();
    // A hit on your hull charges his breakaway (round 15): he
    // answers pressure on you by going loud himself.
    if (this.wingman && this.wingman.mode !== 'ejected') {
      this.wingman.strafeMeter = Math.min(1, this.wingman.strafeMeter + STRAFE_METER_PLAYER_HIT);
    }
    // Mission chatter: a hit that reaches the hull gets an answer
    // on the net — the wingman reacts, XRPMan answers back.
    if (this.wingman && this.wingman.mode !== 'ejected' && this.playerHurtSayClock <= 0 && (this.player.hp ?? 0) > 0) {
      this.playerHurtSayClock = 30;
      const exchange = PLAYER_HURT_EXCHANGES[this.playerHurtVariant % PLAYER_HURT_EXCHANGES.length];
      this.playerHurtVariant += 1;
      this.stageBanterExchange(exchange);
    }
  }

  /**
   * One notch of gun progression, lost to a hull hit (round 23).
   * In the campaign the armory owns the step (rapid first, then
   * weapon level — at max rapid this is what takes the laser
   * pulse away until it is re-earned). In the ladder modes the
   * step is one tier: xp falls to just under the highest crossed
   * threshold, and climbing back re-earns the tier — and the
   * upgrade pick that comes with the level.
   */
  private knockWeaponDown(): void {
    if (this.campaignArmory?.downgradeWeapon()) return;
    let highest = -1;
    for (const at of WEAPON_TIER_LEVELS) if (this.xpLevel >= at) highest = at;
    if (highest > 0) this.xpLevel = highest - 1;
  }

  private updateShield(dt: number): void {
    if (this.shieldMax <= 0 || this.shield >= this.shieldMax) return;
    this.shieldQuietClock += dt;
    if (this.shieldQuietClock < SHIELD_REGEN_DELAY) return;
    this.shieldRegenClock += dt;
    if (this.shieldRegenClock < SHIELD_REGEN_STEP) return;
    this.shieldRegenClock = 0;
    this.shield = Math.min(this.shieldMax, this.shield + 1);
  }

  private finishRun(victory: boolean): void {
    this.runGrade = {
      grade: computeActGrade(this.actStats, this.wingmanEnabled),
      kills: this.actStats.kills,
      bestMult: Math.max(this.actStats.bestMult, this.chain.best),
      hits: this.actStats.hits,
      wingmanLived: this.wingmanEnabled ? !this.actStats.wingmanLost : null,
    };
    this.progress = recordCampaignRun(this.progress, this.score, this.wave, victory);
    this.saveProgress();
    this.mode = victory ? 'victory' : 'results';
    this.paused = false;
  }

  private loadProgress(): CampaignProgress {
    return loadCampaignProgress();
  }

  private saveProgress(): void {
    saveCampaignProgress(this.progress);
  }

  /**
   * The theme song plays over the pause menu, so pausing is a music cue as much
   * as a game-state change. 'resume' sends the director back to whatever the
   * mission was playing rather than guessing a track.
   */
  private setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.cueMusic(paused ? 'paused' : 'resume');
  }

  private cueMusic(cue: string): void {
    window.dispatchEvent(new CustomEvent('coded:music-cue', { detail: { cue } }));
  }

  /** A dialogue line took the stage: the VoiceDirector plays its
   * pre-generated clip when one exists (the banter set). */
  private emitVoice(speaker: 'wingman' | 'boss' | 'xrpman', text: string, cut = false): void {
    // Living-lines bookkeeping (round 15 addendum): journal every
    // line actually voiced, and persist the pickers' hearing
    // counts, so the next session's weights start from reality.
    this.lineJournal.push({ speaker, text });
    if (this.lineJournal.length > 300) this.lineJournal.shift();
    (globalThis as { __codedLineJournal?: unknown }).__codedLineJournal = this.lineJournal;
    this.persistLineUse();
    // cut (round 19): talk-scene lines take the stage at once;
    // ordinary lines queue behind a speaking voice instead of
    // cutting it off (see VoiceDirector).
    window.dispatchEvent(new CustomEvent('coded:voice-line', { detail: { speaker, text, cut } }));
  }

  /** A kill burst. Round 24: the burst IS the explosion sprite
   *  sheet now — the old green debris streaks that used to spray
   *  from every kill are gone from this path (Michael's play
   *  shots: "little green lines," not an explosion). Debris
   *  survives only as damage sparks (a limping wingman trailing
   *  orange at spawnDebris's other call site). */
  private ring(x: number, y: number, opts?: { rck?: boolean; scale?: number }): void {
    this.rings.push({ x, y, w: 1, h: 1, vx: 0, vy: 0, life: BURST_LIFE, maxLife: BURST_LIFE, rck: opts?.rck === true, scale: opts?.scale ?? 1 });
  }

  /** RCK's own explosion: the green twin of the kill sheet,
   *  played bigger than a normal kill, so the breakaway's work
   *  is unmistakably his (round 24). Rounds 15–23 gave him a
   *  drawn signature instead — spokes, then irregular sparks —
   *  and every version read on a phone as stray lines, never
   *  as an explosion; the sheet ends that argument. */
  private rckBlast(x: number, y: number): void {
    this.ring(x, y, { rck: true, scale: 1.6 });
    sfx.play('explode', 0.8);
  }

  /** The nearest live, non-fleeing drone to a point — the
   *  save combo's read on "what is chasing him". */
  private nearestDroneTo(x: number, y: number, exclude: EnemyActor | null): EnemyActor | null {
    let best: EnemyActor | null = null;
    let bestD = Number.POSITIVE_INFINITY;
    for (const drone of this.drones) {
      if (drone === exclude || (drone.hp ?? 0) <= 0 || drone.stance === 'fleeing') continue;
      const d = Math.abs(drone.x - x) + Math.abs(drone.y - y);
      if (d < bestD) { bestD = d; best = drone; }
    }
    return best;
  }

  private registerKill(drone: EnemyActor): void {
    this.actStats.kills += 1;
    // His kills charge his next breakaway (round 15).
    if (drone.lastHitByWingman && this.wingman && this.wingman.mode !== 'ejected') {
      this.wingman.strafeMeter = Math.min(1, this.wingman.strafeMeter + STRAFE_METER_WINGMAN_KILL);
    }
    // The save combo (round 7): the player — not the wingman —
    // killed the hull that was on him. Thanks, and a burst.
    if (this.wingmanThreat === drone) {
      this.wingmanThreat = null;
      if (!drone.lastHitByWingman && this.wingman && this.wingman.mode !== 'ejected' && this.saveComboClock <= 0) {
        this.sayWingman(wingmanSavedLine(this.wingman), 1);
        wingmanSaveBurst(this.wingman);
        this.saveComboClock = 8;
      }
    }
    // Clearing the screen is the skilful way out of it, so every escort taken
    // down buys real time off the shield rather than only counting down a
    // label. Three kills at SCREEN_KILL_CUT each ends a SCREEN_SECONDS screen
    // outright, which is the promise the "CLEAR N ESCORTS" prompt makes.
    if (drone.escort && this.screenClock > 0) {
      this.screenClock = Math.max(0, this.screenClock - SCREEN_KILL_CUT);
      if (this.screenClock === 0 && this.boss) this.endScreen(this.boss, false);
    }
    const def = this.enemyDef(drone.enemyKey);
    this.score += this.chainKillScore(def.score);
    this.killedThisWave += 1;
    this.special = Math.min(100, this.special + 8 * this.pulsePower);
    this.kills += 1;
    this.campaignArmory?.awardWeaponPoints(1);
    this.awardXp(def.score * XP_PER_SCORE);
    // Breakaway kills burst with HIS explosion (round 15): a
    // bigger, longer green blast — the pass should read as his.
    if (drone.lastHitByStrafe) this.rckBlast(drone.x, drone.y);
    else {
      this.ring(drone.x, drone.y);
      sfx.play('explode');
    }

    if (this.kills % SHIELD_PICKUP_EVERY_KILLS === 0) this.dropPickup(PICKUPS.shield_cell, drone.x, drone.y);

    const weaponLevel=this.campaignArmory?.state.level;
    // Sparse point caches support earned milestones, independent of general caps.
    const coreDue=weaponLevel!==undefined?this.kills%UPGRADE_EVERY_KILLS===0&&weaponLevel<EARTH_WEAPON_CAP:this.kills%UPGRADE_EVERY_KILLS===0&&!this.allUpgradesMaxed();
    if (coreDue) {
      this.dropPickup(PICKUPS.weapon_upgrade, drone.x, drone.y);
    }

    if (this.kills % BOMB_EVERY_KILLS === 0 && this.bombs < this.maxBombs()) {
      this.dropPickup(PICKUPS.bomb, drone.x, drone.y);
    }

    if (this.kills % REPAIR_EVERY_KILLS === 0 && (this.player.hp ?? 0) < this.playerDef().hp) {
      this.dropPickup(PICKUPS.repair, drone.x, drone.y);
    }
  }

  private dropPickup(def: PickupDef, x: number, y: number, driftScale = 1): void {
    this.pickups.push({
      x,
      y,
      w: def.hitbox.w,
      h: def.hitbox.h,
      vx: 0,
      vy: def.driftSpeed * driftScale,
      pickupKey: def.key,
    });
  }

  /**
   * The resupply that falls in just before a boss opens fire.
   *
   * Reaching a boss on fumes used to be a dead end: every other drop is tied
   * to a kill count, and the run of drones ends the moment the boss spawns, so
   * whatever you limped in with was what you fought with. This guarantees a
   * shield cell and a hull patch in the seconds before the fight starts, plus
   * one random third pick, and drifts them at half speed so they are actually
   * catchable during the entrance. Lanes stay left of the button cluster --
   * a pickup you cannot reach without covering a button is not a pickup.
   */
  private dropBossResupply(): void {
    const bonus = Math.random() < 0.5 ? PICKUPS.bomb : PICKUPS.weapon_upgrade;
    const drops: PickupDef[] = [PICKUPS.shield_cell, PICKUPS.repair, bonus];
    for (let i = 0; i < drops.length; i++) {
      const lane = 0.18 + i * 0.24;
      this.dropPickup(drops[i], this.w * lane, -22 - i * 30, BOSS_RESUPPLY_DRIFT);
    }
    this.missionBannerText = 'RESUPPLY DROP // GRAB IT';
    this.missionBannerClock = 2.4;
  }

  /** Upgrade state a checkpoint carries, so continuing keeps what was earned. */
  private upgradeSnapshot(): Pick<MissionCheckpointSnapshot, 'xpLevel' | 'barrels' | 'shieldMax' | 'bombPower' | 'pulsePower'> {
    return {
      xpLevel: this.xpLevel,
      barrels: this.barrels,
      shieldMax: this.shieldMax,
      bombPower: this.bombPower,
      pulsePower: this.pulsePower,
    };
  }

  /** XP needed to reach the next level. The curve stretches as levels stack. */
  private xpForNextLevel(): number {
    return XP_LEVEL_BASE + (this.xpLevel - 1) * XP_LEVEL_STEP;
  }

  private awardXp(amount: number): void {
    if (!(amount > 0) || this.mode !== 'play') return;
    this.xp += amount;
    // A big score chunk can cross two thresholds at once; every crossing owes
    // the player a choice, so this loops rather than levelling once.
    let levelled = false;
    const gunBefore = this.currentWeapon().key;
    while (this.xp >= this.xpForNextLevel()) {
      this.xp -= this.xpForNextLevel();
      this.xpLevel += 1;
      this.pendingUpgrades += 1;
      levelled = true;
    }
    if (levelled) {
      if(this.campaignArmory)this.syncFighterMastery();
      // Every level tops the shields back up, so a hull that took a beating
      // gets something out of the level even before the card is picked.
      this.shield = this.shieldMax;
      this.shieldQuietClock = 0;
      this.shieldRegenClock = 0;
      const gunNow = this.currentWeapon();
      if (gunNow.key !== gunBefore) {
        // Crossing a weapon level hands over a whole new gun. It is announced
        // rather than offered -- there is no version of this the player declines.
        this.missionBannerText = `NEW WEAPON // ${gunNow.label}`;
        this.missionBannerClock = 3.2;
        sfx.play('levelUp');
        debugLog.log('combat', 'weapon granted', { level: this.xpLevel, weapon: gunNow.key, label: gunNow.label });
      }
    }
    debugLog.sample('xp', 1500, 'combat', 'xp', {
      xp: Math.round(this.xp),
      level: this.xpLevel,
      nextAt: Math.round(this.xpForNextLevel()),
    });
    if (levelled) {
      debugLog.log('combat', 'level up', {
        level: this.xpLevel,
        weapon: this.currentWeapon().label,
        barrels: this.barrels,
        pending: this.pendingUpgrades,
        nextAt: Math.round(this.xpForNextLevel()),
      });
    }
    if (this.pendingUpgrades > 0 && this.upgradeOffer.length === 0) this.openUpgradeChoice();
  }

  /** Upgrades with nothing left to give are not offered. */
  private upgradeAvailable(kind: UpgradeKind): boolean {
    if (kind === 'weapon') return !!this.campaignArmory&&this.campaignArmory.state.level===undefined&&!!nextFighterFamily(this.campaignArmory.state);
    if (kind === 'shield') return this.shieldMax < SHIELD_CAP;
    if (kind === 'bomb') return this.bombPower < BOMB_POWER_CAP;
    if (kind === 'pulse') return this.pulsePower < PULSE_POWER_CAP;
    if (kind === 'barrel') return this.campaignArmory?this.campaignArmory.state.rapid<RAPID_CAP:this.barrels < MAX_BARRELS;
    return true;
  }

  /**
   * Opens the level-up choice.
   *
   * There is ALWAYS a choice on screen. This used to draw only from tracks
   * that still had something to give, so as tracks filled the card count
   * quietly shrank -- and once everything was full the level was converted to
   * score in silence and the player never saw a level-up at all. Now every
   * track shows, a finished one reads MAX and cannot be picked, and levelling
   * is always a moment you are shown rather than one that happens off screen.
   */
  private openUpgradeChoice(): void {
    // Descent rewards are banked until the city handoff.
    if(this.cloudDescent!==null)return;
    const all: UpgradeKind[] = this.campaignArmory?['weapon','barrel','shield','bomb','pulse']:['barrel','shield','bomb','pulse'];
    const open = all.filter((kind) => this.upgradeAvailable(kind));
    if(this.campaignArmory){
      if(open.length===0){
        const reward=ALL_MAXED_SCORE*Math.max(1,this.pendingUpgrades);this.score+=reward;this.pendingUpgrades=0;this.upgradeOffer=[];
        this.missionBannerText=`ALL SYSTEMS MAX // +${reward}`;this.missionBannerClock=2.4;return;
      }
      this.upgradeOffer=[...(open.includes('weapon')?['weapon' as UpgradeKind]:[]),...open.filter(kind=>kind!=='weapon').sort(()=>Math.random()-.5)].slice(0,UPGRADE_CHOICES);this.upgradeArmClock=UPGRADE_ARM_SECONDS;sfx.play('levelUp');return;
    }

    if (open.length === 0) {
      // Genuinely everything maxed. Still shown, still a card, still a beat.
      this.upgradeOffer = all.slice(0, UPGRADE_CHOICES);
      this.upgradeArmClock = UPGRADE_ARM_SECONDS;
      sfx.play('levelUp');
      return;
    }

    // Shuffle the open tracks, take up to the card count, then pad with maxed
    // ones so the layout does not change shape as the run goes on.
    const shuffled = [...open].sort(() => Math.random() - 0.5);
    const offer = shuffled.slice(0, UPGRADE_CHOICES);
    for (const kind of all) {
      if (offer.length >= UPGRADE_CHOICES) break;
      if (!offer.includes(kind)) offer.push(kind);
    }

    this.upgradeOffer = offer;
    this.upgradeArmClock = UPGRADE_ARM_SECONDS;
    sfx.play('levelUp');
    debugLog.log('combat', 'upgrade offer', { level: this.xpLevel, offer, pending: this.pendingUpgrades });
  }

  /** True when no track has anything left to give. */
  private allUpgradesMaxed(): boolean {
    return !(['weapon', 'barrel', 'shield', 'bomb', 'pulse'] as UpgradeKind[]).some((kind) => this.upgradeAvailable(kind));
  }

  private applyUpgrade(kind: UpgradeKind): void {
    if (!this.upgradeAvailable(kind)) {
      // A maxed card is on screen for completeness, not to be spent on -- but
      // if EVERY card is maxed then none of them is clickable, and refusing
      // them all would trap the player behind an overlay with no way out. In
      // that case any tap banks the level and closes.
      if (!this.allUpgradesMaxed()) return void sfx.play('deny');
      // Pay for EVERY rank being closed out, not just the one on screen.
      //
      // awardXp loops -- a single boss kill can cross two thresholds at once --
      // so pendingUpgrades is regularly greater than 1, and this used to add a
      // flat ALL_MAXED_SCORE and then set pendingUpgrades to 0. Two ranks
      // banked together paid 250 instead of 500 and the second one vanished
      // with no message. It is worst exactly where it is most likely: late in a
      // run, with every track full, killing something big.
      const banked = Math.max(1, this.pendingUpgrades);
      const reward = ALL_MAXED_SCORE * banked;
      this.score += reward;
      this.missionBannerText = banked > 1
        ? `ALL SYSTEMS MAX // ${banked} RANKS +${reward}`
        : `ALL SYSTEMS MAX // +${reward}`;
      this.missionBannerClock = 2.4;
      this.pendingUpgrades = 0;
      this.upgradeOffer = [];
      sfx.play('levelUp');
      return;
    }
    switch (kind) {
      case 'weapon':
        if(!this.fighterReady||!this.campaignArmory?.upgradeWeapon()){this.missionBannerText='WEAPON NOT SAVED // TRY AGAIN';this.missionBannerClock=3;return;}
        this.missionBannerText=`WEAPON // ${this.currentWeapon().label}`;break;
      case 'barrel':
        if(this.campaignArmory){
          if(!this.fighterReady||!this.campaignArmory.upgradeRapid()){this.missionBannerText='UPGRADE NOT SAVED // TRY AGAIN';this.missionBannerClock=3;return;}
          this.missionBannerText=this.campaignArmory.state.rapid===RAPID_CAP?'MAX FIRE // TWIN HOMING ONLINE':`RAPID FIRE // ${this.campaignArmory.state.rapid}/${RAPID_CAP}`;break;
        }
        this.barrels = Math.min(MAX_BARRELS, this.barrels + 1);
        this.missionBannerText = `GUN // ${this.currentVolley().length} SHOT ${this.currentWeapon().label}`;
        break;
      case 'shield':
        this.shieldMax = Math.min(SHIELD_CAP, this.shieldMax + 1);
        this.shield = this.shieldMax;
        this.missionBannerText = `SHIELD // ${this.shieldMax} SEGMENTS`;
        break;
      case 'bomb':
        this.bombPower = Math.min(BOMB_POWER_CAP, this.bombPower + 0.22);
        this.bombs = Math.min(this.maxBombs(), this.bombs + 1);
        this.missionBannerText = `BOMB // BLAST +${Math.round((this.bombPower - 1) * 100)}%`;
        break;
      case 'pulse':
        this.pulsePower = Math.min(PULSE_POWER_CAP, this.pulsePower + 0.18);
        this.missionBannerText = `PULSE // FIELD +${Math.round((this.pulsePower - 1) * 100)}%`;
        break;
    }
    this.missionBannerClock = 2.4;
    debugLog.log('combat', 'upgrade taken', {
      kind,
      weaponTier: this.weaponTier(),
      shieldMax: this.shieldMax,
      bombs: `${this.bombs}/${this.maxBombs()}`,
      pulsePower: Math.round(this.pulsePower * 100) / 100,
    });
    this.pendingUpgrades = Math.max(0, this.pendingUpgrades - 1);
    this.upgradeOffer = [];
    if (this.pendingUpgrades > 0) this.openUpgradeChoice();
  }

  /** The bomb upgrade widens the rack as well as the blast. */
  private maxBombs(): number {
    return MAX_BOMBS + Math.floor((this.bombPower - 1) / 0.44);
  }

  private upgradeCards(): Array<{ kind: UpgradeKind; rect: Rect }> {
    const offer = this.upgradeOffer;
    const gap = 10;
    const w = Math.min((this.w - 32 - gap * (offer.length - 1)) / Math.max(1, offer.length), 168);
    const h = Math.min(this.h * 0.42, 118);
    const total = offer.length * w + (offer.length - 1) * gap;
    const startX = (this.w - total) / 2;
    const y = this.h * 0.5 - h * 0.42;
    return offer.map((kind, index) => ({ kind, rect: { x: startX + index * (w + gap), y, w, h } }));
  }

  /**
   * Collecting a pickup.
   *
   * Two rules hold here, and both exist because players reported "the power-up
   * did the wrong thing":
   *
   * 1. NOTHING in the field changes the gun on its own. The upgrade crate used
   *    to bolt on a barrel where it landed, so a player who had deliberately
   *    declined barrels at a level-up -- keeping a tight, aimed volley -- had
   *    the spread forced back on them mid-fight by a crate they grabbed for
   *    something else. The crate now banks an upgrade CHOICE. Every barrel the
   *    player carries is one they picked.
   * 2. Every pickup names itself on the banner. When four drops look alike, a
   *    silent effect is indistinguishable from a broken one.
   */
  private applyPickup(key: string): boolean {
    const def = this.pickupDef(key);
    if (!def) return false;
    sfx.play('pickup');
    let banner = def.label;
    switch (def.effect) {
      case 'weapon_upgrade':
        if(this.campaignArmory?.state.level!==undefined){
          if(this.campaignArmory.state.level>=EARTH_WEAPON_CAP)banner='EARTH ARSENAL COMPLETE';
          else if(this.campaignArmory.awardWeaponPoints(4))banner=`+4 WEAPON POINTS // ${weaponPointsLabel(this.campaignArmory.state)}`;
          else {this.missionBannerText='WEAPON POINTS // RETRY';this.missionBannerClock=2.2;return false;}
          break;
        }
        this.pendingUpgrades += 1;
        banner = 'UPGRADE CRATE // CHOOSE';
        break;
      case 'bomb': {
        // Say so when the rack was already full. A pickup that silently does
        // nothing is the moment a player starts attributing whatever else
        // happened that second -- a level-up, a new gun -- to the pickup.
        const full = this.bombs >= this.maxBombs();
        this.bombs = Math.min(this.maxBombs(), this.bombs + 1);
        banner = full
          ? `RACK FULL // ${this.bombs}/${this.maxBombs()} BOMBS`
          : `CLARITY BOMB // ${this.bombs}/${this.maxBombs()}`;
        break;
      }
      case 'repair':
        this.player.hp = Math.min(this.playerDef().hp, (this.player.hp ?? 0) + 1);
        banner = `HULL REPAIR // ${this.player.hp}/${this.playerDef().hp}`;
        break;
      case 'shield':
        // A cell found in the field refills the bank, and raises the ceiling
        // when the bank is already full -- so shields can grow from play and
        // not only from levelling. A hull with no shield gets its first segment.
        if (this.shield >= this.shieldMax) this.shieldMax = Math.min(SHIELD_CAP, this.shieldMax + 1);
        this.shield = this.shieldMax;
        banner = `SHIELD CELL // ${this.shield}/${this.shieldMax}`;
        break;
    }
    this.missionBannerText = banner;
    this.missionBannerClock = 2.2;
    debugLog.log('combat', 'pickup', { key, effect: def.effect, barrels: this.barrels });
    if (this.pendingUpgrades > 0 && this.upgradeOffer.length === 0) this.openUpgradeChoice();
    return true;
  }

  private spawnDebris(x: number, y: number, hueBase?: number): void {
    const count = DEBRIS_MIN + Math.floor(Math.random() * DEBRIS_VARY);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 170;
      const life = 0.35 + Math.random() * 0.3;
      this.debris.push({
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life,
        max: life,
        size: 1.5 + Math.random() * 2.5,
        hue: hueBase !== undefined ? hueBase + Math.random() * 26 : 130 + Math.random() * 60,
      });
    }
  }

  /**
   * @param explicitCheckpoint resume from this snapshot instead of the stored one
   * @param options `fresh` restarts the mission from its first act, ignoring any save
   */
  private reset(explicitCheckpoint?: MissionCheckpointSnapshot, options?: { fresh?: boolean }): void {
    this.mode = 'play';
    this.paused = false;
    this.reportAssets = false;
    this.drones = [];
    this.hazards = [];
    this.hostileShots = [];
    this.boss = null;
    this.warship = null;
    this.warshipDirector.reset();
    this.completedBosses = new Set<string>();
    this.bolts = [];
    this.seekers = [];
    this.weaponEffects=[];
    this.seekerClock = SEEKER_INTERVAL;
    this.bossSpawnClock = BOSS_PRESSURE_INTERVAL;
    this.screenClock = 0;
    this.screenCooldown = 0;
    this.warshipLaunchClock = WARSHIP_LAUNCH_INTERVAL;
    // Restart the nudge each run: a player who has never dropped a bomb still
    // has not been taught, and the timer would otherwise be spent already.
    this.bombHintClock = 0;
    this.playerFacing = -Math.PI / 2;
    this.bossFacing = Math.PI / 2;
    this.pickups = [];
    this.rings = [];
    this.bossTalk = null;
    this.debris = [];
    this.special = 100;
    this.boltClock = 0;
    this.droneClock = 0;
    this.hazardClock = DEFAULT_HAZARD.spawnRate;
    this.ringClock = 0;
    this.bombClock = 0;
    this.bossClearClock = 0;
    this.victoryPendingClock = 0;
    this.pulseHitBoss = false;
    this.playerHitClock = 0;
    this.wingman = null;
    this.wingmanDown = false;
    this.talkScene = null;
    this.voiceLive = null;
    this.bossTalkClock = 0;
    this.openingTalkDone = false;
    this.wingmanHitClock = 0;
    this.dialogue = [];
    this.dialogueQueue = { wingman: [], boss: [], xrpman: [] };
    this.banterQueue = [];
    this.rckDirector = createDirector(this.lineUse);
    this.chain = createChain();
    this.baseScore = 0;
    this.chainFlash = 0;
    this.chainPayoffClock = 0;
    this.payoffFlash = 0;
    this.wingmanThreat = null;
    this.saveComboClock = 0;
    this.actStats = { kills: 0, hits: 0, bestMult: 1, wingmanLost: false };
    this.midCheckpointAct = '';
    this.actGrade = null;
    this.pendingActAdvance = null;
    this.runGrade = null;
    this.runClock = 0;
    this.graceLineSaid = false;
    this.directorCadence = 1;
    this.directorCount = 1;
    this.bossHalfTaunted = false;
    this.missionBannerClock = 0;
    this.missionBannerText = '';
    this.launchClock = 0;
    this.launchTotal = 0;
    this.groundTravel = 0;
    this.orbitalTravel=0;this.earthEntry=null;this.earthArrivalFade=0;this.cloudDescent=null;this.cloudDescentDirector.clear();this.cityPathPosition=0;this.cityHasCloudTail=false;
    this.groundRestorationPending=false;this.restoredGround=[];
    this.fogGateActive = false;
    this.fogCutClock = 0;
    this.shieldCutClock = 0;
    this.applyLoadout();

    const mission = this.missionDirector.activeMission;
    if (mission && this.activePlanetKey) {
      this.progress = this.loadProgress();
      const stored = options?.fresh ? undefined : explicitCheckpoint ?? missionCheckpointFor(this.progress, this.activePlanetKey);
      const checkpoint = stored
        && stored.missionKey === mission.key
        && stored.planetKey === this.activePlanetKey
        && mission.acts.some((act) => act.key === stored.resumeActKey)
        ? stored
        : undefined;

      if (checkpoint) {
        this.missionDirector.startAtAct(mission, checkpoint.resumeActKey);
        if (SHIPS[checkpoint.shipKey]) this.selectedShipKey = checkpoint.shipKey;
        this.barrels = clamp(checkpoint.barrels ?? 0, 0, MAX_BARRELS);
        this.bombs = Math.min(this.maxBombs(), Math.max(0, checkpoint.bombs));
        this.score = Math.max(0, checkpoint.score);
        this.baseScore = this.score;
        this.kills = 0;
        // A resumed run keeps the level it had reached: losing every upgrade at
        // a checkpoint would make continuing worse than restarting.
        this.xpLevel = Math.max(1, checkpoint.xpLevel ?? 1);
        this.shieldMax = clamp(checkpoint.shieldMax ?? this.shieldMax, 0, SHIELD_CAP);
        this.shield = this.shieldMax;
        this.bombPower = Math.max(1, checkpoint.bombPower ?? 1);
        this.pulsePower = Math.max(1, checkpoint.pulsePower ?? this.pulsePower);
      } else {
        this.missionDirector.restart();
        this.applyLoadout();
        this.score = 0;
        this.kills = 0;
        if (this.missionDirector.currentAct?.key === 'deployment') this.missionDirector.advance();
        // A fresh run banks its opening checkpoint up front (round 22):
        // dying in the first act used to be the one death with no
        // CONTINUE on the GAME OVER screen, because nothing had banked
        // LAUNCH yet. Now the first act is covered from the first second.
        this.recordCheckpointForCurrentAct();
      }

      this.syncFighterMastery();
      if(this.fighterReady&&this.campaignArmory)this.xpLevel=Math.max(this.xpLevel,this.campaignArmory.state.rank);
      this.wave = Math.max(1, this.missionDirector.currentActIndex + 1);
      this.player = this.newPlayer();
      this.cueMusic('level1');

      if (checkpoint) {
        // A resume from the very top (round 22): the LAUNCH checkpoint
        // now banks at deploy, so continuing into the first act is a
        // start of the mission — and a start of the mission runs its
        // launch reveal before any encounter spawns, the same state
        // the fresh path below builds. Anything deeper resumes
        // straight into its act or its midpoint group.
        const firstAct = mission.acts[mission.acts[0]?.key === 'deployment' ? 1 : 0];
        const fromTheTop = checkpoint.resumeActKey === firstAct?.key && !(checkpoint.resumeGroup ?? 0);
        if (fromTheTop) {
          this.earthEncounterDirector.clear();
          this.launchTotal = revealTotalDuration(EARTH_LAUNCH_REVEAL);
          this.launchClock = this.launchTotal;
          this.player.y = this.h + 76;
        } else {
        // A midpoint checkpoint resumes at its group, not the act's
        // first (round 22); act-start checkpoints carry no group and
        // land on group zero exactly as before.
        this.earthEncounterDirector.startAtGroup(this.missionDirector.currentAct?.key ?? '', checkpoint.resumeGroup ?? 0);
        if (this.missionDirector.currentAct?.key === 'boarding') {
          this.warshipDirector.reset();
          for (const system of REGULATORY_WARSHIP.systems) {
            if (system.key === 'shield_relay') this.warshipDirector.exposeShieldRelay();
            let guard = 0;
            while (!this.warshipDirector.allSystems.find((item) => item.key === system.key)?.destroyed && guard < 30) {
              this.warshipDirector.hit(system.key, 99);
              if (this.warshipDirector.phase === 'shield') this.warshipDirector.exposeShieldRelay();
              guard += 1;
            }
          }
          this.warship = {
            x: this.w / 2,
            y: this.bossRestY(),
            w: REGULATORY_WARSHIP.draw.w,
            h: REGULATORY_WARSHIP.draw.h,
            vx: 0,
            vy: 0,
            state: 'disabled',
            age: 0,
            fireClock: 0,
          };
        }
        this.missionBannerText = this.missionDirector.currentAct?.label ?? mission.label;
        this.missionBannerClock = 2.2;
        }
      } else {
        this.earthEncounterDirector.clear();
        this.launchTotal = revealTotalDuration(EARTH_LAUNCH_REVEAL);
        this.launchClock = this.launchTotal;
        this.player.y = this.h + 76;
      }
      return;
    }

    this.player = this.newPlayer();
    this.score = 0;
    this.wave = 1;
    this.waveStepClock = 0;
    this.kills = 0;
    this.earthEncounterDirector.clear();
  }

  /**
   * Apply the canonical fighter loadout, or preserve the loadout in an older save.
   * New campaigns start directly; meaningful choices are earned weapon upgrades.
   */
  private applyLoadout(): void {
    const loadout = this.playerDef().loadout;
    this.xp = 0;
    this.xpLevel = 1;
    this.pendingUpgrades = 0;
    this.upgradeOffer = [];
    this.baseWeaponTier = clamp(loadout.weaponTier, 1, WEAPON_LADDER.length);
    this.barrels = 0;
    this.shieldMax = clamp(loadout.shield, 0, SHIELD_CAP);
    this.shield = this.shieldMax;
    this.shieldQuietClock = 0;
    this.shieldRegenClock = 0;
    this.bombPower = 1;
    this.pulsePower = loadout.pulse;
    this.bombs = Math.min(this.maxBombs(), 2 + loadout.bombs);
  }

  private newPlayer(): Actor {
    const ship = this.playerDef();
    return { x: this.w / 2, y: this.h - 112, w: ship.hitbox.w, h: ship.hitbox.h, vx: 0, vy: 0, hp: ship.hp };
  }

  private inControls(x: number, y: number): boolean {
    const zone = this.zone;
    // The assets circle only counts while its button is actually on screen.
    // Reserving the spot for an invisible button would swallow taps for no
    // visible reason.
    return inCircle(zone.pause, x, y) || inCircle(zone.bomb, x, y) || inCircle(zone.special, x, y)
      || (this.diagnostics && inCircle(zone.assets, x, y));
  }

  private enemyDef(key: string): EnemyDef {
    return EARTH_ENEMIES[key] ?? ENEMIES[key] ?? DEFAULT_ENEMY;
  }

  private hazardDef(key: string): HazardDef {
    return EARTH_HAZARDS[key] ?? HAZARDS[key] ?? DEFAULT_HAZARD;
  }

  private bossDef(key: string): BossDef {
    return BOSSES[key] ?? BOSSES.gary_fog;
  }

  private playerDef() {
    return SHIPS[this.selectedShipKey] ?? DEFAULT_SHIP;
  }

  /**
   * Which gun the hull is holding.
   *
   * Derived from the level rather than stored, which is the point: a stored
   * tier can drift out of range and silently fall back to the first gun, and a
   * player who reaches CLARITY LANCE and then sees BB SHOT again has no way to
   * tell a bug from a rule. There is nothing to desync here.
   */
  private weaponTier(): number {
    let tier = this.baseWeaponTier;
    for (const at of WEAPON_TIER_LEVELS) if (this.xpLevel >= at) tier += 1;
    return clamp(tier, 1, WEAPON_LADDER.length);
  }

  /** The wingman's weapon tier (round 15, Michael's parity rule):
   *  when the player's weapon upgrades, RCK's upgrades too. His
   *  ladder is three rungs — bolt, hotter bolt, and at tier 3 his
   *  own heat-seeking rocket. In campaign it reads the armory
   *  weapon's refinement stage (Earth's stages 0-1 / 2-3 / 4 map
   *  to his 1 / 2 / 3, so the rocket lands with Earth's final
   *  refinement); in the ladder modes it mirrors weaponTier(). */
  private wingmanTier(): number {
    if (this.fighterReady && this.campaignArmory) {
      return 1 + Math.min(2, Math.floor(this.campaignArmory.weapon.stage / 2));
    }
    return Math.min(3, this.weaponTier());
  }

  private currentWeapon(): WeaponDef {
    if(this.fighterReady&&this.campaignArmory)return this.campaignArmory.weapon;
    return this.ladderWeapon();
  }

  /**
   * The arcade rung, typed as a rung.
   *
   * Only the ladder has lane widths, because only the ladder bolts barrels on:
   * the campaign armory ships fixed patterns per stage and never expands them.
   * Reaching for this where an armory weapon might be live is a type error,
   * which is the point.
   */
  private ladderWeapon(): LadderWeaponDef {
    return WEAPON_LADDER[this.weaponTier() - 1] ?? WEAPON_LADDER[0];
  }

  /**
   * The volley actually fired: the gun's own shots plus any bolted-on barrels.
   *
   * Pickups add barrels to whatever gun is equipped rather than advancing the
   * ladder, so drops still matter between levels without short-cutting the
   * ladder itself. Extra barrels alternate outward from the widest existing
   * one, angled slightly so a wide volley still converges.
   */
  /**
   * The gun as it currently fires: the weapon's own shots plus bolted-on
   * barrels.
   *
   * Barrels add in PAIRS. They used to be appended one at a time alternating
   * sides, so a four-beam gun with one barrel fired
   * `-13, -5, 5, 13, -22` -- four symmetric beams and a single extra hanging
   * off the left. It looked broken because it was: the muzzle flashes were no
   * longer symmetric about the nose.
   *
   * The old loop also wasted barrels. It stopped at MAX_VOLLEY mid-pair, so a
   * quad gun capped at two barrels and the third bought nothing at all.
   */
  /**
   * A drone's health for the loadout facing it.
   *
   * Trash only gets ENEMY_SCALE_SHARE of the curve. At full scale a 2hp drone
   * would take 18 hits, which is a sponge rather than a threat; a maxed gun
   * should still delete one. The rest of the pressure comes from more of them,
   * arriving faster.
   */
  private enemyHp(def: EnemyDef): number {
    const scaled = def.hp * HULL_COMBAT[def.hull].hp
      * (1 - ENEMY_SCALE_SHARE + ENEMY_SCALE_SHARE * this.pressureScale());
    return Math.max(1, Math.round(scaled*this.campaignThreatScale()));
  }

  /** Mines and turrets are shot at too, so they ride the same curve. */
  private hazardHp(def: HazardDef): number {
    const scaled = def.hp * (1 - ENEMY_SCALE_SHARE + ENEMY_SCALE_SHARE * this.pressureScale());
    return Math.max(1, Math.round(scaled*this.campaignThreatScale()));
  }

  /** Run milestones strengthen new campaign enemy and ground-defense spawns. */
  private campaignThreatScale():number {
    const level=this.campaignArmory?.state.level;
    // Earned run milestones strengthen future spawns. Manual loadout changes
    // cannot lower this curve or heal enemies already on screen.
    return level===undefined?1:1+Math.max(0,Math.min(EARTH_WEAPON_CAP,level)-1)*.3;
  }

  /** A drone's speed climbs with the run's wave and elapsed pressure. */
  private enemySpeed(def: EnemyDef): number {
    const base = def.baseSpeed * HULL_COMBAT[def.hull].speed;
    return base + this.wave * 7 + (this.pressureScale() - 1) * ENEMY_SPEED_PER_SCALE;
  }

  /**
   * How hard the game is pushing right now, on a 1..PRESSURE_CAP curve.
   *
   * Reads the RUN and nothing else. It must never consult the weapon, the
   * volley, the barrel count or any pickup -- that coupling is the bug this
   * replaced, and validate-difficulty fails if any of those names appear in
   * this method.
   */
  private pressureScale(): number {
    const fromWaves = (this.wave - 1) * PRESSURE_PER_WAVE;
    const fromTime = (this.clock / 60) * PRESSURE_PER_MINUTE;
    return clamp(1 + fromWaves + fromTime, 1, PRESSURE_CAP);
  }

  /**
   * Sustained damage per second actually LANDING on one target dead ahead.
   *
   * Distinct from playerDps(), which sums every lane whether or not anything
   * is in it. That difference stopped being academic once the ladder went
   * wide: LEDGER STORM with three barrels fires eleven lanes and reads 244
   * raw dps, while 66.7 of it reaches a single enemy -- the rest is going
   * past on both sides. Anything comparing two guns' STRENGTH has to use this
   * one, or a gun is credited for shots that miss.
   */
  private centredDps(targetWidth = NARROWEST_ENEMY): number {
    const weapon = this.currentWeapon();
    const reach = targetWidth / 2 + this.projectileDef(weapon.projectileKey).hitbox.w / 2;
    let damage = 0;
    for (const lane of this.currentVolley()) {
      const offset = Math.abs(lane.offsetX);
      if (offset <= reach) damage += weapon.damage;
      else if (weapon.splash && offset <= weapon.splash) damage += weapon.splashDamage ?? 0;
    }
    return damage / weapon.fireRate + this.twinSeekerDps();
  }

  /** Sustained damage per second this loadout puts out. */
  private twinSeekerDps():number {
    return this.fighterReady&&this.campaignArmory?fighterTwinSeekers(this.campaignArmory.state,this.playerDef().fireRate/DEFAULT_SHIP.fireRate)?.dps??0:0;
  }

  private playerDps(): number {
    const weapon = this.currentWeapon();
    return (this.currentVolley().length * weapon.damage) / weapon.fireRate + this.twinSeekerDps();
  }

  /**
   * The boss snapshot. Sampled at spawn and never again.
   *
   * Only `startBossIfReady` and the Gary Fog entrance may call this. Anything
   * that reads it per-frame is back to handing the player's upgrade straight
   * back as hit points.
   */
  private loadoutScale(target?: BossDef): number {
    // Measured against the hull it is about to be applied to, not against the
    // raw volley.
    //
    // Raw playerDps() counts every lane whether or not it can reach anything.
    // Once barrels started widening the pattern past a boss's own hull, that
    // made the third barrel a PENALTY: the boss grew by lanes that were flying
    // past it on both sides. Measured across four bosses and nine rungs, the
    // third barrel pushed BB SHOT's fight from 12.3s to 17.2s and LEDGER
    // STORM's from 12.3s to 19.4s -- a pickup that made the fight longer,
    // which is the CLARITY LANCE complaint wearing a different hat.
    //
    // Scaling on the damage that actually lands keeps a boss fight the length
    // it was tuned to be at every barrel count.
    const width = target ? (target.hitbox?.w ?? target.draw.w) : NARROWEST_ENEMY;
    return clamp(this.centredDps(width) / BASE_PLAYER_DPS, 1, FIREPOWER_CAP);
  }

  /**
   * The volley this loadout actually fires.
   *
   * Carries the #113 fix, generalised: on an EVEN gun the first barrel goes
   * down the MIDDLE, and only then do pairs go on.
   *
   * "When you get 5 the sixth makes the auto cannon split into 2 rows of 3.
   * It loses power and doesn't hit anything in the middle of the fire
   * pattern." Both halves were true and they were one fault. Pairs-only kept
   * the gun symmetric but could never fill the centre, so a four-beam gun plus
   * a barrel fired -26,-17,-6,6,17,26: three each side, with the widest gap in
   * the pattern sitting exactly where the player was aiming.
   *
   * It also meant an even gun could never reach MAX_VOLLEY. Seven is odd and
   * pairs move in twos, so QUAD stopped at six and its second and third barrel
   * pickups bought nothing at all. The centre beam is what makes the last slot
   * spendable, which is why one rule fixes the hole and the dead pickups at
   * once.
   *
   * Lanes are parallel. Barrels used to fan outward 0.045rad per pair, and an
   * angle becomes width over distance: a three-barrel gun swept 75% of a
   * portrait screen by the time its shots reached the top. Nothing the player
   * can equip sprays -- the volley that leaves the muzzle is the volley that
   * arrives.
   */
  private currentVolley(): WeaponShotDef[] {
    // The campaign armory fires its stage pattern exactly as authored. Barrel
    // expansion is the ARCADE ladder's mechanic; Chapter One progresses the
    // Earth fighter through families and stages instead, and running its
    // patterns through the barrel loop would be this branch quietly rewriting
    // a system it is not part of.
    if(this.fighterReady&&this.campaignArmory){
      const authored = this.campaignArmory.weapon.shots;
      if (this.chainPayoffClock <= 0) return authored;
      // The x10 payoff reaches the campaign gun too (round 7):
      // one extra pair outside the authored pattern, for the
      // payoff seconds only — the saved pattern is untouched.
      const widestAuthored = Math.max(...authored.map((shot) => Math.abs(shot.offsetX)), 0);
      const offsets = [...new Set(authored.map((shot) => Math.abs(shot.offsetX)))].sort((a, b) => a - b);
      const step = offsets.length > 1 ? offsets[offsets.length - 1] - offsets[offsets.length - 2] : 9;
      return [...authored, { offsetX: -(widestAuthored + step), angle: 0 }, { offsetX: widestAuthored + step, angle: 0 }];
    }
    const weapon = this.ladderWeapon();
    if (this.barrels <= 0) {
      if (this.chainPayoffClock <= 0) return weapon.shots;
      const widestBase = Math.max(...weapon.shots.map((shot) => Math.abs(shot.offsetX)), 0);
      return [...weapon.shots, { offsetX: -(widestBase + weapon.laneStep), angle: 0 }, { offsetX: widestBase + weapon.laneStep, angle: 0 }];
    }
    const shots = [...weapon.shots];
    const widest = Math.max(...weapon.shots.map((shot) => Math.abs(shot.offsetX)), 0);

    // On an even gun the FIRST barrel goes down the middle; the rest go on in
    // pairs.
    //
    // "When you get 5 the sixth makes the auto cannon split into 2 rows of 3.
    // It loses power and doesn't hit anything in the middle of the fire
    // pattern." Both halves were true and they were one fault. Pairs-only kept
    // the gun symmetric but could never fill the centre, so a four-beam gun
    // plus a barrel fired -26,-17,-6,6,17,26: three each side, and the widest
    // gap in the whole pattern sitting exactly where you are aiming.
    //
    // It also wasted a barrel. Measured on the shipped code, QUAD went
    // 4 -> 5 -> 7 -> 7 beams: the centre beam makes the second barrel worth
    // buying, but the third had nowhere to go, because pairs move in twos and
    // MAX_VOLLEY was odd at seven. Only the THIRD barrel was dead -- an
    // earlier note here claimed the second was too, which the owner corrected
    // against the code. MAX_VOLLEY is 11 now, so the third barrel buys a pair
    // and QUAD reads 4 -> 5 -> 7 -> 9.
    let pairs = this.barrels;
    if (!weapon.shots.some((shot) => shot.offsetX === 0) && shots.length < MAX_VOLLEY) {
      shots.push({ offsetX: 0, angle: 0 });
      pairs -= 1;
    }
    for (let pair = 1; pair <= pairs; pair += 1) {
      // A pair goes on together or not at all, so the gun stays symmetric.
      if (shots.length + 2 > MAX_VOLLEY) break;
      const offset = widest + weapon.laneStep * pair;
      shots.push({ offsetX: -offset, angle: 0 });
      shots.push({ offsetX: offset, angle: 0 });
    }
    // The x10 payoff (round 7): one extra pair outside
    // everything the ladder built, for the payoff seconds.
    if (this.chainPayoffClock > 0 && shots.length + 2 <= MAX_VOLLEY) {
      const outer = Math.max(...shots.map((shot) => Math.abs(shot.offsetX)), 0) + weapon.laneStep;
      shots.push({ offsetX: -outer, angle: 0 });
      shots.push({ offsetX: outer, angle: 0 });
    }
    return shots;
  }

  private projectileDef(key: string): ProjectileDef {
    return PROJECTILES[key] ?? PROJECTILES.bb_shot;
  }

  /**
   * No fallback. This used to return PICKUPS.weapon_upgrade for any key it did
   * not recognise, which meant a typo or a stale save turned some other drop
   * into a free barrel -- the gun changing on a pickup that was never a gun
   * pickup. An unknown key is now nothing at all, loudly, in the debug log.
   */
  private pickupDef(key: string): PickupDef | null {
    const def = PICKUPS[key];
    if (!def) debugLog.log('combat', 'unknown pickup key', { key });
    return def ?? null;
  }

  private currentStage(): StageDef {
    // The launch reveal precedes encounter spawning; it still belongs in orbit.
    const missionStageKey = this.earthEncounterDirector.stageKey
      ?? earthFlightEncounterFor(this.missionDirector.currentAct?.key ?? '')?.stageKey;
    if (this.missionDirector.activeMission && missionStageKey && STAGES[missionStageKey]) return STAGES[missionStageKey];
    // A guardian act has no authored encounter, so it reaches here with no
    // stageKey. Falling on through lands it on the WAVE ladder, which put the
    // Behemoth and the Destroyer in `data_canyon` -- a location Level 1 never
    // visits -- for the length of each fight.
    //
    // This replaces a hand-written `gary_fog` branch rather than adding two
    // more beside it. Every guardian carries the stage of the act it follows,
    // Gary's included, so his behaviour is unchanged and the next act inserted
    // without a stage is a gate failure instead of a silent wrong background.
    if (this.missionDirector.activeMission) {
      const guardianStage = guardianPlanFor(this.missionDirector.currentAct?.key)?.stageKey;
      if (guardianStage && STAGES[guardianStage]) return STAGES[guardianStage];
    }
    if (this.missionDirector.activeMission && ['regulatory_warship', 'boarding'].includes(this.missionDirector.currentAct?.key ?? '')) return STAGES.regulatory_outpost;
    for (let index = STAGE_LADDER.length - 1; index >= 0; index -= 1) {
      if (STAGE_LADDER[index].minWave <= this.wave) return STAGE_LADDER[index];
    }
    return STAGE_LADDER[0];
  }
}

/** Trim a label with an ellipsis so it never spills out of its box. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut}…`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function box(actor: Actor, scale: number): Rect {
  return { x: actor.x - (actor.w * scale) / 2, y: actor.y - (actor.h * scale) / 2, w: actor.w * scale, h: actor.h * scale };
}

function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Circular hit test with a few px of thumb forgiveness past the drawn edge. */
/**
 * Rotate `from` toward `to` by at most `step`, taking the shortest way round.
 * Exported so the duel's turning can be tested directly: the wrap-around is
 * exactly the part that is easy to get wrong and invisible in a screenshot.
 */
export function turnToward(from: number, to: number, step: number): number {
  let delta = to - from;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return from + clamp(delta, -step, step);
}

/** True on the ?log / ?debug routes, where the developer panels belong. */
function hasDiagnosticsFlag(): boolean {
  try {
    const params = new URLSearchParams(location.search);
    return params.has('log') || params.has('debug');
  } catch {
    return false;
  }
}

function inCircle(circle: { cx: number; cy: number; r: number }, x: number, y: number): boolean {
  return Math.hypot(x - circle.cx, y - circle.cy) <= circle.r + 6;
}

function inside(rect: Rect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pct: number, color: string): void {
  ctx.strokeStyle = 'rgba(216,255,232,0.55)';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.max(0, Math.min(1, pct)) * (w - 2), h - 2);
}
