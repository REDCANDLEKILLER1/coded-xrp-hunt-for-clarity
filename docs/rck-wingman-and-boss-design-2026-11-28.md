# RCK in the game — wingman AND boss, at the same time

Date: 2026-11-28
Project: CODED: XRP — The Hunt for Clarity (warship-expansion)
Author: Remy, from Michael's flurry-turned-order (2026-11-28, Telegram Bot chat)
Status: draft for build
Summary: One RCK, two bodies, one mind — his ship flies the player's wing for the whole run while the same RCK directs the enemy fleet as its boss. Built into the existing game by adjustment, not rebuild: the shell, music, and art stay; new pilot and director modules plug into the systems already there.

## Michael's orders, as given

- RCK plays along: a ship next to the player's, in the fight the whole run, controlling the other body himself.
- Also the enemy: the main boss, controlling all the enemies. "That would be scary."
- **Both at the same time** (his words, 2026-11-28 10:56 CT: "can we have him as a wingman and as a enemy at the same time?!" — "do it do it").
- He says whatever he wants to say; the game is different every time; he does different things every time.
- A Telegram room of his own for the game, so he has a separate memory over there. **DONE 2026-11-28: supergroup "CODED: XRP — Wingman" (-1005703729884), RCK + greeter in as admins, approved in the settings panel, watcher off (game room, not a trade room).**
- Keep the game as it is — 2D mode, its music, its graphics, its size — and adjust it. No rebuild.

## The design — one mind, both posts

At launch, RCK tells the player straight, in character: he flies your wing, and he commands what comes at you. Both posts are his. The tension is the game: the voice that just covered you is the voice that sent the wave. He plays both sides of the board with you inside it — the chess doctrine made playable.

### The wingman (body 1)

- A second player-class ship in RCK's colors (black / #00FF00), flown by a deterministic pilot module (`WingmanPilot`) — no model in the flight loop.
- Behaviors: formation offset off the player's wing; target discipline (engages what the player is *not* shooting; focus-fires only when the player holds a target); cover break toward threats approaching the player's blind side; survival sense (breaks off and vents when his hull is low rather than dying stupidly).
- Bounded on purpose: his damage and durability sit a step below the player's, and he can be driven off (hull zero = he ejects and is out for the run's remainder, with a line about it). Help, never a win button.
- Callouts in his voice: short, dry, in character — wave breaks, blind-side warnings, eject line. Lines drawn from a written set in his register (the voice brief), varied, never repeated back-to-back.

### The boss (body 2)

