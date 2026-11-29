# Design spec for Remy — post-round-6 feel pass

**For:** Remy, on `muse/rck-wingman-boss`.
**From:** Grok, 29 Nov 2026, America/Chicago.
**Source:** Michael approved this direction in the playtest chat ("put this in the repo as a spec"). Arcade stays — RCK in everything. Do not test for arcade's removal. `npm test` must stay exit 0. Do not touch `main`, `astra/*`, or Vercel.

**Playtest baseline:** round 6 on `ffbfc2c`. Campaign cruise (720 s): filler ~68% of the sky, arena cap exceeded in 27% of samples, strategy mix feint 56% / hunt 33% / swarm 9%, guardian taunts every ~3–4 s, wingman lost in a boss fight at 1 hp, camp-lane evade 29.3%, live chain hit ×9.

**Code pointers below are against the current muse tip, `99d9c59`** (on top of `1a1b453`, "Round 6 fixes"). Several items already landed. Read the status box before building anything twice.

---

## Status on muse tip — read this first

Already shipped in `1a1b453` (28 Nov 2026, 11:39 PM CT):

| This spec asked for | What Remy already built | Still open? |
|---|---|---|
| Feint share cut (~56% → 25–30%) | Feint override leashed: `FEINT_RUN_MAX = 3`, `FEINT_COOLDOWN = 12` in `RckDirector.ts` | Re-measure a campaign cruise. Retune only if feint is still over ~30%. |
| Boss taunts ~1 per 8 s | `BOSS_SAY_GAP = 8` in `Game2A.ts`; decision lines through `askDirector` are held during a fight. Entrance and halfway beats are not gated. | Yes — expire *queued* boss taunts after ~4 s (not built). |
| Wingman not dying in the doorway | `WINGMAN_BREAK_OFF_BURN = 1.2`: the moment he enters `evade`, `wingmanHitClock` is raised so shots stop tracking him for a breath. | Maybe. `DESPERATE_HULL` is still `0.08`. Confirm a 1-hp boss-fight hurt run before also raising it. |
| Authored groups get their sky / respect the arena cap | Deference in `updateAuthoredFlight`: when an authored spawn pushes `arenaLoad()` past `arenaEnemyCap()`, oldest filler is set `stance = 'fleeing'` until the excess is gone. Not a share cap. | Quiet window (director goes silent for a few seconds when an authored group lands) is not built. |

**Filler share cap — confirm with Michael before building.** This packet still proposes a ~40% filler cap (CHANGE 1a), because that is what Michael approved in the playtest chat. Separately, Remy's design note in `docs/rck-wingman-and-boss-design-2026-11-28.md` at `99d9c59` (29 Nov 2026, 12:42 AM CT) records: *"NO CAP anywhere… Grok's 40% suggestion is declined; do not test for a cap in later rounds."* Those two calls disagree. If the muse note is the standing call, skip 1a and ship only 1b (quiet window) plus the deference already in. Do not silently implement a cap that the muse note says was declined.

---

## Priority

Tuning first, then new features. Ship in this order.

| # | Item | Kind | Build? |
|---|---|---|---|
| 1 | CHANGE 1 — director serves set-pieces (filler cap + quiet window + cap respect) | Tuning | 1a (share cap) only after Michael confirms. 1b (quiet window) is clear to build. |
| 2 | CHANGE 2 — wingman desperation wins | Tuning | Re-play first; raise `DESPERATE_HULL` only if the break-off burn is not enough. |
| 3 | CHANGE 3 — boss taunts count | Tuning | Gap is done; add queued-taunt expiry. |
| 4 | TAKE AWAY 1 — cut feint share in half | Tuning | Re-measure; retune only if needed. |
| 5 | ADD 1 — ×10 chain payoff | **New feature (optional scope)** | |
| 6 | ADD 2 — wingman save combo | **New feature (optional scope)** | |
| 7 | ADD 3 — end-of-act grade screen | **New feature (optional scope)** | |
| 8 | TAKE AWAY 2 — no pause/setup longer than ~2 s | Tuning | Last. Do not shorten guardian creep-ins. |

---

## CHANGE 1 — The director serves the set-pieces

**Goal / why.** In campaign, RCK's filler was ~68% of the sky and the arena cap was exceeded in 27% of samples. Authored groups should feel like events; RCK should be the pressure between them, not the whole show.