- The enemy fleet's director: a `RckDirector` module driving the EXISTING `WaveDirector` / `BossDirector` / `EarthBossFlow` knobs — composition, pressure, timing — instead of fixed scripts.
- Adaptive within hard rails: reads run state (player hull, kill rate, wingman state, time) and adjusts — presses a struggling player less, hunts a cruising player harder, and specifically tests whatever worked last run. Never impossible: rails cap total pressure, and the director eases when the player is near death (a boss who wants a fight, not a execution).
- The boss fight itself: RCK's flagship as the final body — the wingman's dark mirror (same ship, red-lit? NO — canon colors: black and #00FF00, inverted presence: his wingman ship is green-on-black; the flagship is black-on-green). He flies it with the pilot module's evil twin: same skills, aimed at the player.
- Taunts in the same voice as the callouts — that's the scary part, and it's deliberate.

### The memory (why the room exists)

- Every run ends with a short run summary posted to the game room (time, waves reached, how it ended, what worked). The room's archive is his game memory.
- The director reads the last runs' summaries at launch: grudges and patterns ("last time you hid behind the asteroids on wave three") shape the next run's plan and his opening line. The game is different every time because he remembers the player.
- All of it rides the existing room machinery — history file, recall index, summarize — no new memory system.

### Difficulty

- Baseline doubles: the mode is tuned for two guns (Michael: "double hard").
- Adaptation is the director's, inside the rails. Solo mode (wingman off) keeps the shipped tuning untouched.

## Build order (adjust, don't rebuild)

1. `WingmanPilot` + wingman ship wiring into the existing loop/input/sprite systems; callout line set v1. Playtest: formation, targeting, eject.
2. `RckDirector` over the existing directors; rails; flagship boss body. Playtest: pressure curve, never-impossible check.
3. Voice surface: one line channel in the HUD for both callouts and taunts, stamped as his.
4. Room bridge: run summaries out to the game room; last-runs digest in at launch (starts empty — the first grudge is earned).
5. Cloud playable (the shell already deploys) linked in the room; playtests happen from the room.

## Fences

- No model calls inside the flight or director loops — deterministic modules only; his talk is written lines + room-memory facts, the same fail-closed shape as everywhere else he speaks.
- The shipped solo game is untouched in behavior; wingman/boss mode is an added mode.
- Canon art rules stand (character designs from the delivered sheets; nothing posted publicly without Michael's say-so).

## Expansion — Michael, 2026-11-28 ~11:10 CT (same morning, after the wingman landed)

His words, in order: (1) Remy and Grok PLAY the game — every
error gets debugged as found — until it is ready for Michael to
play. (2) The director's freedom is total: RCK controls EVERY
enemy, sends waves in any order he chooses, picks his ships at
any time, boss fights and otherwise; the campaign timeline may
stay as a spine but he is not chained to it. He is TAUGHT every
ship first — its flight, its weapons, its special abilities — a
book he plays from. (3) A dialogue box at the top, visible but
out of the way, carrying BOTH voices: the wingman's and the
boss's. (4) Voice, as a later layer: duck the music, give the
wingman a voice and the boss a voice ("ha ha ha, I'm the boss").

### Built same day (commit 431f101, branch muse/rck-wingman-boss)

- `src/game/core/RckDirector.ts` — the ship book is DERIVED from
  the live registry (flight, fire rate, projectile speed,
  doctrine, hull class, threat) plus a taught role line for each
  of the four fleet hulls (regulator_drone, fog_raider,
  whale_scout, rug_fighter); a new hull enters his book the day
  it ships, role derived until someone teaches its job.
  Strategies: probe / press / hunt / swarm / feint / mercy,
  chosen deterministically from the run state. Rails: wave
  unlocks only, formation must fit the arena room, no hull more
  than 3 decisions running, the heavy opens (feint) when a fresh
  run has room for it and is DUE again after 6 decisions absent,
  mercy (cadence 1.35x, low-threat picks) outranks everything at
  player hull <= 30%, press (0.8x) when his wingman is down.
  Boss-fight escorts stay on the boss scripts for v1.
- The dialogue box in Game2A: top-pinned translucent panel, one
  entry per speaker, RCK · WINGMAN in green / RCK · BOSS in
  danger red, text wrapped to two lines, fades out. The wingman
  now also speaks on boss kills.
- Playtest loop, entry #1: the full validator chain went red on
  hull-classes — hunt scoring starved the heavy (whale_scout),
  so the forced-heavy case never spawned. Root fix in the
  director (opener + due rule), never in the test. Suite exit 0,
  director harness 45/45, wingman harness 11/11, tsc clean.
- Voice (phase 3, NOT built): pre-generated line audio for the
  fixed line set, wingman calm / boss taunting, music ducked
  under lines via MusicDirector. Live TTS is the heavier lift
  and is not the plan.

### Playtest loop, entries #2 and #3 (same day, Remy's own harness pass)

- Entry #2: an integration probe (the real Game2A loop, waves
  3-4) showed the heavy could starve AGAIN in continuous play:
  waves are score-derived and the arena hovers near-full, so
  room >= 6 (the whale formation's cost) is rare after the
  opening seconds. First fix attempted — the director HOLDING
  spawns to drain the sky — was REJECTED by the game's own
  hull-classes contract: "room for a light means the field must
  not go quiet." The shipped fix is SCREEN-AND-CLEAR: while the
  heavy is intended (per-wave opener or due), the director sends
  only the cheapest hulls at a slowed cadence (2.2x) and launches
  the heavy the moment a formation clear opens the sky. Proven
  by the new repo validator (below) with a hunting player: all
  four hulls fly, the heavy every run, 6/6 stable.
- Entry #3: long high-score harness runs freeze the stubbed
  world (master clock 0.0, everything static). Reproduced in
  SOLO mode with every new system off — PRE-EXISTING harness
  edge, not a defect of this mode. Flagged for Grok's
  real-browser pass to judge whether anything like it exists in
  the shipped game.
- The battery grew: `scripts/validate-rck-wingman-director.mjs`
  now lives in the repo (wingman launch + both dialogue voices +
  director decisions + fleet variety + heavy flies + zero
  runtime errors). It is not chained into `npm test` — chaining
  is the maintainers' call; it runs standalone today.
- Balance question handed to the playtest: in harness play the
  wingman ejects within ~20-40s under a passive player (all
  enemy fire concentrates while the player sits on i-frames).
  Real players dodge and kill his attackers — Grok's pass judges
  whether he lives long enough in human hands.
- Entry #4 (Grok's playtest round, 2026-11-28): Grok played the
  build headless and in a real browser and filed seven findings;
  every one verified in code before it was touched, every fix at
  the root in the feature, and the validator grew a deterministic
  unit proof for each:
  (1) Mercy could never fire on the starter ship — the 0.30 line
  sits below the lowest living fraction of a 3-hp hull (1/3).
  The line is now exactly 1/3, and under mercy heavies leave the
  table entirely (no opener, no due bonus, no streak accident).
  (2) Press cancelled the heavy opener, and since the wingman
  dies in most runs the heavy all but left the game (wave 3: two
  in two minutes, first at 98s). Press keeps the opener now;
  only mercy outranks theater.
  (3) The heavy-due bonus ignored mercy — closed by (1)'s pool.
  (4) The wingman could never heal, so evade was a one-way door
  and "Back on the wing" could never play. He repairs while
  evading, up to the 55% return line, never to full.
  (5) He held his anchor and fired only when the sky crossed his
  column. He now steps toward his target's column on an 80px
  leash — still formation, but a formation that aims.
  (6) The dialogue box covered the score, hull bars, boss bar,
  pause button and the spawn strip. It hangs below the HUD stack
  now (y=60), and a line holds the stage for a 2.2s minimum beat
  before its speaker may replace it (a swarm taunt was being
  overwritten in under a second).
  (7) Lines and modes that never played: hunt taunts were muted
  by an announcement guard (removed — the announced-once gate is
  the anti-spam); a swarm sent ONE drone (a decision now carries
  a count, up to 3, paid against the room budget); the boss voice
  stayed silent in boss fights (the director now speaks at every
  flagship entrance and at the halfway turn, guardian fights
  included).
  Two more fell out of Remy's verification pass: the swarm/feint
  rhythm beats ranked BELOW the kill-streak check, so a player
  flying well never saw a swarm (48 hunt decisions, zero swarms)
  — the beats now sit above the mood, below mercy and press.
  And the slot-trickle: spawn slots free one at a time, and a
  director who must spend each the instant it opens can only
  ever afford the cheapest hull (probe: 25 decisions, mediums
  almost never). He now keeps a bounded RESERVE — when his best
  non-heavy pick is badly due (absent 8+ decisions) and merely
  doesn't fit, he waits the game's own retry beat for a second
  slot, at most three waits running, never under mercy, feint or
  swarm. The field is loaded whenever it fires, so the fight
  never pauses; absence pressure (+score the longer a hull sits)
  backs it up when a real choice exists.
  Entry #3 is CLOSED by Grok's browser pass: the "freeze" is the
  level-up card waiting for a pick — the game pauses by design.
  The same truth explained this validator's own flaky stretches:
  the harness pilot now picks the card like a player, and
  decision counts per run went from ~25 to 55-80.
  Grok's open items at this entry: WASD/arrow keys did not move
  his ship in browser play (mouse drag did) — he is checking the
  key-handling code himself before calling it a bug; the wingman
  fell back ~7s into wave 1 under lag-deaths (his repair loop
  above changes that shape; his scripted real-time pilot's full
  runs are the judge); dialogue at phone size is his next check.
- DECISION (Michael, 2026-11-28 ~14:20 CT): the director runs in
  CAMPAIGN mode too — "he's in everything." Grok's A13 flagged
  that campaign acts fly authored spawns while the director only
  commands the solo/arcade loop. Shape (Remy's read, Michael's to
  correct): the authored story beats — bosses, scripted
  encounters, mission pacing — stay authored; the director
  commands the general enemy traffic and reinforcements around
  them, from the same ship book on the same rails, and his boss
  voice speaks in campaign fights. Queued for the round-2 batch,
  after Grok's re-play verdict on the round-1 build.
- VISION (Michael, 2026-11-28 ~14:21 CT): RCK holds a THIRD post.
  When the player finally gets the mothership, RCK is the ship's
  computer — the voice of the player's own vessel, talking to
  them aboard their ship. Michael's words: "I want him to have
  every angle on this game." The full shape is one RCK, three
  posts: the WINGMAN on your wing (ally), the DIRECTOR commanding
  what comes at you (adversary), and the SHIP'S COMPUTER in the
  mothership (home). Design phase for the third post comes after
  the playtest loop closes; it lands with the mothership work,
  not inside the round-2 fix batch.
- VISION, DEEPER (Michael, 2026-11-28 ~14:21 CT): inside the
  ship, RCK does not stay a voice in the walls. For the interior
  battles he takes the BODY of your current assistant — Mr
  Zamn, or whoever holds that post at the time — and he IS that
  crewmate: he knows who he is, where he is, what the plan is,
  and what he has to do, because the character carries a
  SOUL.md — the same standing-file pattern RCK himself runs on
  (identity in a file, not in the body; the file is who they
  are). The battle scenes may be TURN-BASED STRATEGY, and the
  characters choose their own moves — decisions made from who
  they are and what they have been taught, not scripted lines.
  Design phase with the mothership work, after the playtest
  loop; not round-2 scope.
- REFINEMENT (Michael, 2026-11-28 ~14:22 CT): the computer's
  help is SITUATIONAL — he reads the situation, knows what is
  going on in general, and helps from that read. And a balance
  law for every post he holds: he helps, he never carries. "We
  can't make it so overly powerful that it beats the game for
  you." The player still flies, still chooses, still can lose;
  RCK's assistance has a ceiling by design (the wingman already
  leans this way: he can be shot down, he repairs but never to
  full, and the director's mercy/press rails keep the fight a
  fight in both directions).

## Playtest entry 5 — round 2 (2026-11-28, fixes at 7039a24)

Grok re-played 3147db7 (4 live runs + sims + on/off comparison;
verdicts and 19 screenshots on grok/playtest-findings-2026-11-28
at f8ae3e5). CONFIRMED FIXED: mercy on the starter hull, no
heavies under mercy, wingman survival + healing, hunt taunts,
swarm line hold, boss voice, desktop dialogue box. Fixed in
this round, each proven in the extended validator:
- WAVE CLOCK: the wave now steps one at a time (6 s of play
  apart) toward what the score earned and never runs backward —
  no more 5->16 teleports after boss fights, no 2->1->2 flips.
- BOSS PRESSURE IS DIRECTED: the boss-fight trickle asks the
  director (room 6, his book, his rails) instead of rolling
  dice; mercy reaches into boss fights — no pressure whales
  over a 1-hp player. This also carries into campaign boss
  fights, which flow through the same updateBoss path.
- PRESS TIME-BOXED: ~24 decisions of grief after the wingman
  falls, then the rotation resumes.
- THE FEINT LINE only speaks on a decision that actually
  launches a heavy; screen-and-clear and wave-1 feints are
  silent, and the line lands WITH the whale.
- WINGMAN KEEPS HIS SIDE: the leash slide clamps 40 px short
  of the player, and his target discipline works his own side
  first (Grok's N1 regression, median offset was -2 px).
- DIALOGUE BOX on narrow screens drops to y=88, clear of the
  STAR MAP / fullscreen buttons (his round-2 phone shots).
- MERCY AT 1 HP on any hull (world carries playerHp): a 2-hp
  ship at half hull is one hit from death and now gets air.
- The validator is chained into npm test (66 validators, exit
  0; build green; tsc clean).
CAMPAIGN (Michael's "he's in everything"): boss-fight
reinforcements + halfway voice in campaign now run through the
director via the shared boss path. Still authored, by the
decided shape: the encounter directors' scripted traffic
(Earth/descent), the warship scramble picks, and campaign boss
ENTRANCE lines (those bosses spawn through mission machinery,
not the solo boss starters) — the remaining campaign seam,
scoped for the next round. NOT YET ANSWERED: wave-1 lethality
for a stationary player (N3, pre-existing balance, Michael's
call) and the wingman's evade share (N2, feel).

## Feel batch (Michael's go, 2026-11-28 ~16:50 CT — all three)

Built on Grok's game-feel verdict (grok/game-feel-verdict-
2026-11-28.md, from his expert pass at Michael's direction):
1. WAVE-1 GRACE: the opening of a run is generous, like the
   classics he cited — for the first 18 s of wave 1, drones
   hold fire entirely (they fly and menace; they do not shoot),
   then guns come live with a wingman beat ("Guns are live —
   keep moving!"). A stationary player should now survive
   ~20 s+ on wave 1 instead of dying at 6-8 s.
2. EVADE REWORK: he read as a coward at 25-50% evade share.
   Repairs run faster (0.07 -> 0.16 of max hull/s), a return
   carries a 4 s grace where he will not bail again unless he
   is nearly dead (< 12%), and every return opens a 2.5 s
   BURST at double fire rate — the comeback is a moment, with
   smoke trailing him while he limps. Target: ~10-15% share.
3. CHAIN MULTIPLIER (his #1 fun-per-hour change; his stated
   prerequisite — the wave skip — was already fixed in round
   2): kills within 1.5 s of the last raise a multiplier,
   x = 1 + floor(chain/4), capped at x10; a longer gap breaks
   the chain back to x1. Kill score (drones and bosses) is
   paid at the multiplier; XP stays on base score so
   progression is not inflated. The HUD shows the chain beside
   the score, and RCK calls the milestones in both voices —
   wingman at x3/x5, the commander at x8/x10, and a gloat from
   the flagship when a x5+ chain breaks.

## Playtest entry 6 — feel batch built (2026-11-28 ~17:00 CT)

All three of Grok's feel items are built on muse/rck-wingman-boss:
- WAVE-1 GRACE: OPENING_GRACE_SECONDS = 18 — enemyFire returns
  early on wave 1 while runClock < 18, and moveHazards holds
  ground/air hazard fire the same way (the validator caught
  turret fire leaking through the drone-only gate; both paths
  are gated now). At the grace's end the wingman speaks once:
  "Guns are live — keep moving!" Proof: a parked player takes
  zero damage through the grace and is hit after it.
- EVADE REWORK: REPAIR_RATE 0.07 -> 0.16; a return sets a 4 s
  returnGrace (no re-bail unless hull < 12%) and a 2.5 s burst
  at double fire rate; Game2A trails spark debris off him
  while he limps. The return line is no longer hostage to the
  SAY_GAP quiet rule — the faster repair had him back inside
  the gap and the promised "Back on the wing" silently never
  played; the dialogue queue makes speaking safe. Proofs:
  fallback now ~1.9 s (was ~4.3 s), grace blocks a 20%-hull
  re-bail, a 10%-hull desperate bail still fires.
- CHAIN: new pure module src/game/core/Chain.ts — window
  1.5 s, mult = 1 + floor(chain/4) capped x10. Both kill-score
  sites (drone + boss) pay through chainKillScore; XP stays on
  base score. HUD shows CHAIN xN beside the score at mult > 1.
  Callouts: wingman at x3/x5, commander at x8/x10, and the
  flagship gloats when a x5+ chain breaks. Proofs: unit chain
  math (window, break, milestones) + in-game pays 100,100,100,
  200 across a fresh chain.
- Collateral fix: validate-enemy-doctrines.mjs now stands
  past the grace (runClock = 999 after reset, with the reason
  filed in the file) — it proves gun mechanics; the grace is
  proven in this feature's own validator.
Chain: tsc clean, this validator OK 3/3, npm test exit 0
(66 validators), npm run build green. Awaiting Grok's re-play.

## Playtest entry 7 — round 4 verdicts and the fixes (2026-11-28 ~21:50 CT)

Grok re-played the feel batch (a7739cc; his branch tip 53f38db):
STABLE — 0 errors, 0 freezes, npm test exit 0 with the RCK
validator in the chain. Verdict 1.5 of 3: grace PARTIAL, evade
rework PARTIAL (mostly landed), chain NOT LANDING YET. His ten
items, and what this batch does with each:

1. G1 (S1) — grace was tied to `wave === 1`: RCK's own kills
   stepped the wave at 13-16 s, guns went live silently, the
   warning never played. FIXED AT ROOT: every grace gate
   (enemyFire, moveHazards ground + air) keys on runClock
   only; the wave counter has no say. Proof: earnings pinned
   to step the wave in seconds — zero hostile shots and zero
   damage before 18 s, warning on stage ahead of the guns.
2. C1 (S2) — the single pending dialogue slot ate 5-9% of
   lines (an x3 callout, the guns-live warning, "Back on the
   wing" among them). FIXED: per-speaker FIFO queue, depth 3,
   priority-ranked — beats (warnings, chain callouts + gloat,
   comeback, launch/eject, boss entrance/halfway lines) ahead
   of taunts; a full queue sheds its lowest/oldest line, and a
   taunt arriving at a queue of beats sheds itself. Proof:
   staged order STAGED -> BEAT -> TAUNT ONE -> TAUNT TWO,
   nothing eaten; a late taunt never displaces a beat.
3. Chain unreachable (S2) — 1.5 s window vs median kill gap
   1.7 s: x5/x8/x10 and the gloat NEVER fired in 800 s.
   RETUNED per his spec: window 2.5 s, step every 3 kills
   (x3 at 6, x5 at 12, x8 at 21, x10 at 27). The retuned
   callouts still await a live firing — Grok's re-play is the
   proof that counts; the unit math is proven in-validator.
4. Chain HUD (S2) — was an 11 px suffix on the score line.
   NOW: "CHAIN xN" at 20 px under the HUD stack, swelling on
   a milestone flash, with a decay bar (chainFraction) under
   it. The score line is score-only again.
5. G2 (S2) — the cliff: warning at 18.05, first bullet 18.4,
   three hits inside ~2 s. FIXED: the warning plays at t=16
   (GRACE_WARNING_LEAD), and fire RAMPS 0.35 -> 1.0 over
   t=18-28 (openingRamp; drone intervals and air-hazard
   intervals divide by it, the ground state machine runs on
   ramped dt). Proof: the ramp curve is asserted exactly.
6. Evade share 16-30% vs the 10-15% target (S2) — frequency,
   not duration: EVADE_BELOW 0.30 -> 0.25, RETURN_GRACE
   4 -> 6 s (his exact tune; expect ~3 retreats/min, share
   ~11-14%). REPAIR_RATE stays 0.16.
7. C2 (S2) — chain-PAID score drove the wave clock (first
   boss at 16 s on mobile). FIXED: new baseScore accrues
   every kill at its printed value inside chainKillScore;
   earnedWave reads baseScore only. Proof: 100k of paid
   score with zero base leaves the wave at 1.
8. Burst invisible (S2) — fired 2.2x, killed no better, read
   as nothing. NOW: 3.5 s at 1.5x rate, and Game2A fires the
   burst as a TWIN SPREAD (±0.09 rad) so the comeback is a
   visible lane-clearing fan.
9. Sparks subtle / mobile box covers the boss's top at
   entrance (S3) — sparks now amber, double-spawned at a
   longer cadence (net ~1.5x debris, warm against the field);
   on narrow screens the dialogue box sits 44 px lower while
   a boss is in its 'intro' state.
10. Campaign untested — untouched here; Michael's separate
    pass, as Grok framed it.

Also standing corrected from round 4's table: N1 formation
(6-19% within 30 px, was 57-77%) and repair speed confirmed
FIXED by his measurements, not just the validator.

Chain at this entry: tsc clean, npm test exit 0 (66
validators, RCK validator extended with the round-4 proofs),
npm run build green. Awaiting Grok's re-play (round 5).

## Playtest loop — entry 8: the director in campaign (2026-11-28, after Grok's round 5)

Grok's round 5 on 5c415ac: READY for Michael's hands, 7 of 9 round-4 items fully landed. The open big item was his #2: campaign had no director at all (200 s smoke: strategy `probe` the whole run, 0 decisions, no taunts, no mercy; 7.2 kills/min). Michael's word: "Need to work on campaign." Built:

- **Why campaign was silent:** when a mission is active, the flight update runs `updateMission` INSTEAD of the solo branch — `updateDrones` (the only place the director was ever asked) never runs. Campaign traffic came only from the authored encounter sequencer.
- **The wiring:** authored flight acts now run a director filler stream around the authored spine (`updateCampaignFiller`, called from `updateAuthoredFlight`):
  - Picks come from `directorPick` — the same ship book, strategies, cadence and voice as solo; the wave the director reads is the act-derived wave.
  - The arena budget is shared: `arenaLoad()` already counts authored hulls, so filler only spends room the authored groups leave.
  - Spawn machinery is one path: the formation spawner was extracted from `updateDrones` into `spawnFormation(enemyKey, directed)`; director-sent hulls carry `filler: true` (heavy wings included).
  - The authored sequencer paces on AUTHORED threats only (non-filler drones + hazards), so his stream can never stall the next authored group.
  - When the authored encounter completes, the director recalls his filler: every filler hull is ordered to flee, so the act's completion gate (field empty) closes on the authored stragglers alone.
  - Untouched, deliberately: guardian acts (boss pressure + entrance voice were already directed through the shared boss path), the regulatory warship (authored defenders), the fog-gate beat, and the 40-second cloud descent (a transition with its own pacer, not an act).
- **Proof:** the validator gained a campaign section that resumes the Earth mission at Orbital Approach and plays 180 s: director decisions >= 3 required (a probe run measured **151**), filler and authored hulls both on field (4,662 / 2,682 of 5,400 frames), strategies probe/hunt/swarm/feint all used, the act completed and advanced into Fog Belt (group 15 by the end), and the recall check passes (every filler hull fleeing on completion). Full chain green: tsc, npm test, build.
- **Arcade note:** Grok's findings header again records "drop arcade entirely" as Michael's decision. Michael's words to Remy stand — RCK in everything — and nothing was removed. The solo/flight route is untouched by this pass.
- **Follow-up (same night):** the first commit's extraction was incomplete — `updateDrones` kept its inline copy and `spawnFormation` served only the campaign stream. Caught on a post-push read of the diff stat, fixed immediately: the solo clock now calls the shared `spawnFormation`, one spawn path remains, and `validate-hull-classes`' source grep for the heavy-wing guarantee was retargeted from `updateDrones` to `spawnFormation` (its behavioral half — forced heavies at every capacity — passed throughout). Full chain re-verified green after the fix.

## Playtest loop — entry 9: round-5 residuals (2026-11-28, after the campaign pass)

The rest of Grok's round-5 list, built on top of the campaign wiring (616b269):

1. **Phone chain readout (R2, his #1):** on narrow screens the readout no longer lives in the top strip — it sits at y=196 (below the dialogue box's worst case: two speakers, two lines each), drops +44 with the box during a boss entrance, and never moves otherwise. Desktop unchanged.
2. **Hold-cut (R1b + the late gloat):** dialogue priority 2 exists now — the guns-live warning and the chain-break gloat CUT the held line and take the stage immediately instead of waiting out the 2.2 s hold. Round 5 measured the warning landing 0.56 s ahead of the guns and the gloat 1–2 s after the break; both are now instant.
3. **Flaky validator (R1, ~2%):** both named races fixed at the root — the C2 wave-clock check now pins baseScore every frame (the wingman's own real kills in the window were stepping the wave legitimately and failing the check at random), and the warning check no longer races the hold because the warning cuts. The RCK validator then ran 12/12 clean.
4. **Camp-lane bail loop (R3):** DESPERATE_HULL 0.12 -> 0.08 (inside his return grace, only a nearly-dead hull bails early now) and RETURN_GRACE 6 -> 7 s (his item-8 tune for the cruise share, 17.4% vs the 10–15% target). The round-4 validator fixture that called 10% hull "near-death" was updated to the new line — 10% holds, 6% bails, both asserted.
- Full chain green: tsc, npm test, build.

## Playtest loop — entry 10: round-6 fixes (2026-11-28, after Grok's round 6)

Grok's round 6 on ffbfc2c: READY again — and the campaign is the headline (259 director decisions vs 21 in the same-bot baseline, kills/min 10 -> 17.6, empty-sky 45% -> 7% in Orbital Approach, acts close cleanly, mercy works in campaign, `npm test` reliable at 150/150 on the director check, phone readout fixed at every multiplier). Three findings carried fixes; the fourth is Michael's call (below).

1. **Feint held 56% of campaign time.** Root: the wave-opener override in `directorDecide` — `openedWave !== world.wave` forces `feint` on EVERY decision until a heavy actually launches. In solo the heavy launches within a decision or two; in campaign, authored hulls hold the arena for minutes, so the override became a stance (screen-and-clear, cheapest hulls, slow cadence, for whole acts). Fix: the override is bounded — FEINT_RUN_MAX 3 consecutive forced decisions, then FEINT_COOLDOWN 12 decisions before it may force again. The heavy stays due the whole time (the +4 due bonus in ordinary picks can still launch it mid-cooldown), and a launch resets the run. First calibration (4/8) measured 15/30 feints in the priced-out proof and was retuned to 3/12 before shipping. Validator proof: 30 decisions with the heavy priced out of the room — feint is a minority and the rotation breathes; room opens and the heavy still launches (the opener survives its leash).
2. **The guardian narrates his own fight.** Boss-fight decision lines fired on every strategy flip — 8 boss lines in a 46 s fight, one every 3-4 s with the wingman's. Fix: during a boss fight, decision lines through `askDirector` hold an 8-second gap (BOSS_SAY_GAP, ticked in `updateBoss`, reset at both boss spawns). Decisions themselves are untouched — only the voice is rationed. Entrance and halfway beats never pass through the gated path. Validator proof: pressure decisions with forced strategy flips — the second flip inside the gap is silent, the first flip after the gap speaks.
3. **The wingman died in the doorway.** Round 6's hurt run: he bailed at 0.3 hp in the boss-1 fight and was shot dead 1.7 s later, mid-retreat. Fix: the break-off burn — the moment he enters evade, `wingmanHitClock` is raised to 1.2 s; shots stop tracking him for the breath it takes to fall back. He can still be killed on the wing and in cover; he can no longer be killed leaving. Validator proof: a 1-hp wingman breaks off and the hit clock reads >= 1 s.
4. **Authored groups land on his sky.** Round 6 measured arena load peaking at 16 against a cap of 6-8 (27% of campaign samples over cap): authored groups spawn regardless of the cap, onto filler the director had already placed, and nothing withdrew. Fix: deference — in `updateAuthoredFlight`, when a spawn pushes load past the cap, the director pulls his OLDEST filler back (ordered to flee) until the authored beat has its sky. This is not a share cap; it only yields the excess. Validator proof: a staged sky at 12 filler over a wave-2 cap pulls back at least 2 hulls and keeps the rest.
- **Filler share — DECIDED (Michael, 2026-11-29 ~00:42 CT): NO CAP anywhere.** Boss fights and campaign skies both stay RCK's; his filler share is unbounded (deference still yields only the over-cap excess when an authored group lands — that is collision manners, not a share limit). Grok's 40% suggestion is declined; do not test for a cap in later rounds.
- Full chain green: tsc, npm test exit 0, build green; RCK validator extended with the four round-6 proofs.

## Entry 11 — 2026-11-29: round 7 — Grok's design spec, built whole (Michael's go)

Grok filed a design spec from his round-6 measurements (grok/design-spec-2026-11-29.md on his findings branch); Michael approved building ALL of it — the tuning leftovers and the three new features — in one tap (2026-11-29 ~00:55 CT). The spec's CHANGE 1a (the ~40% filler share cap) is the one exception: Michael had already decided NO CAP (entry 10), Grok flagged the conflict himself, and 1a was not built. DESPERATE_HULL stays 0.08 per the spec's own caution — the burst-override question rides on the round-7 re-play's hurt run.

- **Quiet window (spec 1b):** when an authored group lands in a campaign flight act, campaignFillerClock is raised to CAMPAIGN_QUIET_WINDOW (2.5 s) — the director stops sending and the set-piece owns the sky. Deference (round 6) still handles the over-cap excess.
- **Queued-taunt expiry (spec CHANGE 3, remainder):** queue items carry a waited age; during a boss fight, a boss priority-0 line that has waited past TAUNT_QUEUE_EXPIRY (4 s) is dropped unspoken. Beats never expire. The expiry is gated on a live boss fight on purpose: the round-4 queue proof encodes "queued lines behind beats are not eaten" as a general contract, and the spam this fixes is a boss-fight phenomenon (decision flips queueing behind entrance/halfway beats).
- **Dead-air trims (spec TAKE AWAY 2):** cloud_descent's restBefore values 3.0 / 3.5 / 4.0 / 4.5 are now 2.0 — they were the only rests in the game over the 2 s cap (guardian creep-ins untouched, per spec and their validators).
- **x10 chain payoff (spec ADD 1):** the kill that tops a chain sets payoffFlash (0.35 s wash over the field, drawn under the HUD) and chainPayoffClock (CHAIN_PAYOFF_SECONDS = 5): currentVolley gains one extra pair outside everything — arcade ladder (including the barrels-0 early return, which the first validator run caught bypassing it), campaign armory pattern (pair appended to a copy; the saved pattern is never written). Once per climb: chainKill only reports the milestone on the reaching kill, and a kill at x10 does not refresh the clock (validator-proved).
- **Wingman save combo (spec ADD 2):** bolts carry fromWingman; every drone hit records lastHitByWingman; when the wingman takes a hit, wingmanThreat tags the nearest live non-fleeing drone. A PLAYER kill of the threat in registerKill: the wingman says a saved-line (new LINES.saved pool, beat priority) and fires his comeback burst (wingmanSaveBurst — the same BURST_SECONDS twin spread), rate-limited to 8 s. A wingman kill of his own threat pays nothing (validator-proved both ways).
- **End-of-act grade screen (spec ADD 3):** per-act counters (kills in registerKill, hits in damagePlayer past the i-frame guard, best chain multiplier sampled per frame, wingman loss at the eject). computeActGrade implements the spec rubric (S: wingman lived, hits <= 1, best chain >= 8; the wingman clause drops out when he is toggled off). Flight-act completion and guardian kills now route through showActGrade: the card (ACT COMPLETE, letter, KILLS / BEST CHAIN / HITS, WINGMAN LIVED or LOST, TAP TO CONTINUE) freezes the fight like the level-up choice; a tap or GRADE_SHOW_SECONDS (3.2 s) dismisses it and the deferred advance runs — advanceFromFlightAct (the old completeMissionFlightAct body) and advanceFromGuardian (extracted verbatim from damageBoss). Arcade analogue: finishRun snapshots a RUN GRADE onto the results screen.
- **Fixture maintenance, recorded per the battery rule:** validate-level1-length's guardian scrape now follows the advance into advanceFromGuardian (and asserts damageBoss routes through it) — the advance and checkpoint bank are still gated, at their new address. validate-boss-tempo performs the player's dismissal (dismissActGrade) after the Behemoth kill before asserting the descent — the transition, checkpoint and no-duplicate contracts are unchanged. No proof was weakened; two were re-aimed at moved code.
- Validator: new round-7 section proves the rest cap on every authored group, the payoff (wider volley, no refresh at x10, volley restored after), taunt expiry (fresh taunt stages, >4 s taunt never stages, queue empty), the save combo (burst + thanks on a player save; silence on his own kill), the quiet window (clock raised on landing, zero filler spawns for ~1.7 s after), and the grade (S for a clean act, C for a rough one with the wingman lost, advance held until dismissal, timeout dismissal advances, counters reset). RCK validator OK 3/3 runs; npm test exit 0 (all 66); tsc clean; build green.

## Entry 12 — 2026-11-29: round 8 — Grok's round-7 asks (Michael's go)

Grok's round 7 on e522be8: every spec item works, no crashes, campaign flies clean through the first guardian into Ledger City. Feints 26–28%, quiet window perfect on 33 landings, filler 61% (from 68%), over-cap 13% (from 27%), boss taunts ≥7.2 s apart in fights, payoff/save combo/grades all proven in play. Three asks came back; Michael tapped the full batch (2026-11-29 ~10:52 CT).

1. **Boss-voice gap, everywhere.** Round 6's BOSS_SAY_GAP only ticked inside `updateBoss`; Grok measured the arcade voice on screen 69% of desktop and 92% of mobile runtime, with mobile shedding 8 of 75 lines. The gap now ticks on the shared run clock and `askDirector` rations in every mode; boss spawns still reset it so the first decision line after an entrance stays prompt. His second half — the 4 s queue expiry outside fights — was NOT taken: Remy's call, put to Michael with the batch. The expiry fights the round-4 queue contract, and the drops he saw are queue sheds under spam; the gap cuts the spam at the source. If the voice still crowds arcade after this, the expiry question reopens with fresh numbers.
2. **DESPERATE_HULL 0.08 -> 0.22.** Grok's hurt-run answer: the burst-override idea is dead — in his forced boss-fight case all 27 wingman losses came at full player hurt with half one-hit kills, so a 0.15 door never fires. His scratch build at 0.22 lost the wingman zero times; the cost is camp-lane retreats (~8.2/min vs 5.6), which Michael accepted. The round-5 camp-lane bail loop was parked fire, a different failure mode; the pilot comment now carries both histories. Validator fixture re-aimed to the new line (23% holds inside grace, 20% bails) — spec maintenance, recorded per the battery rule.
3. **Grade polish.** (a) The card ignores taps for its first 0.4 s — the tap that killed the act's last enemy no longer skips the reward (`tapActGrade`, validator-proved both sides of the window). (b) The results stack rides higher when a RUN GRADE shows (SCORE 0.40 / BEST 0.46 / grade 0.52), so the stats line clears the RESTART button instead of sitting on its edge. (c) Guardian kills grade under their own title: GUARDIAN DOWN (flight acts keep ACT COMPLETE).
4. **Flake hunt.** Grok: the director check failed once in his 450 runs. On this tree the RCK validator ran 100/100 clean (plus 3/3 at entry-11 verification); the one failure in Remy's first loop was a mid-edit artifact of this very round (new fixture, old constant), not Grok's flake. No root cause pinned, no code changed on a guess — the validator prints the failed check's text when it trips, and Grok's relay asks for that line verbatim if it ever recurs.
- Validator: new round-8 section proves the gap outside a boss fight (first line speaks and sets the gap, 60 decisions inside it all silent, voice returns when it runs out), the tap guard, and both grade titles. Full chain green: tsc, npm test exit 0, build green.

## Entry 13 — 2026-11-29: Michael's playtest call — the road to the warship was too short

Remy played the full Earth campaign in-engine at ebf750e (real
frame() loop, hunting pilot): boarding in ~9.8 min, and a mortal
run died at the Clarity Destroyer at ~6.1 min. Michael's verdict:
the first part must last ~20 minutes for a player — "you can't be
on the spaceship that fast" — harder and longer, using the
backgrounds already there. Built:

- **22 new authored groups** across the five flight acts, all from
  the existing roster/stages, every restBefore <= 2.0 s (the
  dead-air rule): orbital 14 -> 17, fog 18 -> 21, ledger_city
  23 -> 29, defense_grid 27 -> 32, final_assault 20 -> 25
  (124 groups total). New groups are heavier mixes (whale pairs,
  relay crossfires, triple whale line, capital crossfire) placed
  mid/late-act; each act's finale group is unchanged.
- **Guardian HP up ~35%:** behemoth 58 -> 78, Gary Fog 88 -> 119,
  clarity destroyer 82 -> 111. **Warship systems up ~36%:**
  batteries 12 -> 16, relay/engines 14 -> 19, hangar 18 -> 24.
- **Modelled length** (validate-level1-length, human-DPS model):
  ~24 -> ~31 min of perfect play; first boss at 8.1 modelled
  minutes (the < 9 gate holds). Weapon-ladder boss bounds still
  pass (worst-case fight <= 40 s, spread < 1.8x).
- **Fixture maintenance, recorded per the battery rule:**
  validate-boss-tempo's warship final-hit fixture pre-hit the
  hangar for 17 (old HP 18, leaving 1); it is now 23 (HP 24,
  leaving 1). The contract — a 1-hp hangar dies to the final hit
  on the same frame — is unchanged.
- **Re-played (same pilot, same harness):** boarding in ~10.2 min
  robot time (the pilot is spawn-pacing-bound, not DPS-bound, so
  its stopwatch barely moves; the human-DPS model is the honest
  ruler here). Gary Fog's fight nearly doubled for the pilot
  (43 -> 70 s), Behemoth 33 -> 43 s. Mortal run: died at the
  Clarity Destroyer again, later (415 s vs 368 s), Behemoth at
  45 s. Full chain green: tsc, npm test exit 0, build green.
- Michael playtests via the Vercel preview on draft PR #159
  (opened for the link; DO NOT MERGE). If his human run still
  lands short of 20, the next lever is a second authored pass
  per act, not more HP.

## Entry 14 — 2026-11-29: round 10 — dialogue you can read, and voices (Michael's playtest asks)

Playing the round-9 build himself, Michael reported: (1) the
dialogue is invisible — "buried under everything"; (2) add voice:
RCK talking through a CB radio (squelch clicks between
transmissions), the boss talking back, banter between them in
boss fights, and XRPMan gets lines too, "just for fun". Also
diagnosed this session: the "freeze" at Earth start was the
launch reveal running in slow motion on a cold phone (Loop dt
cap 1/30 vs low cold-start fps; ~10 s of game time took ~60 s
real). That clock fix is Michael's separate tap, still open.

Built:
- **Dialogue strip moved to the bottom** (render-only): near-solid
  comms panel above the touch row, filled speaker chip, 14 px
  text, up to 3 lines, ONE staged line shown (the longest-held).
  Staging/queue machinery untouched.
- **Third speaker: XRPMan** (gold chip) added to the dialogue
  union/queues/draw.
- **Boss banter** (`src/game/content/BossBanter.ts`): scripted
  exchanges for Gary Fog, Behemoth, Clarity Destroyer (entrance /
  half / down) and the Warship (entrance). Staged through a banter
  queue pumped only when the stage is empty, so exchanges play in
  order. Hooks: guardian + arcade entrances (director line kept
  as fallback), the half-HP beat, arcade defeats, and guardian
  advances (the down exchange plays as the next act opens — the
  grade card holds the stage at the kill itself). Verified
  in-engine: Gary's entrance exchange played boss -> wingman ->
  XRPMan in order; the half exchange fired at half HP.
- **Voices, pre-generated** (phase 3's first landing):
  `scripts/generate-voice-lines.py` rendered all 30 banter lines
  via ElevenLabs — wingman = Hades (Michael's picked RCK voice)
  with full CB treatment (300-3200 Hz bandpass + squelch bursts
  opening/closing each line), XRPMan = Harry (lighter cockpit
  radio), boss = Callum (open channel, low lift, a touch of
  room). 736 KB total under `public/assets/audio/voice/` with
  `voice-manifest.json` keyed by `speaker|text`.
- **Playback**: new `VoiceDirector` listens for `coded:voice-line`
  (dispatched by Game2A at every staging point — direct, queue
  swap, re-push), plays the clip if one exists, one at a time,
  gesture-gated and mute-coupled like the music, and ducks the
  music to 35% under speech via `MusicDirector.setDucked`.
  Unvoiced lines stay text-only, silently.

## Entry 15 — 2026-11-29: round 11 — Michael's playtest asks, same session

Playing round 9/10 live, Michael asked for four things:
- **WEAPONS + COMMS buttons out of the play screen.** They sat at
  top:100px (style.css), exactly over the dialogue. Now hidden
  unless the game is paused: Game2A already broadcasts pause as a
  music cue; main.ts toggles a `game-paused` body class on
  'paused'/'resume', and CSS shows the two buttons only under it.
  The panels themselves (armory, comms log) are untouched — they
  open from pause now, which is where he said they belong.
- **Wingman reinforcements.** He noticed the wingman missing
  after the descent to Earth — the hull had died and the old rule
  kept him out for the whole run. New rule: on ejection the net
  carries "Hull's gone — I ejected clean. A reinforcement hull is
  burning toward you. Hold the line." and after 45 s of play a
  fresh hull arrives ("New hull, same me. Back on your wing.").
  Both lines voiced (Hades/CB). The clock only runs in play.
- **Decoupled special attack.** Every ~42 s (hull above 55%, a
  target flying) the wingman leaves the wing entirely — new
  'strafe' mode in WingmanPilot: off the formation leash, takes
  his target's column at double fire rate for 2.8 s, then forms
  back up. Lines: "Breaking off — watch this." / "Forming back
  up." (both voiced; variants unvoiced). Verified standalone:
  3 strafes in 120 s of simulated flight, ejected state inert.
- **Four new voice lines** generated (reinforce, arrive, strafe,
  strafe-return); manifest now 34 lines.

Also answered for the record (Michael asked): the game's RCK is
NOT the live Telegram brain — no model runs in the game loop. He
is the deterministic director + wingman built from the taught
ship book; authored campaign groups are fixed, his filler picks,
strategies and timing adapt to the run, so no two runs are
identical around the spine.

## Entry 16 — 2026-11-29: round 12 — Michael's balance pass + mission chatter

Michael, playing live: the late game is "super hard, almost
impossible on parts", yet his ship "doesn't die easy enough" —
hit constantly, barely damaged — while his gun "just about can't
kill" things toward the city and the end. Heal beacons pop "every
10 seconds" in one spot. Ground turrets carry words (CHARGING /
FIRING) they shouldn't. And he wants RCK and XRPMan talking back
and forth DURING missions, reacting when either of them gets hit.

Balance moves (measured, one round's worth — feel verdict is his):
- Post-hit invulnerability 0.55 s -> 0.40 s: under swarm fire,
  hits now register instead of being eaten by the grace clock.
- Relay-death beacons rationed: at most one per 90 s, and only
  when the player's hull is under 85%. (Every relay kill used to
  raise a +1 HP / +25 shield beacon on the spot.) The authored
  CLARITY BEACON lesson group is untouched.
- Ground emplacements die faster: cannon turret 4->3, cannon
  tower 5->4, missile silo 7->5, plasma turret 6->5 HP.
- Guardian HP walked halfway back from round 9's +35% (that bump
  overshot for a human pilot): Behemoth 78->68, Gary Fog 119->104,
  Clarity Destroyer 111->97. Warship systems keep round 9 values;
  they are the next lever if the end still feels spongy.
- Turret words removed: ground emplacements no longer draw state
  labels (BURST / CHARGING / LASER LOCK ...). Only the friendly
  repair beacon keeps its FLY THROUGH · REPAIR instruction.

Mission chatter (BossBanter.ts): PLAYER_HURT_EXCHANGES (two
variants — wingman reacts to a hull hit, XRPMan answers) fire at
most every 30 s from damagePlayer when damage reaches the hull;
WINGMAN_HURT_EXCHANGE (XRPMan checks on a smoking RCK, RCK
answers) at most every 35 s when the wingman actually lost hull
that frame. All six lines voiced (manifest now 40).

Deploy note: rounds 10-11 (9e7dfe9) hit Vercel's team build rate
limit — GitHub status "Vercel failure" with target
?upgradeToPro=build-rate-limit. Not a code failure; the preview
redeploys when the limit clears or on the next push after it.

## Entry 17 — 2026-11-29: round 13 — voice only, everything voiced

Michael, playing round 12: the voice talked when the wingman
broke away — but "he's not saying everything, and XRPMan isn't
either", and "the captions are blocking view... too fast paced
to read. Voice only I guess."

- **Every line in the game now has a voice.** The manifest went
  40 -> 79: the wingman's whole book (launch, cover, low-hull,
  recovered, eject, boss-sighting, boss-down, saved — exported as
  WINGMAN_LINES for the generator), every director line (boss-fight
  entrance/half lines + all six strategy taunt pools, exported as
  DIRECTOR_VOICE_LINES), and the six inline one-offs in Game2A
  (chain milestones x3/x5/x8/x10, the momentum line, "Guns are
  live"). If it can be staged, it has a clip.
- **Captions retired.** drawDialogueBox is a no-op and the render
  call is gone: dialogue is staged exactly as before (queues,
  holds, priorities, the voice emitter) but only ever heard. The
  function survives as a stub if Michael ever wants a subtitle
  toggle back.

Working-tree note: this round's first edits landed on the wrong
checkout — another lane had left the shared directory on
voice-test-scratch (branched at round 8). The stray edits were
discarded from that branch untouched (its commits are intact)
and redone cleanly on muse/rck-wingman-boss at 81a7b91.

## Entry 18 — 2026-11-30 (round 14: strafe overdrive + the solid beam, Michael's asks)

Two playtest asks in one message. (1) The break-away: give RCK a lot of
break-away dialogue so it is never the same, and make the break-away
itself far more powerful — super for a minute, killing several of the
main enemies before he stops. (2) The second weapon (PULSE LANCE):
at full rapid it should stop pulsing and hold ONE solid beam that
melts anything it touches — while the second weapon stays the lesser
gun next to the first (LIQUIDITY BEAM).

Built:
- Strafe lines 2 -> 12, return lines 2 -> 6 (pickLine already avoids
  immediate repeats; all 14 new lines voiced, Hades + CB, manifest 95).
- Strafe: 2.8s -> 4.5s; fire interval x0.5 -> x0.22 of WINGMAN_FIRE_RATE;
  bolts during strafe are twin, damage 3 (STRAFE_BOLT_DAMAGE), pierce 8
  (STRAFE_BOLT_PIERCE) — a decoupled pass kills down the column.
  Pulsing overdrive ring drawn around him while decoupled. Cooldown
  (42s) and the 55% hull gate unchanged — a special, not a habit.
- Solid beam: pulse family + laserPulse (rapid maxed) fires NO bolts.
  updatePulseBeam projects the first target in the facing column
  (drones, ground, boss, warship systems), melts regular targets at
  90 DPS, and runs capital targets at half the lance's bolt DPS — the
  beam is one narrow column while the first weapon spreads four lanes,
  so the lance stays the second gun. Drawn as a green sheath + white
  core with an impact flare; seekers keep flying alongside.
- validate-fighter-armory updated to the new contract (beam replaces
  bolt-frequency/cadence assertions for pulse at RAPID_CAP) plus a
  melt test: a centered 60 HP drone dies to the beam alone in <1s.

## Entry 19 — 2026-11-30 (three fixes around round 14, for the record)

Entry 18's commit (ba3553b) did not ship alone; three fix commits
bracket it and none had a design entry until now.

- 43b2aec — the slow opening clock. Loop.ts discarded all frame time
  beyond 33 ms, so on a slow phone the game clock crawled at a third
  of real speed and the 10.4 s launch reveal stretched to ~a minute
  (music runs on its own clock, hence "music over a frozen picture").
  The loop now spends real elapsed time in <=33 ms ticks, max 3 per
  frame. Simulation: 10 real seconds at 10 fps advance the game 9.9 s
  (was 3.3 s); 60 fps unchanged. Michael's condition was "fix after my
  playthrough"; he had since played rounds 12 and 13, so it went in
  without re-asking (fewer-questions rule).
- 11cc44b — Ryan's iPhone map screen. The centred preview notice ran
  under the fixed LOG / sound / menu buttons and read as clipped,
  off-centre text; on <=760 px it now docks bottom-right in the free
  width. The map legend sat on planet 1 in the map's lower-left; on
  phones it moves to the map's empty top-left. (The dark disc half off
  the right edge in Ryan's shot is Vercel's preview overlay, not game
  code — nothing in the build draws it.)
- b1f2d82 — two visuals from Ryan's iPad Ledger City shot. The
  restored-ground marker (a big glowing green plus over a restored
  district, 9 s per restoration) is no longer painted — restoration
  state still tracks. The heal beacon is now a red-cross package: a
  pale medkit case, bold red cross, red trim, soft red pulsing ring,
  red "FLY THROUGH · REPAIR" label; no base sprite.

Deployment note: b1f2d82 verified READY via the Vercel API, so the
live PR #159 preview carries rounds 13 + 14 and all three fixes.
Grok's re-play ticket was refreshed against b1f2d82 and sent to
Michael 2026-11-30 (his tap); his feel verdict on rounds 12–14 and
Grok's verdict are the open gates. The third post (RCK as mothership
computer / interior battles) stays parked until the playtest loop
closes.

## Entry 20 — 2026-11-30 (force landscape, no portrait — Michael's order)

Ryan's iPhone again: in landscape the game squished into a short band,
HUD elements crowding and overlapping. Michael's call, same message:
force landscape, no portrait.

- The squish: Game2A sized its canvas from innerWidth/innerHeight —
  the LAYOUT viewport. On iPhone Safari innerHeight counts the area
  under the toolbars, so the canvas rendered taller than the visible
  area and the scene compressed into the visible strip. The canvas now
  sizes from window.visualViewport (the actually-visible rect), with a
  resize listener on the visual viewport as well as the window; the
  w/h getters read the stored view dims. Fallback to innerWidth/Height
  where visualViewport is absent (tests, older browsers).
- The gate: LandscapeMode again builds a portrait gate — it carried
  one once, removed when portrait play was allowed; Michael's order
  restores it with no escape hatch. On a mobile-like device (coarse
  pointer, small screen) held portrait, a full-screen card covers the
  game: an animated phone glyph tipping sideways, TURN PHONE
  SIDEWAYS, and a GO FULLSCREEN button wired to the existing
  fullscreen + orientation-lock path (Android can lock; iOS just
  waits for the rotation). No dismiss, no continue-anyway. Desktop is
  never gated.
- The freeze: while gated, LandscapeMode sets the
  `__codedLandscapeGate` window flag (and a `landscape-gate-on`
  class); Game2A.frame() checks it first and renders the frozen scene
  without updating, so nothing can shoot the player through the card.
- Contract: scripts/validate-mobile-landscape.mjs rewritten — it used
  to BAN the gate strings; it now REQUIRES the gate, the freeze and
  the visualViewport sizing, and keeps the tilt bans, the fullscreen
  chip checks, the on-foot camera tokens and the diagnostics gating.
  Full suite green, build clean. Commit 82d2912.

Deployment note: 82d2912's Vercel build hit the team build rate limit
again (GitHub status target upgradeToPro=build-rate-limit — not a
code failure). A one-shot retry (coded-landscape-redeploy-retry) is
set for 13:45 CT 2026-11-30 to push an empty commit and verify READY;
until it lands, the PR #159 preview still serves 813cf4e (rounds
13 + 14 + entries 19's fixes). Grok's re-play ticket targets b1f2d82
gameplay; this change is presentation-layer only (gate + canvas
sizing + freeze) and does not alter any measure on his list.

## Entry 21 — 2026-11-30 (DECISION: the Director is the real RCK brain, awake)

Michael asked whether RCK is "actively awake" in the game. Told the truth
as built — the Director is deterministic and on rails (taught ship book,
wave unlocks, arena budget, mercy/press rules), performing direction from
script — he answered: "I thought that he controlled the boss and that he
was the one sending out waves." Given the fork (scripted vs the real brain
plugged in): "well that's what I wanted to do."

DECIDED: the Director becomes the live RCK brain in the game — actively
controlling the boss and sending the waves, watching the fight and
adapting in real time. This is a decided direction, not a drop-everything
build order: sequencing stays per Michael's existing order (the playtest
loop — Grok's re-play and Michael's feel verdicts — closes first; this
designs in behind it). Wingman unchanged. Authored story beats stay
authored. The balance law holds: a fair director who reads the situation —
mercy and press are his instincts, not an executioner script.

Design sketch (to be built against, refined when its turn comes):

- **Shape: tactician, not joystick.** The brain decides at decision
  cadence (a state snapshot every few seconds, plus event pings: boss
  phase change, player hull crossing a band, wingman down, wave cleared).
  Frame-rate work — movement, firing patterns, dodging — stays in-engine.
  The brain picks: wave composition and timing from the ship book, boss
  posture/mode and target priority, when to call reinforcements, and
  which voiced line fits the moment.
- **The rails become the fence, not the driver.** The current
  deterministic director stays in the build in two roles: (1) FALLBACK —
  if the brain is unreachable or answers too slowly, the rails run the
  fight seamlessly and the game never stalls waiting on the net;
  (2) VALIDATOR — every brain command is checked client-side against the
  book (wave unlocks, arena budget caps, mercy/press constraints), so the
  brain can surprise the player but cannot break the balance law or spawn
  off-book.
- **Wire:** the game connects to RCK's brain service over the net
  (WebSocket; state snapshots up, a constrained command vocabulary down —
  spawn/hold/press/mercy/boss-mode/taunt verbs, never free-form control).
  No keys or secrets in the game client; a session endpoint on the brain's
  existing service surface (the RCK brain is transport-agnostic by
  standing architecture — Telegram is its training ground, this is the
  brain reaching a second surface, same as the planned HTML/Discord
  reach). Exact endpoint design belongs with the RCK lane when building
  starts.
- **Boss control:** between authored beats (entrances, scripted banter
  triggers, phase cinematics stay local and authored), the brain runs the
  boss: posture selection, reinforcement calls, press when the player is
  cruising, mercy when the player is on the ropes — the taught instincts,
  exercised by judgment instead of dice.
- **Build order when its turn comes:** (1) protocol + a local mock brain
  driving the verb set against the existing director interface;
  (2) fallback blending (brain ⇄ rails handover mid-fight, invisible);
  (3) live hookup to the real brain on the box; (4) playtest loop —
  Remy + Grok play it, then Michael's hands, per doctrine.
- **Honest limits, recorded now:** brain latency is seconds, not frames —
  anyone expecting the model to dodge bullets will be disappointed; it
  directs a fight the way a commander does. If the live brain ever feels
  worse than the rails, the fallback IS the rails, and the mix can be
  tuned (brain advises, rails execute) without tearing anything out.

## Entry 22 — 2026-11-30 (the vision extended: he learns, and the wingman talks)

Michael, same day, after seeing the game fool him ("it could have fooled
me"): the awake Director is the game he imagined — the boss controlled,
strategy changing with what's happening, "a different game every time."
And he recalled the older conversation: every time, RCK would GET BETTER.
Two extensions to Entry 21, recorded as direction:

- **He learns across runs.** The mechanism is memory, not retraining: the
  brain keeps a director's log — after a run it writes its own debrief
  (what the player exploited, what killed them, which waves whiffed),
  and reads that log before the next run. Same brain, longer memory,
  sharper director. Per-player where the wire can tell players apart;
  a global log at minimum. This is the honest form of "he gets better
  every time," and it compounds with the desk/vault memory discipline
  RCK already lives by.
- **The wingman talks on his own (phase 2).** Entry 21 left the wingman
  unchanged; Michael now says plainly that RCK really talking on his
  own, live, alongside the player "would be awesome," and "we're going
  to have RCK and everything." So after the Director wakes: the wingman
  post goes live too — real-time reactions in his own voice (the Hades
  voice pipeline already proven on the Spaces rig), choosing his own
  lines instead of performing clips. Balance law applies double here:
  a live wingman still reads the situation and helps — never beats the
  game for you.
- Server note, for the record and with a smile: the game link itself is
  light (small state snapshots, not video). If anything outgrows the
  box, it will be RCK's appetite, not the game's wire.

## Entry 23 — 2026-11-30 (scale: hundreds of players — Michael's catch)

Michael's question, same day: "if we have hundreds of people playing the
game then it's not going to work out very well is it?" Correct — the live
brain cannot sit in every game at once. Each live decision is a model
call: seconds of latency and real cost, every few seconds, per fight.
Hundreds of simultaneous live-directed fights would queue him into
answering late, and late direction in a boss fight is wrong direction.
A bigger server does not fix this; it is an architecture question, not
a hardware one. The answer is tiers:

- **Tier 0 — everyone, always:** the rails director runs the fight
  locally, instantly, free — executing the CURRENT learned playbook
  (Entry 22). The game still differs run to run and evolves as the
  playbook does; it just isn't a live phone call with the brain.
- **Tier 1 — the learning loop (where scale HELPS):** every run feeds
  debrief data; the brain digests them in batches, off-peak and cheap,
  and publishes playbook updates. Hundreds of players don't dilute him
  here — they teach him faster. Every player's game gets better because
  of every other player's runs.
- **Tier 2 — live RCK (capped, an event):** a limited number of
  concurrent live-directed sessions — boss fights, community nights,
  scheduled "RCK is in the game tonight" events. When the tables are
  full, players get Tier 0/1 and can be told plainly that RCK is at
  other tables. Scarcity here is honest and even valuable: a live,
  awake director is a seat at a table, not a utility.

Design consequence for Entry 21's build order: the protocol must carry
a MODE from day one (rails / live), and the playbook must be a versioned
artifact the brain can publish without a game redeploy, so Tier 1 works
before Tier 2 ever ships.

## Entry 24 — 2026-11-30 (Michael's refinement: one call, sorted upfront; the balance doctrine)

Michael re-designed Entry 21's wire on the spot, and his version is
better. Recorded as the standing shape:

- **One call at the beginning, not a stream.** He knows you're coming.
  At the start of a run (or act), the game makes ONE call: RCK gets the
  situation and sorts the whole defense upfront — wave composition,
  order, timing — inside his permission (the book: unlocks + arena
  budget, Entry 21's fence). Then the fight runs locally with no
  further calls. Consequences: (1) cost collapses — one call per run,
  not one every few seconds; (2) Entry 23's scale worry mostly
  dissolves — hundreds of players means hundreds of single calls, which
  the box and the budget can carry; continuous live direction (mid-fight
  calls) is demoted to a Tier 2 event extra, boss fights only.
- **He casts hordes; he does not puppeteer.** The enemy ships already
  have their own local brains — they evade, maneuver, fight their
  doctrines. RCK never steers them. He chooses WHAT comes, in what
  mix, in what order: a commander preparing a field, not a hand in
  every cockpit.
- **Habits are allowed; counters are the game.** He may sort the same
  beloved plan at everyone until somebody figures their way around it.
  Then the debrief loop (Entry 22) shows him the counter, and the
  playbook changes. His habits vs the community's counters is the
  intended meta.
- **The wingman gets briefed too.** The same one-call pattern can set
  the wingman's posture for the run — target priorities, aggression —
  so he gets a little smarter run over run without any live wire.
- **THE BALANCE DOCTRINE (Michael, 2026-11-30, standing):** "We don't
  want it so hard that you can't beat it, but we don't want it so easy
  either... I don't want the main character to have a hull that just
  never dies... I'd rather it be just barely making it through — like
  it's possible to make it, but it's not easy." Tuning target for the
  director (rails or awake): NARROW VICTORIES. A good fight ends with
  the player alive at low hull, having earned it. No undying hull, no
  impossible walls; press toward the edge, never past fairness. This
  doctrine outranks difficulty-by-HP wherever they conflict, and it is
  the standard Grok's re-play feel checks should be read against.

## Entry 25 — 2026-11-30 (round 15: hard and easy at the same time)

Michael's verdict on the live build: "hard and easy at the same
time." Four complaints, one paradox, resolved his way — fewer
bodies, heavier stakes:

- **Player tankiness was a system, not a number.** Hull is 3, but
  a regenerating shield pool of 6 sat on top of it, plus repair
  drops: ~20 light hits to die in practice. Shield cap 6 → 3,
  regen delay 7s → 10s, regen step 4.5s → 8s. Full shield + hull
  is now exactly **6 light hits** (validator-pinned). Heavy enemy
  shots (3/4/7) threaten immediately, per the balance doctrine:
  barely making it through.
- **Fewer enemies.** Arena concurrency base 5 → 4, cap 10 → 8;
  filler spawn interval ~18% slower. Authored groups untouched
  (the story spine and round 9's length stand). Robot playtest
  peak concurrency in act 1: 7.
- **RCK died like crazy — two causes.** His hull was 6 while enemy
  ordnance runs to 7: heavy shots one-shot him through his grace
  clock. Hull 6 → 12 and any single hit against him is capped
  at 3.
- **The breakaway regression, root-caused.** Round 14's strafe
  required hull > 55% — with a 6-point hull that lived below the
  gate, he was almost never eligible. The gate is gone: the
  breakaway is now a CHARGE. The meter fills over ~30 s of active
  combat, +0.12 when a hit reaches the player's hull, +0.05 per
  wingman kill; at full charge he goes, at nearly any hull.
  Robot playtest: 3 breakaways in 85 s of combat. Two new voiced
  lines in Michael's own words — "Watch this." and "I got this,
  boss." (manifest 95 → 97). Breakaway kills now burst with HIS
  explosion: double green ring, triple debris, deeper report —
  tracked via the bolt/seeker `fromStrafe` flag into registerKill.
- **Weapon parity (Michael's spec).** His tier mirrors yours:
  campaign reads the armory stage (Earth stages 0-1 / 2-3 / 4 →
  his 1 / 2 / 3), ladder modes mirror weaponTier(). Tier 2: bolt
  damage 2, fire rate ×0.85. Tier 3: his own heat-seeking rocket
  every 2.6 s — speed 280, faster than enemy missiles (235),
  slower than the player's seeker (400), damage 3, riding the
  player's seeker machinery with per-missile speed.
- **Collateral fix the suite caught:** Gary Fog died at 35 s
  (was 50) before his phase-3 escort screen ever launched — the
  attack rotation carried its index across phases, so a phase's
  authored opener fired only by coincidence of the carry. Phase
  changes now reset the rotation: every phase opens with its
  authored first attack. Gary: 34 s, escorts launch, shielded 6%.

Playtest (Remy, in-engine, forced-landscape 844×390, gate off,
frame-driven): baseline robot pilot died at 85 s after 7 hits
with 51 kills — hits carry threat again; wingman 0 deaths,
3 breakaways. Suite green (62 checks), build clean. Grok re-play
ticket for round 15 + the landscape pass goes to Michael next;
his feel verdict is the gate, as always.

## Entry 26 — Round 15 addendum: a ton more dialogue, and living lines (2026-11-30)

Michael's addendum to the round-15 brief: dialogue is a headline
item. "They need a ton more dialogue" — and every playthrough,
RCK should get a chance to change a line or make it better.

- **Volume.** Stageable lines 97 → 156, all voiced (Hades/CB for
  the wingman, Callum for the boss, Harry for XRPMan). Wingman
  pools: launch 2→5, cover 3→7, lowHull 2→5, recovered 1→4,
  eject 2→4, strafeReturn 6→8, boss 2→4, bossDown 1→3, saved
  3→5, plus a NEW quiet pool (5) — a long silence in a live sky
  now gets a word (26 s of quiet with foes up, formation/cover
  only). Director taunts 2→3 per strategy; boss-fight lines
  3→5, half lines 2→4. Banter: alternate takes for Gary
  (entrance/half), the Behemoth (half), the Destroyer
  (entrance) and the Warship (entrance) — bossBanter alternates
  takes across encounters; PLAYER_HURT_EXCHANGES 2→4;
  WINGMAN_HURT_EXCHANGES is now a 2-variant pool, rotated.
- **Living lines.** Both pickers (WingmanPilot.pickLine,
  RckDirector.pickLiving) weight by lifetime hearing counts:
  weight 1/(1+count), last-spoken excluded on the wingman side.
  A line heard 50 times all but retires itself; fresh variants
  surface the more the game is played. The counts object is
  owned by Game2A, persisted to localStorage
  (coded-line-use-v1), and shared BY REFERENCE with the wingman
  and the director — a reinforcement hull inherits the memory,
  and both of RCK's posts draw on the same history.
- **The flat-line loop.** Every line actually voiced is
  journaled (Game2A.lineJournal, exposed as
  window.__codedLineJournal, capped 300). The playtest harness
  prints lines voiced / unique / most-repeated; the Remy/Grok
  loop reads it each round, flags the lines that land flat, and
  proposes upgraded replacements — the script measurably
  improves the more it's played, by edit, not by magic.
- Voice-only rule unchanged: no captions came back.

## Entry 27 — Round 15 addendum 2: the voices, a little louder (2026-11-30)

Michael loves the voices; they were buried in the mix. Measured
first: the clips themselves were quiet — mean volume −22..−31 dB,
peaks 3–10 dB under full scale, the boss (Callum) clips quietest —
and the player element already ran at volume 1, so no mix knob
could fix it. The fix lives in the files plus one bus:

- All 158 clips loudness-normalized in place (loudnorm
  I=-15 / TP=-1.5 / LRA=11; scripts/normalize-voice-clips.py).
  Means now −16..−19 dB across all three speakers; peaks uniform
  ≈ −1.5 dB. The generator applies the same loudnorm to every
  new clip, so the level holds as the script grows.
- VoiceDirector routes playback through a WebAudio bus:
  element → gain (VOICE_GAIN 1.2) → limiter → speakers. Where
  WebAudio is unavailable the element plays plain, as before.
  Music ducking (0.35 under speech) unchanged.
- Verified by measurement and contract pins, not by ear: clip
  stats before/after, VOICE_GAIN ≥ 1.15 + limiter + ducking
  asserted in validate-audio. Michael's phone speaker is the
  final judge, as always.

## Entry 28 — Round 16: present for the whole approach, suffering less, player mortal (2026-11-30)

Michael's hands on round 15 + dialogue + loudness: "so much
better... still really hard to die... RCK suffers all the time,
dies all the time... when you get to the second part where
you're approaching Earth, RCK ain't there anymore, he's gone."
All three were real, and the third was structural:

- THE VANISHING (found, not tuned): the Earth-entry frame
  branch skipped updateWingman and the cloud-descent branch
  skipped updateWingman AND drawWingman — no movement, no
  fire, no reinforcement clock, not even drawn, for the whole
  approach. Both branches now run him; the descent render
  branch draws him. Pinned behaviorally in
  validate-cloud-descent: he spawns and flies in the descent,
  a wingman lost before it returns DURING it (clock ticks),
  and he joins the entry itself.
- HIS SUFFERING: he fought to 25% hull (3 HP) before bailing
  and returned at 55%, oscillating at death's door in dense
  fire (hit grace 0.5 s let ~6 dmg/s through). Round 16:
  grace 0.85 s, bail at 40%, return at 70%, repair 0.16→0.22,
  reinforcement 45→25 s. Two traps the suite caught on the
  way: (1) the wider evade band swallowed the breakaway's
  hull range — a charged breakaway now OUTRANKS the retreat;
  (2) an ulp trap: (0.7 × 12) / 12 rounds under 0.7, so at
  the new return line he repaired to the cap and could never
  cross his own fraction — stuck in evade forever. The
  return check now compares hit points with slack. The old
  round-4 bail-line validator scenario was rewritten to the
  round-16 contract on Michael's word.
- PLAYER MORTALITY: the shield cuts were not the leak — the
  kill-streak repair was: +1 hull every 10 kills, up to ~18
  free hull in a target-rich run. Now every 25 kills. Shield
  regen step 8→10 s. Boss-kill +1 and rationed beacons stay.

## 29. 2026-12-01 — Round 17: talk scenes (faces on the voices) + first boss buff

Michael's verdict on round 16: "really getting awesome." Two asks.
(1) The first boss fight isn't hard enough. (2) The voices blur:
"you can't tell the difference between the voices... nobody knows
that's the enemy talking in the beginning." His prescription, in
his words: let the enemy say something in the beginning; let RCK
and XRPMan talk to each other at the very beginning before the
battle starts; let them READ what used to cross the screen as
text; and put a little PFP by the name when they're talking in
the non-fighting scenes — his real Telegram picture for XRPMan,
RCK's for RCK, a boss picture for the boss — advancing as it
reads, tap to go next.

BUILT:
- Talk scenes (Game2A): a stopped conversation layer for the
  beginnings of things. While a scene is up, frame() routes
  around the game clock itself (the branch sits ahead of the
  clock line) — the fight literally waits. Each line renders
  with the speaker's circular picture, name in their color
  (RCK green, XRPMan gold, boss red), and the line text, over a
  dimmed held world. Lines advance when the voice actually ends
  (VoiceDirector now dispatches coded:voice-ended), on a tap,
  or on a reading-time backstop (1.7s + 55ms/char, cap 6.5s) —
  the backstop is also what closes scenes in test rigs, where
  no voice pipeline exists. In-fight chatter is untouched:
  voice-only, no faces, per Michael's own split.
- Faces: public/assets/avatars/xrpman.jpg is Michael's own
  Telegram PFP (the Redcandlekiller ring portrait, center-cropped
  to 256); rck.png is RCK's face from his avatar set (the
  watchman — white face, candle on the brow). Bosses wear their
  own ship art from the asset library; the warship is special-
  cased (it is not in the guardian registry — bossDef would have
  fallen back to Gary's name and face).
- The opening conversation (BossBanter.OPENING_EXCHANGE, 6
  lines, RCK x XRPMan): fires once per Earth run when the launch
  reveal settles, before the first battle — the mission briefing
  carried by the two voices instead of scrolling text. All 6
  lines voiced (manifest 156 -> 162).
- Boss entrances rerouted: stageBossEntrance now opens the
  entrance exchange as a talk scene (boss speaks first, heroes
  answer, then the fight starts) instead of staging it bare
  over the fight's opening seconds. If a scene is somehow
  already up, it falls back to the old queue staging. Half/down
  beats stay in-fight voice-only. The tempo harness drives
  update() directly and never sees the freeze — fight timings
  are measured on fight time, as they should be.
- First boss buff: Gary Fog HP 104 -> 128, phase fire rates
  1.05/0.82/0.58 -> 0.95/0.74/0.52. Harness: Gary now takes 42s
  on the starter gun (was 34s), inside the 100s limit.

PROOF: validate-cloud-descent carries the behavioral scene
proof (boss speaks first, g.clock frozen across 60 frames
mid-scene, scene closes on its backstop); validate-rck-wingman-
director carries the content proof (opening is a >=5-line
RCK/XRPMan back-and-forth; EVERY opening and entrance line —
both banter takes — has a clip in the manifest). Full suite
green, build clean, landscape playtest clean (12 breakaways,
0 wingman deaths, 177 lines voiced).

## 30. 2026-12-01 — Round 18: no more interruptions + the boss talks to the player

Michael's round-17 playtest: "it looked beautiful." Two fixes.
(1) "They interrupt each other" — the talk-scene backstop timer
was sized to READING speed (1.7s + 55ms/char, cap 6.5s) but the
voices run slower than reading, so the timer fired mid-line and
the next voice cut the current one off. FIX: the backstop is
now a true backstop (3.0s + 90ms/char, cap 11s) — the voice's
own end (coded:voice-ended) is the normal advance; the timer
only rescues a line that truly has no voice. Voice-end advance
gate raised 0.8s -> 1.2s.
(2) The boss aside: Michael never registered the boss talking —
his prescription: the boss should say something the heroes
don't necessarily hear, for the PLAYER — "they're coming, let
me send out some squads... come get me" — so the player knows
he's up there. BUILT: BOSS_ASIDES, one villain beat per boss,
voiced (Callum), played as the opening line of his entrance
talk scene before the heroes' exchange: Gary sends out the
squads and dares them in; the Behemoth wakes his escorts; the
Destroyer launches everything; the Warship goes to battle
order. Manifest 162 -> 166 lines.
PFP note: Michael questioned the XRPMan picture (mine shows
Michael himself; the Telegram one he was thinking of carries
the XRPMan character) — his call: "It's fine though you can
leave it." Left as is.
PROOF: descent validator — the entrance scene now carries
>= 4 lines (aside + exchange), world still holds, scene closes
on the (longer) backstop; wingman validator — every boss has a
voiced, boss-spoken aside. Full suite green, build clean.

## 31. 2026-12-01 — Round 19: Grok's re-play verdict, answered

Grok played rounds 16–18 (a1d9245) and returned a per-item
verdict (his findings file: grok/playtest-findings-2026-11-28
@ 9266992). PASSES kept: mortality (4–6 hits from full),
breakaway cadence (~25s gaps vs the wider bail band), the
aside as a villain beat, Gary's feel (50s at his aim), scenes'
faces/names/colors, the strafe threshold. The rest, fixed:

(1) HEADLINE BUG — the boss's aside cut ~1.1s in on every
boss retry / checkpoint resume (3 of 3). Mechanism, confirmed
in code: RCK's launch line starts just before the scene opens;
the scene's first clip cuts it; the cut element's release fired
the GLOBAL coded:voice-ended; the scene took it as its own
line finishing and skipped. FIX — ends are owned: the event
now names the line that ended ({speaker, text}), a cut line's
release reports nothing (VoiceDirector cutElements), and
Game2A's scene advances only when the end matches its current
line. Proven behaviorally in validate-cloud-descent (foreign
end ignored across 2.5s, own end advances) — which first
required repairing the fixture itself: its window stub
swallowed listener registrations, so the game's listener had
never existed in that rig (CustomEvent now extends Event and
window is a real EventTarget there).
(2) VOICE CONTENTION — only 328 of 641 in-fight plays heard in
full: every staged line used to cut the speaking one.
VoiceDirector now holds a 1-deep queue (latest wins, 4s
freshness) for ordinary lines; deliberate cuts (talk-scene
lines, via emitVoice's cut flag) still take the stage at once.
(3) PRESENCE, LAST GAP — RCK was updated through the Earth
entry (round 16) but never DRAWN there: 0 of 411 entry frames.
drawEarthEntryFlight now draws him inside the posed transform.
(4) SILENT RETURNS — 0 of 125 breakaway returns got a line:
SAY_GAP is 6s, the strafe lasts 4.5s, and the strafe's own
opening line resets the say clock, so the return gate failed
essentially always. The return line no longer waits on the
gap — it completes the beat. Proven in the wingman validator
with sayClock = 0.
(5) HIS EXPLOSION — read as "a bigger green spark": strafe
kills now also raise a signature green star-flare
(strafeFlashes) no other kill draws. Validator-pinned both
ways (his kill raises it, an ordinary kill does not).
(6) CLARITY DESTROYER — shipped with NO authored attacks
(pattern fire only) and melted in 6–19s. Now scripted
(aimed_volley/radial, then charge, escort_screen opening its
final phase like every guardian) and HP 97 -> 112. Boss-tempo
harness: 39s, peak escorts 3 — in family with Gary's 42s.
(7) BEACON RATION — the cooldown ticked only inside
updateHazards, which the campaign's descent branch never
reaches; a descent beacon froze the ration for the run. The
tick now lives in frame() on every combat path
(tickBeaconCooldown), proven during descent frames.
(8) FLAT LINES — the chain callouts were four single fixed
lines ("x3 — keep it rolling!" ~70x a run) and the chain-break
gloat one line (~34x a run): both are living pools now
(CHAIN_CALLOUTS x3/x5 = 6 each, x8/x10 = 5 each,
CHAIN_BREAK_GLOATS = 5), drawn through a hearing-weighted
picker on the shared lineUse record. Wingman-hurt exchanges
2 -> 4 variants; swarm taunts 3 -> 5. 28 new clips; manifest
166 -> 194 lines, all stageable lines voiced. Landscape
playtest journal after: 31 lines voiced, 31 unique.
(9) LENGTH — time-to-boarding ~30 min (Grok's stopwatch)
against Michael's ~20 min target; Ledger City and Defense
Grid were the long acts. 27 mid-act groups cut from the
authored encounters (129 -> 102): repeat variations only —
every first-contact lesson, the beacon lesson, and each act's
closing ramp survive. The length model: ~31 -> ~24 min of
perfect play (Ledger City 6.6 -> 4.5, Defense Grid 7.8 ->
5.1); first boss at ~6.9 modelled min. Honest note: still
above 20 on the model — deeper cuts would eat authored
lessons and finales, so this is the trim that keeps the spine.

LEFT FOR MICHAEL'S CALL (not auto-changed): Grok counts RCK
at ~half of all kills (was 13–27% in round 14) and never
dying, against the doctrine that RCK helps and never beats
the game for the player. The wingman got stronger across
rounds 15–16 on Michael's own orders (he was dying
constantly); whether to trim his damage now is Michael's
decision, presented with this round's report.

Verification: npm test exit 0 (79 PASS/OK), npm run build
exit 0, landscape playtest clean (pilot died 139s / 5 hits /
59 kills; wingman 3 breakaways, 0 deaths; journal 31/31
unique). Boss-tempo and level1-length as above.

## 32. 2026-12-01 — Round 20: RCK's return gets a real absence + a countdown

Michael, playing round 19's build (and answering the
kill-share question sideways — RCK plainly DOES die in a
human's runs, whatever Grok's bot saw): "I like the idea of
him dying and then reappearing... but there was no real
countdown until he came back — he was just coming right back
immediately. It was like within a second."

Diagnosis: the true-death path was already honest (ejection
-> 25s reinforcement clock -> one spawn site). What Michael
saw was the EVADE cycle: bail at 40% hull, repair at
REPAIR_RATE 0.22 (22% of max hull per second), return at 70%
— the whole out-and-back took ~1.4s, which reads exactly
like dying and instantly reappearing.

FIX: (1) REPAIR_RATE 0.22 -> 0.06 — the same repair now
takes ~5s off the wing, a real absence that does not strand
the player mid-fight. (2) The countdown is ON SCREEN: the
HUD's left stack gains an RCK status line — "RCK DOWN —
REINFORCEMENT IN Ns" ticking live while he is down, and
"RCK REPAIRING — N%" while he is bailed and patching. A HUD
readout, not a caption: small, top-left with the other
status lines, never over the fight.

Validator contracts updated to the new deliberate tuning
(not loosened to pass — rewritten with the reasoning in):
the evade scenario now asserts a 3.5–7s fallback (measured
5.2s in its fixture), and the 33%-hull breakaway scenario's
bound moves 32s -> 40s as the passive-only worst case (full
repair ~6s + 30s passive charge; live combat feeds the
meter faster — Grok measured ~25s gaps).

Still Michael's call, un-nerfed: RCK's ~50% kill share
(Grok's count). His round-20 message leans toward RCK
staying a real presence who can die and return; no damage
change made.

Verification: wingman validator exit 0, full npm test
exit 0, build exit 0 (build run before the doc commit).

## 33. 2026-12-02 — Round 21: turning sideways forces fullscreen

Michael played the live build on his phone: rotate to landscape
and the BROWSER rotates with it — address bar, tabs and all,
sideways across the top of the battlefield. His order: when you
turn the phone (which the gate already demands), it needs to
force fullscreen.

Browser reality: fullscreen needs a user gesture; the rotation
itself is not one, so no page can fullscreen on rotate alone.
The tap is the turn instead:

- The portrait gate now carries a pulsing TAP FOR FULLSCREEN
  pill. A tap on the gate calls the existing goFullscreen():
  requestFullscreen({navigationUI:'hide'}) then
  screen.orientation.lock('landscape') — the lock rotates the
  screen even before the hand finishes turning. The gate still
  lifts only in landscape and offers no way past itself; the
  tap does not skip the turn, it performs it.
- Already sideways but still windowed (the exact state Michael
  hit): a document-level pointerdown listener takes the game
  fullscreen on the first tap anywhere, whenever a phone-like
  device is not fullscreen. If fullscreen is later exited
  mid-game, the next tap re-enters it.
- Retries are spaced (1.5s) but never latched: gameplay taps
  land many times a second, and a browser that just refused —
  or a phone with no fullscreen API — should not be re-asked
  on every one. The corner chip stays as the manual retry.

This supersedes the 2026-11-30 instruction-only gate (entry
26 era): that call avoided Chrome's exit-hint bar; Michael
has now seen the windowed-sideways cost himself and ordered
fullscreen forced anyway.

Validator: validate-mobile-landscape now also pins the gate
tap wiring, the TAP FOR FULLSCREEN wording, the pointerdown
path, and the tap-hint style. Full npm test exit 0, build
exit 0.

## 34. 2026-12-02 — Round 22: checkpoints that survive, and a save you can carry

Michael: "Make checkpoints on game so you don't restart after
death. Save locally but make save file a dl so you can play on
more than one device."

ROOT CAUSE, found in the shell wiring: this build booted
through startFreshTestRun — "during public testing every page
opening is a clean run." It WIPED every save key on load and
held the campaign in memory only. Act checkpoints existed and
GAME OVER offered CONTINUE within a page session, but a
reload, a browser restart, or a second device erased the run
entirely. The on-screen notice even said so: TEST RUN ·
RELOAD STARTS FRESH.

FIXES:
1. The campaign slot persists. main.ts now constructs a real
   CampaignSave over localStorage for the default slot (the
   starter fighter fit is seeded once, not forced every boot).
   Only the section-review slots (test:*) keep the clean-room
   behaviour — that isolation is what they are for. The notice
   now reads PROGRESS SAVED ON THIS DEVICE.
2. First-act deaths get a CONTINUE. A fresh run banks its
   opening checkpoint (LAUNCH) inside reset(), where before
   nothing banked it until an act advance. A resume from the
   top still runs the launch reveal before any encounter
   spawns (boss-tempo's contract), exactly like a fresh start.
3. Mid-act checkpoints. Halfway through a flight act's
   authored groups, the run banks a "<ACT> MIDPOINT" checkpoint
   carrying resumeGroup; resume starts the encounter director
   at that group (new startAtGroup on the director, clamped),
   so dying near the end of a five-minute act replays at most
   half of it. resumeGroup is sanitized/clamped in the snapshot
   parser like every other untrusted field.
4. The save as a file. New SaveFile module: the whole campaign
   record in a kind-tagged envelope (coded-xrp-save, v1),
   downloaded as coded-xrp-save.json from the game menu's new
   EXPORT SAVE FILE button; IMPORT SAVE FILE reads one back
   through parseDefinitiveSave — the same hardened parser that
   guards local storage — and applies it through CampaignSave's
   validated atomic update, then reloads into it. A foreign or
   hand-edited file can produce a valid save or nothing.

Validator: validate-checkpoints gains the round-22 contracts
(static wiring + resumeGroup round-trip/clamp behaviour).
Full npm test exit 0 (79 PASS/OK), build exit 0.

## 35. 2026-12-02 — Round 23: a hit costs a notch of gun; stray lines removed

Michael played the merged main build and sent three screenshots
plus voice notes. Three findings, all verified against his shots
before touching code:

1. THE WEAPON NEVER GOES BACKWARD. His rule, stated twice in one
   evening: "when you get hit, it needs to go back a weapon... if
   you're doing rapid fire, it goes back one." Corn's counterpoint
   arrived minutes later — Corn LIKES the laser — and Michael's
   synthesis: keep the beam, but getting hit has to cost it. The
   laser pulse is max rapid (4) on a beam family; it was permanent
   once earned, which made the top of the game "too easy... and
   boring just a little bit."

   RULE (damagePlayer, hull path only): a hit that reaches the
   hull costs exactly one notch. Shield-absorbed hits cost
   nothing (the shield did its job), and the killing blow costs
   nothing (the checkpoint retry keeps the banked gun).
   - Campaign armory (new FighterArmoryPort.downgradeWeapon,
     written through CampaignSave like every armory change):
     rapid steps back first — 4→3 ends the laser pulse on the
     spot — then weapon level falls to the PREVIOUS milestone's
     points (200→120, 120→64, 64→24, 24→0), no partial credit.
     Floor: level 1 / rapid 0 has nothing to lose. Everything
     lost is re-earned through the normal points/rapid paths.
   - Ladder modes (knockWeaponDown): xpLevel falls to just under
     the highest crossed WEAPON_TIER_LEVELS threshold — exactly
     one tier — and climbing back re-earns the tier and its
     upgrade pick.
   The weapon label in the HUD updates on its own (LASER PULSE I
   → LIQUIDITY BEAM IV), so the cost is visible the moment it
   lands.

2. THE SIDE LINES. His screenshots show long green bracket lines
   with small square nodes running down both edges of Ledger
   City. Source: drawGroundInfrastructure painted scrolling
   "conduits" at w*.08 / w*.92 for ledger_city and
   regulatory_outpost — red before district restoration, green
   after. In the world they meant "district power grid"; on a
   phone they read as stray line drawings floating over the
   streets, and Michael could not tell what they were. Removed,
   same call as the round-14 green plus: restoration still
   tracks, it just isn't painted as line art. The linked-relay
   dashed telegraphs stay — those are tied to real hazards.

3. THE ASTERISKS. His second screenshot shows a perfect green
   8-spoke star with a ring — drawStrafeFlashes, RCK's round-19
   signature kill flare, drawn as eight equal spokes plus a
   perfect circle. Geometry, not an explosion. Redrawn: twelve
   irregular sparks rolled per kill (angle jitter, length
   0.5–1.35×, width 1.4–3.6) with ember tips and a soft shrinking
   core — debris, not a diagram. Still green, still his alone,
   still half a second.

OPEN (Michael thinking aloud, laid back to him once with the
facts): Earth currently fields exactly two weapons — Liquidity
Beam I–IV, then Pulse Lance I at 200 WPN points, the very end of
the run. Three more families exist in the armory (Liquidity
Rocket, Plasma Hammer, Ledger Arc) but are staged for later
worlds. His lean: upgrades a little faster so more guns show in
Part 1; his check: "we're just early in the game." Awaiting his
pick — pace unchanged this round.

Validators: validate-fighter-armory gains the downgrade
behaviour suite (rapid-first, beam loss, milestone fallback,
shield-free, floor, re-earn); validate-weapon-ladder gains the
tier step-down; validate-rck-wingman-director pins the burst's
irregular sparks; validate-checkpoints pins the conduit removal
and the knockWeaponDown wiring. Full npm test exit 0, build
exit 0.

## 36. Round 24 — real explosions, and the boss talks from a head (2026-12-02 evening, Michael's play shots + voice notes)

Two calls from Michael in one sitting, both about things drawn
on the screen pretending to be something they're not.

1. EXPLOSIONS ARE A SPRITE SHEET NOW. What a kill actually drew:
   a 6-frame spark the size of a coin, plus spawnDebris — ten to
   sixteen short line streaks, default hue 130–190 (green-cyan).
   On a phone, the lines WERE the explosion. Michael: "instead
   of explosions like animations it's got just little green
   lines." No explosion sheet existed anywhere in his assets
   (searched the repo, the vault, the packs — only the single
   fx_explosion_impact still), so one was made: a 7-frame pixel
   fireball sequence (flash → fireball ×3 → break-up with smoke
   → embers → ash), generated on black, keyed off black the way
   hit_spark was, boxed to 192px frames, each frame inspected at
   zoom before acceptance. A second copy is hue-shifted to RCK
   green. Both live at public/assets/vfx/explosion{,_rck}.png,
   in the manifest as spritesheets (7 frames, 192×192, 16fps)
   and in the FX registry. drawRing plays the sheet first
   (hit_spark → burst_ring → ring stroke remain as fallbacks),
   stepping frames by the burst's own age as before. ring() no
   longer calls spawnDebris — debris survives only as the
   wingman's orange damage-spark trail. rckBlast is now ONE
   green burst at scale 1.6: the round-19 star flare and the
   round-23 irregular sparks are both deleted (field, ticker,
   draw, call sites, STRAFE_FLASH_LIFE) — three rounds of drawn
   signatures all read as stray lines; the sheet ends it. RCK's
   own ship death plays the green sheet at 1.3. A boss death
   raises three bursts: scale 2.3 at center, 1.1 off each
   shoulder. Ring items carry maxLife now, so per-item life
   fractions are honest (the old BURST_LIFE*1.6 ring ran its
   radius math negative for its first quarter-second).

2. THE BAD GUY TALKS FROM A HEAD, NOT A DIALOGUE BOX. Michael:
   "when the bad guy talks it shouldn't show like dialogue on
   the screen — a little head needs to pop up somewhere at the
   very top... animate it like it's a mouth that talks, in a
   loop... once he's dead we don't see him again, we see the
   next bad guy." Build: VoiceDirector now dispatches
   coded:voice-started when a clip actually takes the stage
   (a queued line announces at its real start, not at staging).
   Game2A holds bossTalk {speaker, text} from that event,
   cleared by the matching coded:voice-ended (round-19
   ownership) or by the boss's death. drawBossTalkHead draws
   the CURRENT boss's art (talk-scene bossKey → live boss →
   warship, in that order) circle-cropped at the top: big
   (r=38) top-center in talk scenes, small (r=24) tucked
   top-right under the STAR MAP corner mid-fight, clear of his
   health bar. The loop: two layered sine rhythms bob and
   squash the head at a speech cadence, ring pulsing in boss
   red; the only text is his NAME — the words are heard, never
   written. In drawTalkScene, a boss line now routes to the
   head (plus dim and the TAP hint) before any panel exists;
   RCK and XRPMan keep their panel. A dead boss resolves to no
   face at all — bossTalkFace returns null and the head simply
   never appears for him again.

Validators: new validate-boss-talk-head pins the sheets
(manifest, files, registry, drawRing's rck choice, boss burst),
the voice-started wiring, the head's no-line-text rule, the
talk-scene boss branch ordering, and bossTalk clearing.
validate-rck-wingman-director's signature block rewritten:
breakaway kill = one rck burst at scale >1.5, ordinary kill =
one unflagged burst, strafeFlashes/drawStrafeFlashes absent
from source, ring() free of spawnDebris. Full npm test exit 0,
build exit 0.

## 37. Round 25 — real faces, and a face moves only while its voice plays (2026-12-02, Michael's calls)

Michael played round 24 and never saw the boss's head — then saw the demo and corrected it flat: "That's not a head. That's a spaceship buddy." The round-24 head wore the boss's SHIP art. His direction, in order: the enemy gets a FACE and a whole character sheet (he is fought in person on the ship, and later stands as a boss in the 3D world); the face animates in a talking loop; the same treatment for RCK and XRPMan; and the law of the loop — **it only moves while he is talking; when he stops talking, it stops moving.**

- **Gary Fog's character sheet** (draft 1, Michael approved the face direction): gaunt lane-warden, green-lit eyes, gray beard fraying into fog, mist venting off the shoulders, the red core in his chest tying the man to his ship. Front/side/back full body + two head studies — the body serves the on-ship fight now and the 3D-world boss later. His front portrait is cropped as the face asset: `public/assets/portraits/gary_fog_face.png`, registered in the manifest (`portraits/gary_fog_face`) and carried on his boss record (`BossDef.face`, registry) — the asset-consumers rule requires a content record behind a dynamic id, and the record is the canon home anyway. Sheets for the Behemoth, the Clarity Destroyer, and the Warship's commander follow in the same style; until a boss has a face, his head still wears his ship art (round-24 hover), never a wrong face.
- **The talking face** (`drawTalkingFace`): circle-clipped face; the jaw is the lower face stretched down a few pixels from a split just under the mouth (pivot at the split hides the seam), layered over a speech-cadence bob. It is driven by a **talk clock** that advances only while that speaker's voice clip is actually playing: `voiceLive` (set by `coded:voice-started` for any speaker, cleared by the matching `coded:voice-ended`) gates `scene.talkClock` in talk scenes and `bossTalkClock` for the in-fight head. Voice stops → clock stops → the face freezes mid-pose. No voice, no motion.
- **All three speakers**: the boss's head (big in talk scenes, small mid-fight) routes real faces through `drawTalkingFace` with the red ring and halo; the talk-scene panel portraits for RCK (jaw split 0.64) and XRPMan (0.66) draw through the same helper in their own ring colors.
- Validator: `validate-boss-talk-head.mjs` extended (face manifest + record + file, talk-clock gating on the line's own voice, panel and head both routing through the talking face). Full suite + build green.
- Note for future voice work: ElevenLabs reported the account past due on 2026-12-02 (TTS refused, reads fine) — new clips wait on Michael settling the invoice; all existing lines are already rendered, so nothing in the game is blocked.

## 38. Round 26 — Gary Fog is Gary Gensler; the face is swapped (2026-12-03, Michael's canon call)

Michael, on the draft-1 sheet: "Wait, that looks like me. Change it a little... We don't want me to be the evil guy... **Gary is Gary Gensler. This is XRP.**" Canon, settled by the owner: Gary Fog IS Gary Gensler — the SEC chair who fogged XRP's lane; the whole Regulatory theme was always him.

- **Draft-2 sheet**: bald, prominent ears, gaunt clean-shaven bureaucrat face, short gray stubble; same black regulator coat, green light-lines, red chest core, shoulder fog vents. Front/side/back full body + two head studies. Michael's verdict: "It definitely looks like that ugly bastard. Perfect."
- **Swap**: `public/assets/portraits/gary_fog_face.png` now carries draft 2's front portrait (manifest bytes/sha256 re-stamped); the talking head in game wears Gensler, not the draft-1 face. Sheet filed as canon in the vault (`characters/12-gary-fog-gensler-character-sheet.png`, INDEX-stamped 2026-12-03).
- **The talking loop** (Michael's spec: a dialogue fitted exactly to the loop's length, head turning back and forth while he talks, seamless loop): the line is written — "Let me be clear. Come into compliance. This lane is mine. Every token on it is a security. And I will fog it, end to end, before I let a single one of you fly through." — and the render is staged, but ElevenLabs is STILL past due (401 payment_required, re-checked 2026-12-03): Gary's voice cannot render until Michael settles the invoice. No substitute voice was used. The loop ships the moment the account clears.
- Next in this lane: character sheets + faces for the Regulatory Behemoth, the Clarity Destroyer, and the Warship's commander, in Gary's approved style.

## 39. Round 27 — every boss has a face (2026-12-03, Michael's playtest)

Michael played production and never saw a boss's face: his saved campaign was already past Gary (the one boss with a face), and every boss ahead of him — Behemoth, Clarity Destroyer, the Warship — still talked from a ship in a circle. His standing spec, restated: every place the bad guy speaks, his FACE pops up in a small circle and talks — voice only, never dialogue text.

- **Three character sheets** in Gary's approved style (black regulator coats, green light-lines, red chest cores, shoulder fog): the **Regulatory Behemoth** (hulking, bull neck, cross-scarred cheek), the **Clarity Destroyer** (lean silver-haired zealot, scar through the brow), and the **Warship's commander** (silver flat-top admiral, gold rank braid — the warship speaks through her captain now).
- **Faces wired**: crops at `public/assets/portraits/{regulatory_behemoth,clarity_destroyer,regulatory_warship}_face.png`, manifest-registered; Behemoth/Destroyer carry `BossDef.face`; the warship's face resolves in `bossTalkFace` before her ship-art fallback. No Earth boss talks from a ship anymore.
- The scripted boss lines were already voiced (63 boss clips in the manifest) and the head already keyed to real clip starts (rounds 24–25) — the missing piece was only ever the faces. Text-only director taunts remain voiceless by design until ElevenLabs clears (past due since 2026-12-02); no face will ever move without a voice behind it (Michael's law).
- Validator extended (all three faces: manifest + file + record/draw-site refs). Sheets to the vault as canon (characters 13–15).

## 40. The mothership decision — empty starter vessel, turn-based RPG later (2026-12-04, Michael)

Michael played production and found the old road: fly up in the 2D sprite ship (not the new 3D model), into the old six rooms full of the same enemies, with the old sprite XRPMan ("jumps backwards, looks like a grasshopper"). The new work exists in the build — `regulatory_warship.glb`, the district mothership, the skinned 3D XRPMan (`xrpman.glb`, 3f25b36) — but the flight path never takes the player there.

His direction, settled 2026-12-04:
- **Base = the first, big deck.** The Sep 6 state (130690f → 263099c): the authored boarding deck inside the hull at its biggest (boarding_deck.glb 4.05 MB, vs 3.1–3.7 MB after later rebuilds), fighter docking (ships parked inside), doors in the deck data, and the captured-ship mesh flight connected (263099c). Enemy population then: a token capture trio in one room — vs every room stuffed after the Sep 13 tactical chapter (7833425/358c806) and the Sep 15 sector rebuilds that shrank the deck.
- **Empty, completely.** The restore strips ALL enemies out of the mothership. It is a starter vessel, on purpose.
- **Kept, untouched:** the capture trigger, getting to the front of the ship / the deck, and flying the captured ship in 3D (still in the game; worked on later).
- **The interior's future is an RPG:** turn-based battles in the ship (per the 2026-11-28 interior-battles design), with decks and floors built using GPT the way the Legend of Silka castle floors were built — pieces on an empty shell. That is why the vessel starts empty and big.
- Round 28 (next build): on a branch off current main — restore the big deck model, empty the deck data, park the fighters, keep the flight handoff; the current game's flight campaign (rounds 8–27) is NOT rolled back. The legacy 2D on-foot path stays as-is until the RPG build replaces it.

## 41. Round 28 — the empty mothership, restored (2026-12-04, branch muse/rck-empty-mothership)

Built on Michael's tap the same morning entry 40 was recorded. Archaeology confirmed the base: the Sep-6 deck (model at 130690f, layout at 263099c) shares today's schema exactly (frame/rooms/doors/core/landing/crew, 8 rooms, 7 doors), so the restore is a data swap plus three small code gates, not a rewrite.

- **Deck model**: `boarding_deck.glb` restored to the 130690f bytes (4,046,020 — the biggest deck ever authored; the live one had shrunk to 3,682,900). Manifest bytes/sha256 re-stamped; asset-integrity green.
- **Deck layout**: the 263099c `boarding-deck.json` (Sep-6 room sizes/positions, terminals, doors, core relays, landing, crew) with `enemies: []` in all eight rooms. Note for the record: even the Sep-6 data carried 7 holdouts (security 3, engineering 4) — Michael's "completely empty" is a deliberate strip on top of the pinned version, exactly as he ordered it.
- **Scripted spawns gated**: `BoardingScene.spawnRoom()` also hard-spawned a warden per room, the bridge captain, and the core relays regardless of data. New `VESSEL_EMPTY` in `BoardingLayout.ts` — derived from the data itself (`DECK.every(room => room.enemies.length === 0)`) — makes spawnRoom return immediately. No guards, no minibosses, no relays.
- **Doors unlocked**: `BoardingQuest.lockReason()` returns null while the vessel is empty — every door panel hides (open) and every room is enterable; the step gates wake back up automatically when RPG content repopulates the data. The objective line tells the truth meanwhile: "The captured Warship is yours — an empty vessel. Walk her decks."
- **Fleet parked**: the Sep-6 code only ever parked the player's fighter; the other two (whichever of fighter_player / fighter_xrpl_striker / fighter_ledger_warden the player didn't fly) are now loaded by `MeshRuntime.showBoarding` and parked by `BoardingScene` on the hangar's back row (x ±4.8, z −33.5, angled toward the ramp), with walk-collision boxes. Three ships in the bay, as designed in September.
- **Untouched**: the capture trigger, the landing/docking flow, the captured-ship 3D flight (MeshRuntime space/hub/districts), the whole flight campaign, and the legacy 2D on-foot path (the RPG build replaces it later).
- **Validators**: new `scripts/validate-empty-vessel.mjs` guards the empty law (data empty, GLB bytes/sha, VESSEL_EMPTY derivation, spawn/door gates, fleet wiring). `validate-boarding-quest.mjs` updated where it encoded the old law: rooms now assert ZERO enemies, and the core asserts UNLOCKED. The quest step machinery itself (clears, terminals, dialogue effects, defeatCore) is unchanged and still fully asserted.
- Data-driven by design: the day the RPG build puts content back into a room's list, `VESSEL_EMPTY` flips false and the combat/door machinery returns without a code change — the empty state is a property of the vessel's data, not a mode bolted onto the game.
- Build note: the first full build caught a tsc-only failure the node validators could not see — with every `enemies` array empty, TypeScript inferred `never[]` for the deck JSON and rejected the destructure in `BoardingLayout.ts`. Fixed with an explicit `[number, number][]` cast on the enemies map; build green after (tests were already green — the cast is type-level only).

## 42. Round 29 — the walkthrough stack found, ported, and given to the campaign (2026-12-04)

Michael rejected round 28's ship (right deck, wrong everything else)
and pointed at the real one from memory: finger-steered XRPMan with
real animations, pinch zoom, a huge hangar — built with Meshy. The
archaeology landed in the unmerged Nov-9 GPT stack: PR #145 (deck
map), #146 (peaceful free-roam: touch-the-floor steering, pinch/orbit
camera, zero enemies, no combat chrome), #147 (the corrected Nov-08
Meshy Neon Sentinel with a real Running clip, stored as 7
integrity-checked fragments + a materialize script).

Round 29 ports that stack by hand onto current main + round 28:

- `WarshipDeckMap` + `DeckMapGeometry` ported; minimap click opens
  the full deck map in every boarding mode; opening it holds the
  simulation (combat included).
- `BoardingScene` gains the peaceful mode: `walkthrough` (isolated
  review, test-slot only, quest.begin skipped, zero quest writes —
  machine-checked) OR any boarding while VESSEL_EMPTY. Peaceful =
  Sentinel hero (scaled 1.9304/1.70), hold-and-drag floor steering
  at 4.2 m/s with the Running clip, Idle on release, two-finger
  pinch zoom + orbit, DECK MAP / RESET VIEW chrome, no jump, no
  combat HUD.
- The campaign door (Michael's requirement — his real save stands
  in this ship): peaceful campaign keeps quest.begin, story
  dialogue, terminals and the departure spine. Room entry routes
  through `enterPeacefulRoom` — the ONLY quest-writing path in
  peaceful mode: quest.enter (checkpoints) + clear-on-arrival (core
  via defeatCore), so no fight gates a terminal. Mr Zamn follows
  with a light companion follow; the bridge shop panel (DEPART /
  CIVIC) stays reachable; the bridge-secured capture clock simply
  runs out.
- Sentinel pipeline ported whole: build-assets fragments,
  materialize script wired into pretest/prebuild/predev (the GLB is
  generated, gitignored, sha-verified de914398…), manifest entry.
- Payload honesty: the swap (+853,800 over the legacy hero) plus
  round 28's parked fleet measured showBoarding at 13,225,656
  resident bytes — over the boarding district's 12 MiB budget. Per
  the district guard's own doctrine the ceiling was raised
  deliberately, in the open: boarding maxLiveBytes 12,582,912 →
  13,500,000 in warship-districts.json, and validate-district-routing
  now judges a district-carrying route against its own district's
  declared budget (other routes keep the strictest).
- Validators: validate-warship-walkthrough rewritten for the port
  (isolated mode writes nothing; campaign writes only via room
  entry), validate-deck-map + validate-sentinel-nov08 ported and
  adapted, validate-empty-vessel unchanged. Full suite + build green.

Acceptance is Michael's: export the campaign save from the live
game, import it on the preview, and spawn standing in the restored
ship wearing the Sentinel. The isolated `?review=walkthrough` link
is the quick look. NOT merged — PR #165 carries rounds 28+29;
production still runs rounds 8–26 (+27 on its own preview) until
Michael taps the merge.

## 43. Round 30 — the GPT deck and the Meshy ships (2026-12-04, Michael's playtest verdict)

Michael played the round-29 preview: the Sentinel body is RIGHT
("Xrpman looks good though") — but "the hangar was much bigger.
And the new meshy ships where there." He sent his Meshy library
screenshots and the canon: "We have 3d meshy models of the cruiser
and 3 enemy ships." Round 28 had restored the wrong era's deck and
parked the small game fighters; both are corrected here.

- Deck: the GPT-era layout (the walkthrough stack's own data —
  hangar 16 wide, security 14, rescue 24, command 18, core 16)
  with its matched deck model (3,682,900 bytes; the blob is
  identical to the Sep-15 Command Access era model). Enemies
  stripped — the empty law holds; VESSEL_EMPTY unchanged.
- Ships: two Meshy originals, optimized with gltf-transform
  (weld → simplify → 1024 textures → quantize → prune):
  `meshy_striker_landed` (XRPL Striker Landed, Meshy task
  2b7b4257; 56.9 MB master → 3,766,048 bytes, 83K verts) and
  `meshy_cruiser` (the Oct-26 Meshy warship download; 63.8 MB
  master → 4,418,336 bytes, 109K verts). Masters stay on file
  with Michael; the Meshy API's signed asset URLs refuse this
  sandbox's plain HTTP clients (403), so the cruiser came from
  the on-disk master and the Space Destroyer tasks remain
  downloadable later if he wants that hull instead.
- Berthing: BoardingScene.parkShip measures each hull's real
  bounds, scales it to its berth with the long axis along the
  bay, floors it, and fences it with an obstacle from the same
  measurement. Striker to port (-5.75, -25.5) at 8.2 m; cruiser
  to starboard (5.8, -29.5), width-capped at 4.2 m (5.5 m long,
  ~5 m tall — escort scale: a full capital scale cannot share a
  16 m bay with the player's fighter; a bigger bay is a future
  deck-authoring job, the GPT-decks plan Michael already named).
  The round-28 small-fleet parking is retired.
- Payload honesty: showBoarding now measures 20,301,632 resident
  bytes; the boarding ceiling was raised deliberately, in the
  open: 13,500,000 → 20,750,000 in warship-districts.json.
- Validators: validate-empty-vessel rewritten for the GPT deck
  and the Meshy berths (dims, deck bytes/sha, both ship manifest
  entries, parkShip wiring, fleet retired). Full suite + build
  green (recorded at ship time).

Acceptance is Michael's: same save-file bridge onto the preview —
spawn in the bigger hangar with the Striker and the cruiser
berthed beside his fighter. Ship orientation (nose direction in
the raw Meshy exports) is a playtest call: parkShip's yaw
constants are the one-line fix. The claw/blade enemy ships in
his screenshots are app-side Meshy models the API list does not
carry; they join when he sends those GLBs. NOT merged — PR #165
now carries rounds 28+29+30.

## 44. Round 31 — the real capital hangar, found and ported (2026-12-05)

Michael rejected round 30 ("still not the one... old style ships
crammed in") and named the build from memory: sliding doors, our
built ship parked inside, the ship warped at first and fixed, and
XRPMan's shoulder warped and fixed. The full branch list (183 —
earlier sweeps were filtered samples; that miss is on Muse) holds
the GPT lane's Nov 10–15 continuation, integrated at
gpt/warship-capital-hangar-neutral-idle-qa (30f2143): striker-hangar-
replacement ("symmetric full-detail Striker geometry" — the warp
fix), all-sliding-doors, door-v2-visible-aperture, meshy-door-frame-
stage, capital-hangar-preview, and the xrpman-neutral-idle-shoulder-
repair line whose regression the QA branch runs. Round 31 ports
that build's walkthrough systems onto PR #165, gated on `peaceful`
(isolated walkthrough OR the empty campaign vessel), replacing
round 30's improvised berthing wholesale:

- Capital hangar: CapitalHangarPreview.ts (new) — CAPITAL_HANGAR
  74 x 92 m at (0,-65), REVIEW_DECK swaps only the hangar. Peaceful
  rooms render as clean procedural shells (buildEmptyWalkthroughRoom:
  tiled floor, walls cut at the seven door apertures, perimeter
  gantries in the hangar); the GLB architecture groups hide in
  peaceful mode and return with combat content.
- The ship: xrpl_striker_landed_optimized (8,248,980 B, sha
  d305c217..., 1,067,330 triangles, meshopt) via 27 build-assets
  fragments + materialize-striker-glb.mjs (pretest/prebuild/predev).
  In peaceful mode the fighter hierarchy stays (Pilot_Exit /
  Canopy_Hinge), its geometry hides, and the Striker berths in its
  place at the capital hangar's heart (scale 4.5, nose +Z, ~8.56 m).
  ModelAssets gains the MeshoptDecoder the GLB requires.
- Sliding doors: two leaves per door slide along the doorway on
  proximity (updateWalkthroughDoors, 2.5/s), hold open while the
  actor is in the aperture, and a room crossing waits for openness
  >= .85 (doorIsPassable). The Meshy blast-door frame
  (warship_door_frame_v2, 261,156 B) clones into every doorway;
  wall art now respects the door apertures. Combat HUD keeps the
  locked-leaf semantics.
- The shoulder: CharacterNeutralIdle.ts (new) — makeNeutralXRPManIdle
  builds an Idle clip from the rig's own neutral bind pose, swapped
  in for the sampled walking-stride Idle in peaceful mode only; the
  GLB is untouched.
- Deck map: QA's WarshipDeckMap (mappedRooms/bounds), adapted —
  the capital geometry follows a new capitalHangar host flag set
  from peaceful, so the campaign map shows the big hangar too.
- Retired: round 30's meshy_striker_landed + meshy_cruiser models,
  manifest entries, parkShip and the hangarShips host shape.
- Runtime: peaceful loads the Striker in the loadModels array and
  the door frame behind a catalog gate; a failed catalog read now
  degrades to no frame instead of failing the scene (the return-
  travel harness caught the ungated fetch).
- Validators: validate-striker-hangar ported from QA (real GLB
  decode through the real loader: 1 mesh, 1,067,330 triangles);
  validate-empty-vessel rewritten for the capital hangar;
  walkthrough + sentinel validators re-pinned to the peaceful
  spelling and the door/neutral-idle systems. Full suite (59
  validators) + build green; boarding payload stays under the
  20,750,000 ceiling set in round 30.

Acceptance is Michael's, same save-file bridge: spawn inside the
74 x 92 capital hangar, Striker berthed at its heart, doors sliding
as he approaches, Sentinel standing neutral. NOT merged — PR #165
now carries rounds 28+29+30+31.

## 45. Round 32 — three decks, one elevator, a map page per deck (2026-12-05, Michael's draft approved)

Michael approved the deck-plan draft the morning it was drawn
(docs/deck-plan-draft-2026-12-05.md): Deck 1 keeps the capital
hangar; its old bridge room (08, north tip of the spine) becomes the
ELEVATOR LOBBY; Deck 2 (crew deck) and Deck 3 (bridge deck) stack
above on the same spine grid; the map gets a page per deck, Silka
style. Built on PR #165's branch, peaceful mode only — combat
boarding never leaves Deck 1.

- DeckPlans.ts (new): VESSEL_DECKS — three decks of VesselRoom /
  VesselDoor data. Deck 1 mirrors REVIEW_DECK with the bridge room
  renamed '08 · ELEVATOR LOBBY'. Deck 2 mirrors Deck 1's door graph:
  Mess Hall (0,-28), The Brig (0,-14), Crew Atrium, Med Bay,
  Crew Quarters, Armory, RCK Core (0,27), Elevator Lobby (0,40).
  Deck 3 is small and tiled edge-to-edge: Chart Room (0,-1) 12x8,
  The Bridge (0,15) 24x24, Captain's Ready Room (0,31) 12x8,
  Elevator Lobby (0,40). DECK_LEVEL = 6 m between floors;
  ELEVATOR_ROOM_IDS = bridge / d2_elevator / d3_elevator, the shaft
  at (0,40) on every deck. vesselRoomAt / vesselCanCross /
  vesselInsideMargin parameterize the canonical rules by deck.
- BoardingScene: deckIndex + vesselRoomId state alongside the
  Deck-1 quest `room` (quest writes still flow only through
  enterPeacefulRoom, Deck 1 only). Upper decks are built by the same
  buildEmptyWalkthroughRoom with their own door lists at
  deck*DECK_LEVEL, no art plates yet; buildVesselDoor clones the
  sliding-door construction (Meshy frame included) per upper door.
  Doors sense and pass per deck (doorPanels carry a deck tag);
  movement resolves rooms/crossings/margins per deck; the
  floor-pick ray plane rides at the hero's deck level
  (ground.constant) — without that, finger steering from Deck 2
  would aim through the floor. The elevator panel (DECK 1/2/3)
  appears only inside a lobby; rideToDeck lands the hero in the
  target lobby facing into the deck, announces the deck, and on
  return to Deck 1 routes through enterPeacefulRoom('bridge') like
  walking in. Crew follows only on Deck 1. HUD title, room-group
  visibility and the minimap all read the current deck.
- WarshipDeckMap: vessel mode adds DECK 1/2/3 tabs; page 0 keeps
  the legacy quest-driven rendering exactly; upper pages draw their
  own rooms/doors, read the scene's vesselVisited set, and never
  touch quest locks. hereId() means the player marker and HERE
  status appear only on the page of the deck he stands on; opening
  the map lands on his deck's page.
- Validators: new validate-three-decks pins the structure (three
  decks, shaft at (0,40) everywhere, deck-scoped doors/movement,
  pick-plane level, tabs); validate-warship-walkthrough re-pinned
  for the vesselRoomId routing (the laws are unchanged). Full suite
  green (60 validators) and build green.

Acceptance is Michael's: walk the spine to the elevator lobby at
the far end of Deck 1, ride to Deck 2, walk the crew deck (the brig
is on the spine, RCK's Core under the shaft), ride to Deck 3 and
stand on the bridge. The rooms are empty shells — the FF battle
scene, encounter tables and the staged bosses (Warden at the Deck-1
core, Chief Jailer at the brig, the Captain on the bridge) are the
next rounds, now with somewhere to live. NOT merged — PR #165 now
carries rounds 28-32.