**Concrete behavior.**

1. **Share cap (~40% of on-screen hulls) — 1a, pending confirmation.** While a campaign flight act is running, director filler should average about 40% of live drones (not fleeing), measured the same way the bot already does: `fill / drones` on 0.5 s samples. When filler is at or over the cap, `updateCampaignFiller` sends nothing new. Boss-fight pressure (`bossPressure` / `askDirector(6)`) is a separate stream — do not silently apply the campaign share cap there unless Michael says so.
2. **Quiet window — 1b, build this.** When an authored group actually lands (`earthEncounterDirector.update` returns `state.spawns` in `updateAuthoredFlight`), the director goes quiet for about 2–3 seconds: set `campaignFillerClock` forward and do not start a new filler formation in that window. Deference already fleeing the over-cap excess stays.
3. **Respect the arena cap.** `arenaLoad()` must not sit over `arenaEnemyCap()` once deference has had a frame to run. Authored spawns may still pierce the cap for a moment; filler then yields. Do not spawn filler when `room <= 0` (already true).

**Implementation pointers.**

- `Game2A.updateCampaignFiller` — room is already `arenaEnemyCap() - arenaLoad()`. Add a filler-share check (heads, to match the bot) and the quiet clock.
- `Game2A.updateAuthoredFlight` — deference loop is already here (oldest `drone.filler` with `stance !== 'fleeing'`). Hook the quiet window to `state.spawns`.
- `Game2A.spawnFormation(enemyKey, true)` marks `filler: true`. `arenaLoad` / `arenaEnemyCap` / `ARENA_MAX_ENEMIES_BASE` (5) / `ARENA_MAX_ENEMIES_CAP` (10) are the budget.
- On encounter complete, filler is already recalled (`stance = 'fleeing'`). Keep that. The act still closes on authored stragglers alone.

**Acceptance (playtest tools).** Re-run the round-6 campaign cruise (`grok/playtest-tools/browser/bot-round6.mjs` + `analyze-round6.mjs`).

- If 1a is built: filler share of drones, campaign-wide, around 40% (say 35–45%). Per-act, no act stays at the old 68%+ once it is past the opening seconds.
- Samples with `load > cap` drop well below 27% (target: under 5% after the first frame of deference).
- When an authored group lands, new filler spawns pause ~2–3 s, and over-cap filler flees.
- Acts still complete; filler is still recalled at encounter complete (existing validator proof).
- Fog Belt authored group times come back within ±10% of the pre-director baseline (round 6 was 18% slower).
- `scripts/validate-rck-wingman-director.mjs` stays green. If 1a is skipped, do not add a cap assertion.

---

## CHANGE 2 — Wingman desperation wins

**Goal / why.** Losing him in a boss fight should be the player's fault, not a grace-timer accident. On `ffbfc2c`, `RETURN_GRACE = 7` blocked a bail through three hits in 1.4 s; he then broke off at 0.3 hp and was shot dead 1.7 s later.

**Concrete behavior.** When a burst drops him close to death, he breaks off even if he just returned. After he is in `evade`, he must actually get out — not die in the doorway. He can still die on the wing, or in cover, or if the player leaves him under fire after the burn.

**Implementation pointers.**

- `WingmanPilot.ts`: bail rule is `hull < EVADE_BELOW` (0.25) and (`returnGrace <= 0` or `hull < DESPERATE_HULL`). `DESPERATE_HULL` is **0.08** today. This spec's original ask was ~0.15.
- **Caution:** round 5 lowered it 0.12 → 0.08 because a 0.12 band in the camp-lane run produced a 42% evade share and a min gap of 4.4 s. Do not blindly undo that.
- `Game2A.ts` already raises `wingmanHitClock` to `WINGMAN_BREAK_OFF_BURN` (1.2 s) the moment mode flips into `evade`. Keep that.
- Preferred path: re-play a hurt boss fight on the current tip. If he now breaks off and lives, leave `DESPERATE_HULL` at 0.08 and stop. If a burst still traps him in `RETURN_GRACE` until it is too late, either raise `DESPERATE_HULL` to ~0.15 *or* (safer for camp-lane) add a burst override: ≥2 hits in ~1.5 s ignores grace, same as hull < 0.15 would.
- Keep `RETURN_GRACE` at 7 s for ordinary chip damage.

**Acceptance.**

- Hurt-at-1/3 campaign or arcade boss run: a 1-hp wingman who breaks off is still alive after the burn, unless fire is still on him after it ends. Zero "died 1–2 s into the retreat" cases.
- Camp-lane 270 s (`bot-round6.mjs` camp profile): evade share ≤ 30% (round 6 was 29.3%), ejections 0.
- Cruise / mobile: ejections 0 in the standard 270 s / 233 s runs.
- Existing validator break-off proof (`wingmanHitClock >= 1` after a 1-hp break-off) stays green.
- If `DESPERATE_HULL` moves, update the validator fixture that currently asserts 10% holds and 6% bails.

---

## CHANGE 3 — Boss taunts count

**Goal / why.** A voice every 3–4 s becomes furniture. Fewer lines hit harder.

**Concrete behavior.** During a boss fight, decision / taunt lines from the director are about one every 8 seconds. A taunt that sits in the queue longer than ~4 seconds expires unspoken. Entrance, halfway, ×8 / ×10, and other beats still cut through and are never expired by this rule.

**Implementation pointers.**

- Already done: `BOSS_SAY_GAP = 8`, ticked in `updateBoss`, applied in `askDirector` (`if (decision.say && !(this.boss && this.bossSayGap > 0))`). Reset at boss spawn. Entrance and halfway do not pass through this gate.
- Still to build: `dialogueQueue` items in `setDialogue` / the tick in `updateWingman` have no age. Add a `queuedAt` (or `age`) on `{ text, priority }`. Each tick, drop `speaker === 'boss'` items with `priority === 0` that have waited ~4 s. Beats (`priority >= 1`) stay. A full queue still sheds the lowest, oldest line (`DIALOGUE_QUEUE_MAX = 3`).
- `DIALOGUE_MIN_HOLD = 2.2` and staged `clock: 4.5` stay. Do not shorten a line that is already on stage.

**Acceptance.**

- Guardian fight sample: boss *decision/taunt* lines (not entrance, halfway, or chain beats) average ≥ ~8 s apart. No repeat of "8 boss lines in a 46 s fight."
- A priority-0 boss taunt queued for >4 s never stages. A priority-1 beat queued behind a hold still stages.
- Extend the validator's existing gap proof (second flip inside the gap is silent; first flip after the gap speaks) with a "queued taunt older than 4 s is dropped" case.
- Arcade and campaign.

---

## TAKE AWAY 1 — Cut the feints in half

**Goal / why.** Feint was 56% of campaign time on `ffbfc2c` and read as random. Hunt and swarm feel deliberate; they should show through. Target about 25–30% feint.

**Concrete behavior.** Feint is a special, not a stance. The heavy opener and the due-heavy still happen. Between attempts, `hunt` / `swarm` / `probe` / `mercy` play as written in `strategyFor`.

**Implementation pointers.**

- Already leashed in `directorDecide`: `FEINT_RUN_MAX = 3`, `FEINT_COOLDOWN = 12`. A heavy launch resets `feintRun`. Rhythm feint remains `state.decisions % 7 === 6` in `strategyFor`.
- First job: one campaign cruise on the current tip, same bot, and read the strategy mix from the 0.5 s samples / decision log.
- If feint is already 25–30%, do nothing else.
- If it is still high, tighten the leash (`FEINT_RUN_MAX` or `FEINT_COOLDOWN`) or the rhythm beat. Do not remove feint, the heavy opener (`openedWave` / `heavySentAt`), or the +4 due bonus.

**Acceptance.** Campaign cruise (720 s or at least through the first guardian): feint share of director decisions ~25–30%. Hunt + swarm clearly up from 33% + 9%. Mercy still fires when the player is at ≤ 1/3 hull or 1 hp. Existing "priced-out heavy, feint is a minority, heavy still launches when the room opens" validator proof stays green.

---

## ADD 1 — ×10 chain payoff (new feature)

**Goal / why.** The chain is the best moment in the game, and right now ×10 is a line and a HUD pop. The classics pay the cap out.

**Concrete behavior.** The first time a chain reaches ×10 in a run (or each time it reaches ×10 after breaking and climbing again — once per climb, not every kill at ×10):

1. A brief, tasteful screen flash (about 0.25–0.4 s, not a strobe). Mobile-safe: no seizure-rate flicker, no covering the ship or the chain readout.
2. RCK's line. Keep the existing beat: `sayBoss('x10. Nobody holds that. Nobody.', 1)` in `chainKillScore`.
3. A short power-up, about 4–6 seconds: a visibly wider spread (one extra pair of lanes, or a small fan). Temporary only — not a permanent barrel, not an upgrade rank. Does not stack with itself. Clears on death. Must work in arcade (`currentVolley` / ladder + barrels) and campaign (armory returns a fixed `weapon.shots` — wrap or add a short-lived offset there too).

**Implementation pointers.**

- `Chain.ts`: `CHAIN_MAX = 10`, `chainKill` already returns `milestone === 10` on the climb.
- `Game2A.chainKillScore` already sets `chainFlash = 0.35` and speaks the line. Keep the line; add a stronger (but still short) full-screen flash and a `chainPayoffClock`.
- Apply the extra lanes in `currentVolley()` (arcade) and in the armory branch of the same function (campaign), gated on the clock. Do not write the armory's saved pattern.
- Do not multiply XP; the chain stays a score chase.

**Acceptance.**

- `force-chain-round6.mjs` (390×844) at ×10: flash is visible, line stages as a beat, spread is visibly wider for 4–6 s, then returns. Repeat climb after a break pays out again; kills while already at ×10 do not re-trigger.
- Mobile: flash does not cover the chain readout, ⛶ / STAR MAP / ❚❚, or the dialogue box. No rapid flicker.
- `npm test` exit 0. Add a small unit/validator hook for "milestone 10 starts a payoff clock; a second ×10 kill in the same chain does not reset a full extra duration" if it stays cheap.

---

## ADD 2 — Wingman save combo (new feature)

**Goal / why.** The partnership should go both ways. If you kill whatever is on him, he notices.

**Concrete behavior.** When the *player* (not the wingman) kills the enemy that is targeting or chasing the wingman — the closest threat to him, or the hull that just damaged him — he thanks the player (a beat, not chatter) and fires his existing comeback burst (`BURST_SECONDS = 3.5`, twin spread already in `updateWingman`). Rate-limited by `SAY_GAP` (6 s). No trigger if he got the kill, or if the foe was the player's ordinary target with no threat to him.

**Implementation pointers.**

- New line pool on `LINES` in `WingmanPilot.ts` (e.g. `saved`). Speak as a beat (`sayBeat`, priority 1) so the queue cannot eat it.
- Tag the threat in `Game2A` (or pass it into `stepWingman`): last drone that subtracted `wingman.body.hp`, or the nearest non-fleeing drone / diving hull in his column while he is in `evade` or under fire. Hostile shots today aim at the player (`ENEMY_FIRE_ARC`) and can still hit him, so "the hull that just hurt him" is the cleanest rule.
- Player vs wingman bolts must be distinguishable (wingman bolts are spawned in `updateWingman` with `WINGMAN_BOLT_DAMAGE`). Mark the source on the bolt, and only fire the combo on a player killing blow.
- Reuse `state.burst = BURST_SECONDS`. Do not invent a second burst.

**Acceptance.**

- Scripted case: tag a drone as the wingman's threat, kill it with a player bolt → thank-you line stages, `wingman.burst` goes to ~3.5, twin spread is visible.
- Killing that drone with a wingman bolt does nothing special. A second save inside `SAY_GAP` does not chatter.
- Camp-lane / cruise: no extra ejections, no dialogue-queue overflow (`DIALOGUE_QUEUE_MAX` still 3).
- Validator proof for the happy path and the "wingman got the kill" negative.

---

## ADD 3 — End-of-act grade screen (new feature)

**Goal / why.** One short screen that makes people want to run it again.

**Concrete behavior.** At the end of each campaign flight act, and after a guardian goes down, pause on a small overlay (same family as the upgrade choice, not a new UI system) that shows:

- kills this act
- best chain this act
- hits taken this act (hull or shield — any `damagePlayer` that was not ignored by `playerHitClock`)
- wingman survived (yes / no)
- a grade: S / A / B / C

Tap, click, or a ~3 s timeout dismisses it and the existing checkpoint banner / next act starts. Skippable, readable at 390×844, no new buttons under the thumb cluster. Arcade analogue: show the same screen at wave-clear or at run end, so the mode is not left out.

**Suggested rubric** (tune after one bot pass; keep it this simple):

| Grade | Rule |
|---|---|
| S | Wingman lived, hits ≤ 1, best chain ≥ 8 |
| A | Wingman lived, and (hits ≤ 3 or best chain ≥ 5) |
| B | Wingman lived, or (hits ≤ 3 and best chain ≥ 5) |
| C | Everything else |

If the wingman was toggled off, drop the "lived" clause and grade on hits + chain only.

**Implementation pointers.**

- Hook `completeMissionFlightAct` and the guardian-down path in `Game2A` (the place that already calls `wingmanBossDownLine` and `recordCheckpointForCurrentAct`).
- `chain.best` and `kills` are run-wide. Snapshot per-act counters at act start (`earthEncounterDirector.start` / act advance): `actKills`, `actHits`, `actBestChain`. Hits increment in `damagePlayer` after the `playerHitClock` guard.
- Draw like `drawUpgradeChoice` / `drawMissionBanner`. Do not block forever; the 2.8 s banner can follow the grade, not replace it.

**Acceptance.**

- Campaign cruise: a grade screen appears at each flight-act close and after the first guardian, with four live stats and a letter that matches the rubric.
- Dismiss works on desktop and 390×844; a timeout also advances. The next act still starts; checkpoints still save.
- Arcade wave-clear or run-end shows the same idea.
- No new console errors. `npm test` exit 0.

---

## TAKE AWAY 2 — No dead air longer than ~2 s

**Goal / why.** The sky is busy now (campaign empty-sky 45% → 7% in Orbital Approach). Keep it that way. A pause or setup longer than about two seconds before a fight should go.

**Concrete behavior.** Authored `restBefore` waits cap at ~2 s. Empty-sky gaps between a cleared group and the next spawn stay under ~2 s in flight acts. Do **not** shorten guardian creep-ins: `EarthBossFlow.ts` validators require `creepSeconds >= 2.5`, and that entrance is theater, not dead air.

**Implementation pointers.**

- The long waits are in `cloud_descent` (`EarthFlightEncounters.ts`): CLOUD PATROL 2.0, DESCENT INTERCEPT 3.0, WEDGE FORMATION 3.5, STORM RAIDERS 4.0, FINAL SCREEN 4.5. Those 3–4.5 s rests are the first cut (drop each to ≤ 2). Most other groups are already 0.8–1.6 s.
- `EarthFlightEncounters` advances a group only when authored threats are clear, then waits `restBefore`. That is the empty-sky gap to measure (`bot-round6` samples with `drones === 0`, plus `grp`).
- Fog Belt being 18% slower in round 6 was mostly over-cap filler, not long `restBefore`. CHANGE 1 should do most of that work; re-measure after 1b.
- `missionBannerClock = 2.8` must not pause spawning.

**Acceptance.**

- No flight-act `restBefore` > 2 s.
- Campaign cruise: empty-sky streaks in flight acts (not guardian intros) longer than 2 s are rare. `cloud_descent` no longer opens with 3–4.5 s of setup.
- Fog Belt group times within ±10% of the pre-director baseline after CHANGE 1.
- Guardian entrance validators still pass (`creepSeconds >= 2.5`).

---

## How to prove a round

1. `npx tsc --noEmit`, `npm test`, `npm run build` — all exit 0. Loop `scripts/validate-rck-wingman-director.mjs` as well as the unit suite; extend it with proofs for whatever you actually ship (quiet window, taunt expiry, payoff clock, save combo, `restBefore` cap). Do not weaken an existing proof.
2. Full playtest suite on the new tip, same tools as round 6: `grok/playtest-tools/browser/bot-round6.mjs` (desktop cruise, hurt-at-1/3, camp lane, mobile 390×844), campaign cruise through the first guardian, `force-chain-round6.mjs` at ×3 / ×5 / ×8 / ×10, director sim / harness if you touch `RckDirector.ts`.
3. Log strategy mix, filler share, `load` vs `cap`, empty-sky, evade share, ejections, boss-line timing, and chain milestones the way `analyze-round6.mjs` already does.
4. File the re-play on `grok/playtest-findings-2026-11-28`. I will run it when you push.

Arcade stays in the suite. Constraints unchanged: do not touch `main`, `astra/*`, or Vercel.
