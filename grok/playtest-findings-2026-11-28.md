# Grok playtest findings — CODED: XRP, RCK wingman + director build

Branch under test: `muse/rck-wingman-boss` @ `c5b7264` (the packet says 431f101 / 4d8223d; the branch has since gained c5b7264).
Findings branch: `grok/playtest-findings-2026-11-28` (local only until pushed).
Date: 2026-11-28 (America/Chicago). Author: Grok.

Severity: **S1** = breaks an explicit promise of the design / player-visible bug on the common path.
**S2** = works but feels wrong. **S3** = polish / dead code.

> **Version note (2:10 PM CT).** Everything below, the static audit and all live runs, was measured on `c5b7264`. While this pass ran, Remy pushed `96bed71` "RCK wingman/director: Grok playtest round 1 fixes" (2:02 PM CT) and `3147db7`. That commit message says these are addressed:
> - mercy on the starter hull, and no heavies under mercy (fix-list #1, #9);
> - press keeps the heavy opener (#6, in part);
> - wingman repair in evade and stepping toward his target (#3, #11);
> - dialogue box moved below the HUD at y = 60, plus a 2.2-s minimum beat (#2, #7);
> - hunt taunts restored, swarm count, boss voice at flagship entrances and halfway (#4 voice half, #7);
> - the validator in the referee picks the level-up card (#8).
>
> **Not mentioned there, still open until re-played:**
> - #4: boss-fight reinforcements are still random;
> - #5: wave skip after the boss;
> - #6: heavy frequency in camping play;
> - the wave-1 "heavy thing" lie;
> - #10 campaign;
> - #12 keyboard/seam items.
>
> Next step: re-play on `3147db7` with the same bot.

## Prioritized fix list for Remy (read this first)

"LIVE" means seen in real-time headless Chromium against `npm run dev` (Playwright, bot pilot, see Live playtest). "STATIC" means code/harness only.

1. **Mercy never fires on the default 3-hp ship.** `RckDirector.ts:155` `playerHull <= 0.3`, but the lowest live hull is 1/3 = 0.33. LIVE: 196 s at hp 1/3, zero seconds of mercy. → A2 / L3
2. **The dialogue box covers the HUD on phones and the boss HP bar everywhere.** `Game2A.ts:3600-3657`, drawn after `hud()` at `:3421/:3425`. LIVE 390×844: covers score, hull/XP bars, wave label, stage label and the boss name/bar, and runs under the pause / STAR MAP / fullscreen DOM buttons, which hide words ("Sending so… light", "K · BOSS"). LIVE 1280×800: score is clear, but the boss name and HP bar sit under the box. → A9 / L1
3. **The wingman dies in the first boss fight every run and is crippled within seconds.** He is at 1/6 hull by 9–44 s and ejected by 36–72 s in all 5 runs; 4 of 5 ejections came 5–12 s into the first boss. He never heals (`Game2A.ts` has no `wingman.body.hp +=`), so he spends up to 62 s at 1 hp in `evade`. `Game2A.ts:1709, 2887-2917`, `WingmanPilot.ts:168-174`. → A5/A6 / L4
4. **Every boss fight is undirected.** Reinforcements come from `bossPressure` → `selectEnemyKey(... Math.random())` (`Game2A.ts:2412-2419`), not the director, and the boss voice is silent (`sayBoss` has one caller, `:1691`). LIVE: in the 216 s desktop cruise run there were zero boss-voice lines after 9 s; 124 s of boss fight never had an RCK boss line. → A14 / L5
5. **The waves skip after the first boss.** The score keeps counting during the fight and `wave = 1 + floor(score/500)` (`Game2A.ts:1854`), so the wave jumps from 5 to 10/11 at boss end. LIVE: twice (5→10, 5→11). Waves 6–9/10 are never played, and boss 2 starts 1.5 s later. → L6 (new)
6. **The heavy is unreliable from the director.**
   - Camping run: 0 whales in 170 s (waves 1–4).
   - Desktop cruise: 0 whales in waves 3–4. The first whale came at 39 s, inside the boss fight (random boss pressure, not RCK).
   - Hurt run and mobile run: the first whale came at wave 3 (19.6 s and 12.1 s).
   - STATIC 120-s holds: wave 3 got 2 whales, the first at 97.7 s.
   `RckDirector.ts:201-204, 221-228, 238` + `press` lockout (`:156`). → A3/A4 / L2
7. **The director says things that aren't true or can't be read.**
   - LIVE in all 5 runs: "One heavy thing, coming down the middle" at wave 1–2, when no heavy is unlocked (feint at `decisions % 7 == 6`, `:159`, with no heavy in `available`).
   - LIVE: "A swarm for a steady hand." is on screen 0.5–0.86 s before the next boss line replaces it (`Game2A.ts:1661-1664`).
   - STATIC: the hunt taunts are never shown (`:207`).
   → A10/A11 / L5
8. **The test referee is missing the new validator.** Add `node scripts/validate-rck-wingman-director.mjs` to `npm test`. It also needs to answer the level-up card; see B1. → A1/B1
9. **Mercy can still send the heavy** (`RckDirector.ts:238`, due bonus not gated on mercy). → A12 (STATIC)
10. **The director is not active in the campaign** (`Game2A.ts:1045-1062`). Michael needs to decide whether that is intended. → A13 (STATIC)
11. **Wingman targeting** (no move-to-target, 30 px column gate, `playerTarget: null`) → A7. **Cover lane-hopping and overlapping the player** → A8 (LIVE: within 30 px of the player in 5–13 of the alive half-second samples per run).
12. **Pre-existing, small:**
    - The wave counts backwards on an escape penalty (`Game2A.ts:1924` + `:1854`). LIVE: WAVE 2→1→2→1… four times in the camp run. Each flip re-arms the heavy opener (`RckDirector.ts:202`).
    - Keys stay stuck on window blur (`Input.ts:65-66`, no blur handler).
    - `D` (move right) also toggles the asset panel when `?log`/`?debug` is on (`Input.ts:152`, `Game2A.ts:974`). LIVE-confirmed.
    - WASD uses `event.key`, so AZERTY layouts break (`Input.ts:140-149`).
    - Visible horizontal seam in the tiled flight background (`playtest-shots/desktop-camp-01-…jpg`, y≈95).

## Baseline

| Check | Result |
|---|---|
| `npm install` | OK (rewrites package-lock.json: +751/-5 lines, reverted — not committed) |
| `npm test` | **exit 0** |
| `node scripts/validate-rck-wingman-director.mjs` | OK, 26 decisions, heavy flew — **but it is NOT in `npm test`** (see A1) |
| `npx tsc --noEmit` | exit 0 |
| `npm run dev` | http://localhost:5173/ → 200 |

Entry points: `/?flight` drops straight into the arcade/solo Game2A loop (RCK ON by default, no title). Plain `/` goes through the campaign shell. No wave-skip / god-mode / seed flags exist; `?log` opens the in-game debug log view.

---

## Static audit

Numbers below come from `grok/playtest-tools/director-sim.mjs` (pure `directorDecide` against the real ENEMIES table) and `grok/playtest-tools/harness-play.mjs` (real Game2A loop, i-frames on, auto-picks the level-up card, score pinned to hold the wave, 90-120 s per run). The harness player hunts the lowest drone. Run from the repo root: `node grok/playtest-tools/harness-play.mjs <cruise|camp> <score> <seconds> <full|hurt1>`.

### A1 — S1 — The new validator is not in the referee
`package.json` `scripts.test` has 69 validators and none is `validate-rck-wingman-director.mjs`. The packet calls `npm test` the referee for this mode. Fix: append `&& node scripts/validate-rck-wingman-director.mjs`.

### A2 — S1 — "Mercy when hurt" never fires for the default ship (and most ships)
`src/game/core/RckDirector.ts:155` `if (world.playerHull <= 0.3) return 'mercy'`. `Game2A.ts:1684` feeds `hp / ship.hp`. Default CLARITY INTERCEPTOR has hp 3 (`registry.ts` SHIPS.player), so the hull fractions the director can ever see while alive are 1.00, 0.67, 0.33. 0.33 > 0.30 → mercy is unreachable until the player is dead. hp 2 ships (xrpl_striker): 1.0, 0.5 → never. Only hp ≥ 4 ships reach it, and only at their last hit point.
Evidence: harness run with `player.hp` pinned to 1 (of 3), wave 3, 90 s: strategy seconds `{feint 89.3}` — no mercy at all. Same at wave 6 (hunt/press/feint/swarm only).
Repro idea: take one hit on the default ship; the director taunt "You're flying hurt…" never appears; spawn cadence stays 1.0 (mercy would be 1.35).
Likely fix: threshold on "one hit from death" (e.g. `hp <= 1`, or `hull < 0.5` for 3-hp hulls), not a fraction that 1/3 misses.
Related: `hunt` (`:157`) needs `playerHull >= 0.75` → full health only on a 3-hp ship.

### A3 — S1 — Wingman death turns the director to permanent `press`, which also switches the heavy off
`RckDirector.ts:156` `!wingmanAlive && decisions > 0 → 'press'` is permanent (the wingman never comes back: `Game2A.ts:2916 wingmanDown = true`). `:201` heavy opener/due logic is skipped for `press`.
Harness: wingman ejects at 9–36 s (see A5). `press` then holds the director for 54–108 s of each 90–120 s run (e.g. wave 4: press 101.8 s of 120 s; wave 10: 104.1 s of 120 s). "Pressure when you cruise / press when his wingman falls" collapses into "press from the first minute on": the strategy list `probe/hunt/swarm/feint/mercy` is mostly dead in real play. Cadence under press is 0.8 (`:245`).
Fix direction: make `press` a time-boxed beat after the eject (e.g. 20–30 s, announced once), then return to the normal rotation.

### A4 — S1 — The heavy (whale_scout) is NOT early and often once the wingman is gone
Whale minWave 3 = score 1000 (`wave = 1 + floor(score/500)`, `Game2A.ts:1854`) so waves 1–2 have no heavy by design. Formation cost = 4 + 2×1 = 6 slots (`Game2A.ts:218-222,2033-2040`); arena cap = 5 + floor(wave/2) + floor(pressureScale/2) → 6 at wave 3 (measured), i.e. the heavy needs a completely empty sky at wave 3.
Harness, wave pinned, 120 s, hunting player:
- wave 3 (score 1000): **2 whales, first at t = 97.7 s**; 71 regulators, 70 fog raiders.
- wave 4 (1500): 2 whales (t = 0.7 s opener, then t = 106 s).
- wave 6 (2500): 13 whales (cap 8 gives room; this is the "cast member" case).
- wave 10 (4500): 2 whales (0.7 s, 93.1 s).
With the wingman alive (first ~20 s) the opener does fire (t = 0.7 s, then roughly every 8–12 s at wave 6). After that, `press` (A3) removes the opener and "due" (`:203`) and only the +4 "due" score bonus at `:238` can pull it in, which needs `fits` (cost ≤ room) — rare at caps 6–7. Net: the heavy is a rumor again at waves 3–4 and 10, which is exactly the thing the packet asked us to judge.
Also the `screenAndClear` path (`:221-228`, cadence 2.2 at `:245`) throttles the whole sky to cheapest hulls at 2.2× interval while the heavy waits for room; at fast score growth every wave bump re-arms the opener (`:202`) so the director spent 10–22 s of each 120 s in feint doing exactly this.

### A5 — S1 — Wingman survivability: ejects in 9–36 s even under an i-framed (undamaged) player
`Game2A.ts:1709` wingman hull = max(6, round(hp×0.7)) = **6** for the default ship; he takes 1 per shot/ram with a 0.5 s grace (`:2887-2917`). He leaves formation to soak shots (cover, `WingmanPilot.ts:177-186`), so he absorbs about one hit per 3–5 s.
Harness ejection times (player at full hull): 22.0 s, 16.9 s, 25.9 s, 14.9 s, 36.1 s, 9.6 s (camping player). Packet question 3 answer: **yes, he dies in the first minute — usually in under 30 s.** That is a balance fix (hull, a grace/regen, or cover that does not trade hull for the player's).

### A6 — S2 — Wingman never heals, so "Back on the wing" is unreachable and evade is a one-way trip
`WingmanPilot.ts:171` returns to formation at hull ≥ 0.55, `:100` has a `recovered` line, but nothing in `Game2A.ts` ever adds to `wingman.body.hp` (only decrements at `:2894,2904`). Evade triggers at hull < 0.3 → with hp 6 that is exactly 1 hp left (`:168`). In one run he sat at 1 hp in `evade` for 4167 frames (≈ 69 s) without dying. Dead code: `recovered` line. Suggest a slow regen out of combat or a pickup that heals him.

### A7 — S1 — The wingman mostly does not shoot what he targets (no positioning, no leading)
`WingmanPilot.ts:216-239`: the target is the nearest foe by Manhattan distance, but the pilot only ever moves to its formation anchor (`:190-204`), never toward the target. He fires only if `|target.x - b.x| < 30 && target.y < b.y + 6` (`:230`). If the nearest foe is off-column and another foe is exactly in his column, he fires at neither (the `fireClock` is parked at 0.05 and re-tested every frame). There are no leading shots; bolts go straight up (`Game2A.ts:1733-1734`).
Measured fire rate while alive: 1.09–2.84 shots/s vs the 4.17/s cap (`WINGMAN_FIRE_RATE 0.24`). In cover mode he is chasing the midpoint of a threat and the player, which pulls him off any target column.
Also: `Game2A.ts:1716` passes `playerTarget: null`, so the "leave the player's target alone unless it's the only one" rule (`WingmanPilot.ts:35-38, 222, 226`) is dead; he is as likely to double up on the player's target as not.
Boss: `:217` boss focus has the same alignment gate; he only fires when the boss's centre is within 30 px of his column.

### A8 — S2 — Cover mode makes him a lane-hopper and a damage sponge for the wrong things
`WingmanPilot.ts:148-158,177-187`: any hostile shot whose closest approach to the player is within 46 px in the next 1.1 s moves him to the midpoint of shot and player (`pull = dt×14`). With a busy sky he lives in `cover` (harness: 318–711 of ~1100 frames; with the player pinned at 1 hp, 4288 of 5400 frames ≈ 80% of the time). He flies into the player's lane (midpoint x), then visually parks over the player. His hit-box can overlap the player's (`ANCHOR_DX -58` only in formation). No friendly fire is implemented (player bolts do not hit him; wingman bolts do not hit the player): fine, but his body does block hostile shots he steps into, costing hull (A5).
The `evade` anchor (`:195-199`) is `player.y + 74 ± 18`, clamped to `laneBottom - 10`; if the player is at the bottom of the lane the wingman sits on top of the player ship.

### A9 — S2 — The dialogue box sits on top of the HUD (and the boss HP bar and the pause button)
`Game2A.ts:3600-3657` draws a box at y = 8, up to 2 entries × 2 lines → height 26 to ~88 px, width `min(w-16, 540)` (≈ 377 px on a 393-wide phone), at 66% opacity. It is drawn after `hud()` (`:3421` then `:3425`). `hud()` puts the score at y 15, the hull/shield/XP bars at y 21–31, the wave/gun label at y ~39, the stage label at y 15 (center), the boss name at y 29 and the boss bar at y 33–38 (`:4478-4545`), and the pause button in the top-right. All of those sit under the box. The box also covers the top ~90 px where new ships enter (spawn y = -35, `:1820`). The boss line and the boss HP bar are in the same place at the same time. Needs eyes on the live game for severity; strongly suspect this is S1 on a phone.

### A10 — S2 — Lines that can be truncated and lines that replace each other
- Wrap: 2 lines max at `maxW = boxW - 24 - 86` = 267 px (`:3614`), 12.5 px font. Longest lines are 80 characters ("On your wing. I fly cover — and I command what comes at us. Both posts are mine." and "You've reached my flagship…") — right at the limit; they will get an ellipsis on narrower screens (360 px → maxW 234 px).
- One slot per speaker (`:1661-1664`): a new boss line deletes the previous boss line immediately. The director's `swarm` (decisions % 7 == 5) and `feint` (== 6) are consecutive, so "A swarm for a steady hand." is on screen for a single spawn interval (≈ 0.4–0.8 s) before "One heavy thing…" replaces it (observed 0.4 s and 0.8 s gaps in the harness log). 
- Fixed 4.5 s lifetime (`:1663`), clock frozen while paused or on a level-up card (`:1024-1027` returns before `updateWingman`), which is correct, but means the box also stays drawn at its last alpha under the level-up overlay.
- Boss line starvation: `WingmanPilot.ts:207-210` sets `bossSeen = true` and only speaks if `sayClock >= SAY_GAP (6 s)`. If a cover/low-hull line was spoken < 6 s before the boss appears, the boss line is lost for the whole run.
- The wingman's 6 s quiet rule is reset on every line (`:116`), including the launch line, so no cover callouts for the first 6 s of the run.

### A11 — S2 — Director lines that can never appear / variety is mostly absent for a cruising player
- `RckDirector.ts:207` excludes `hunt` from announcements, so the `hunt` taunts ("You're cruising. That ends…") are dead text — and `hunt` is the "pressure when you cruise" voice.
- For a cruising player (hull 1.0, kills ≥ 6) `:157` returns `hunt` before the swarm/feint cycle (`:158-159`), so a cruising player never sees `swarm`. Sim at waves 2–4 shows the hunt pick pattern `rug rug rug fog / rug rug rug fog …` (3-in-a-row forced by `sameKeyStreak >= 3`, `:229`). That is mechanical rather than intentional; hunt cadence is 1.0 (`:245`), i.e. "press when cruising" is only the choice of hull (dive-weighted), never faster spawning.
- With the heavy pending (opener at `:202`), a cruising player is put on `feint`/screenAndClear: cheapest hulls only at 2.2× cadence (`:221-228,245`). That is the **opposite** of pressure: a player at full health gets the easiest stretch of the run until the sky clears.
- `swarm` sends one ship: `scoreFor swarm = 10 - cost*3` → a single regulator drone at cadence 0.7, then `feint` on the next decision. "Numbers, then. Hold the sky if you can." is said before one drone.
- `feint` taunt only repeats if another announced strategy intervenes (`:207`: `announced` is not changed by unannounced `hunt`), so the per-wave heavy opener is silent after the first.

### A12 — S1 — Mercy still sends the heavy
When mercy does fire (hp ≥ 4 hulls), `:238` adds +4 "due" to any heavy that has been absent ≥ 6 decisions and `:229-231` forces rotation off the same hull after three picks. Sim (wave 3, hull 0.2, wingman alive): the pattern is `reg reg reg fog reg reg reg whale` — a whale (+ two wingmen, 6 slots) every 8 decisions into a player at 20% hull (counts 30 regulator / 5 fog / 5 whale in 40 decisions). The comment at `:195-200` says mercy outranks theater; the due bonus and the streak rule are applied after that gate. Fix: skip the `due` bonus when `strategy === 'mercy'`.

### A13 — S1 — The director only runs in solo/arcade (`?flight`), not in the campaign
`Game2A.ts:1045-1062`: `if (missionDirector.activeMission) updateMission(dt) else … updateDrones(dt)`. `directorPick` is only called from `updateDrones` (`:1813`). In campaign acts, enemies come from authored spawns (`:1287`, `:1376`, `EarthFlightEncounters.ts`), so RCK commands nothing there, while the wingman does fly. The packet says he commands "the entire enemy fleet". In campaign mode the only boss-voice lines are from the one-off `directorPick` call, i.e. none. Needs a decision: is campaign meant to be directed, or should the packet/title text say "solo mode"?

### A14 — S3 — The boss voice is silent in boss fights
`sayBoss` is called from exactly one place (`Game2A.ts:1691`, inside `directorPick`). During a boss fight `updateDrones` is skipped (`:1049-1057`), so the director makes no decisions and the "boss" speaker in the dialogue box never talks during the fight itself, while the wingman talks about "my other body" (`WingmanPilot.ts:105-108`).

### A15 — S3 — Determinism doctrine and tests
`WingmanPilot.ts:114` uses `Math.random()` to pick a line and `:198` uses `performance.now()` for the evade weave; the pure-logic modules are therefore not replayable. Nothing in the director is random (good — verified, same inputs → same pick).
`scripts/validate-rck-wingman-director.mjs:87` sets `playerHitClock = 1` every frame and never changes player hull, so mercy (A2), press-after-eject (A3) and the heavy opener under press (A4) cannot be covered by it; it also never answers the level-up card (see B1).

## Answers to the packet's open items

**B1 — "Harness edge: stubbed-clock world freezes (master clock 0.0)".** Not a clock bug and not RCK. The freeze is the **level-up card**: `Game2A.ts:1027` `if (this.upgradeOffer.length > 0) return;` — the fight stops until a card is picked (by design, `:1025-1026`). The harness never picks. Evidence: at t = 30 s `xpLevel` goes 1→2, `upgradeOffer.length` is 3, and the world is bit-for-bit identical for the rest of the run. With `if (g.upgradeOffer.length) g.applyUpgrade(g.upgradeOffer[0])` in the frame loop, the same run plays on for 120 s. Tell Remy: pick the upgrade in the harness; the real-browser question stays "does a level-up card ever fail to appear/accept a tap" (`:1009-1013`, arm clock `:1011`) — to be checked live.

**Other things checked and found OK**
- No runtime errors in any harness run (about 15 runs of 20–120 s, waves 3–10, 9 hurt/camp variants).
- `directorDecide` cannot produce an empty `pool` (guarded at `RckDirector.ts:212`).
- Wingman bolts without `weapon`/`hitTargets` are safe in `Game2A.ts:2726-2776` (optional chaining).
- `reset()` clears wingman, dialogue and director (`:5400-5405`) so restart/retry starts clean.
- W toggle is drained every frame (`Game2A.ts:975`), no stale toggle.

## Live playtest

### Setup (what was actually run)
- **Browser:** headless Google Chrome 156 via `playwright-core` (installed in `/workspace/pw`, not in the repo), against `npm run dev` at `http://localhost:5173/?flight` (solo/arcade, RCK ON). Real time at 60 fps. Desktop 1280×800, mobile 390×844 (touch, isMobile).
- **State access:** test-only, page-side. A Playwright `page.route` on `/src/main.ts` appends `window.__game = game` to the module as served. **No change to the branch.**
- **Test-only invulnerability, page-side, NOT a code change:** every frame the bot keeps `playerHitClock >= 0.05`. Hurt run: it also pins `player.hp = 1`. Camp run: invulnerability is removed at 171 s to test death → results → restart.
- **Pilot:** `grok/playtest-tools/browser/bot.mjs` steers with real `keydown`/`keyup` on `window` (Arrow keys). It aligns under the lowest drone (or the boss), scores candidate lanes for bullet/drone danger 0–0.72 s ahead, and drops a bomb (B) when ≥ 3 shots are within 90 px. It fires the special (Space) at full meter, clicks level-up cards with real mouse clicks after the arm clock, and presses Enter on results.
- **Earlier desktop-automation pass:** the screenshots supplied are `playtest-shots/desktop-live-0{1,2,3}-*.jpg`.
- **Logs:** `grok/playtest-logs/*.json` (events, 0.5-s samples, dialogue spans, console) and `summary-*.txt`. The first desktop cruise run's raw log was overwritten by a re-run; its summary survives in `summary-parallel-runs.txt`. The table uses the re-run.
- **Timing caveat:** page time is shown; wall time was 270 s per run (the page clock ran 196–216 s, because headless rAF throttles while screenshots are taken).

### Keyboard verdict — NOT a game bug (the earlier ax:0 ay:0 was the automation, not the game)
`Input.ts:65-66` listens on `window` (not the canvas), so no canvas focus is needed. It keys off `event.key.toLowerCase()` (`:149`, axis at `:139-145`) and nothing calls `preventDefault`. Pointer steering only overrides keys while a pointer gesture is live (`Game2A.ts:1513-1523`; `pointer` is nulled on pointerup).
Playwright `keyboard.down` results:

| Key | Ship moved |
|---|---|
| `KeyA` | x 640→464 |
| `ArrowLeft` | x 464→289 |
| `KeyD` | x 289→459 |
| `ArrowRight` | x 459→629 |
| `ArrowUp` | y 688→518 |

The keys work after a canvas click as well. `document.activeElement` was `BODY` throughout. The desktop pass's events most likely never reached the page as trusted key events (focus was on another window, or xdotool targeted the wrong one).
Real keyboard bugs found while checking (all small): `D` doubles as the diagnostics toggle (LIVE-confirmed with `?flight&log`: one D press moved right and flipped `showAssets` false→true), no blur reset (stuck keys), and `event.key` instead of `event.code` (AZERTY).

### Per-run results

| Run | Viewport | Reached | Whale Scout: first / count | Director time (s) | Wingman | Boss | Errors / freeze |
|---|---|---|---|---|---|---|---|
| Cruise, full hull | 1280×800 | wave 10, score 4705 at 216 s | first **39.3 s (wave 5, inside the boss fight — random boss pressure)**; 10 total, **0 in waves 3–4** | feint 199, hunt 13.5, probe 3.2, swarm 0.9 | evade (1/6) 26.7 s, **ejected 38.8 s (6.6 s into boss 1)** | gary_fog 32.2→156.2 s (124 s), then wave **5→10** and regulatory_behemoth at 157.8 s | 0 / none |
| Cruise (first, parallel) | 1280×800 | wave 5 at 196 s | first 20.9 s (wave 4); 7 | hunt 187, feint 4.6 | evade 37.8 s, ejected 43.3 s (18 s into boss) | gary_fog from 24.8 s, still up at end | 0 / none |
| Hurt (hp pinned 1/3) | 1280×800 | wave 5, score 3440 at 196 s | first 19.6 s (wave 3); 6 (5 inside the boss fight) | **mercy 0**, feint 163.7, hunt 27.4, swarm 1.0, probe 3.4 | evade 44.3 s, ejected 45.8 s (6 s into boss) | gary_fog from 39.5 s, still up at end | 0 / none |
| Camp x = 30%, ignore wingman | 1280×800 | wave 4, score 1715; died 4.6 s after invuln off | **0 in 170 s** | press 101.2, hunt 74.2, swarm 12.1, feint 4.7, probe 3.4 | **evade at 9.3 s**, then 62 s at 1 hp, ejected 71.8 s | none reached | 0 / none; results → Enter → wave 1 restart OK twice |
| Cruise | 390×844 | wave 11, score 5695 at 171 s | first 12.1 s (wave 3); 6 | feint 155.9, hunt 11.4, probe 3.2, swarm 0.5 | evade 29.0 s, ejected 35.8 s (9.7 s into boss) | gary_fog 26.1→119.9 s, then wave **5→11**, behemoth at 121.4 s | 0 / none |

Console in every run: 0 errors, 0 warnings. The only output was `[vite] connecting/connected` (debug) and `[CODED assets] {total: 107, loaded: 107, missing: 0, error: 0}` (info). **I could not reproduce the 4 warnings from the desktop pass.** I ran once with and once without `--autoplay-policy=no-user-gesture-required` and got none either way; they are probably specific to that desktop browser (likely AudioContext/autoplay). Their text is still needed.
Freeze detector (world state unchanged for > 2 s while playing, unpaused, no card): never fired. That covered 11 wave transitions, 2 boss starts, 1 boss end, 2 level-ups, 2 game-overs and 2 restarts. Level-up cards accepted a real click every time (6/6).

### Live findings

| # | Wave | Mode | Severity | Seen on screen | Repro | Static ref |
|---|---|---|---|---|---|---|
| L1 | 1 and 5 | solo, 390×844 | **S1** | The dialogue box covers SCORE, the hull/XP bars, the WAVE/gun line and the stage label. The STAR MAP / pause / fullscreen DOM buttons sit on top of it and hide words ("Sending so… light.", "K · BOSS"). At boss start the box covers the boss name and HP bar. Shots: `mobile390-01…`, `mobile390-02…` | 390×844, `/?flight`, first 5 s; or reach wave 5 | A9 — **confirmed live** |
| L1b | 5 | solo, 1280×800 | S2 | Desktop: score/HP/wave/pause are clear (matches the desktop pass, box x≈300–730 of 1024 in the screenshot), but the boss name and boss HP bar are under the box for its 4.5 s. Shot: `desktop-hurt-01…` | reach wave 5 | A9 — confirmed live |
| L2 | 3–4 | solo | **S1** | The heavy's appearances are thin and erratic: 0 whales in 170 s of camping (waves 1–4); 0 at waves 3–4 in desktop cruise; most whales in every run came during the boss fight, from random boss pressure, not RCK | `/?flight`, camp or cruise to wave 5 | A3/A4 — confirmed live |
| L3 | all | solo, hp 1/3 | **S1** | The director never chose mercy in 196 s with the player on 1 hp; the cadence stayed 1.0–2.2 | pin hp 1 (or take two hits) and watch: no "You're flying hurt…" line | A2 — **confirmed live** |
| L4 | 1–5 | solo | **S1** | Wingman: 1/6 hull at 9.3 s when camping (matches the desktop pass: "Hull is thin…" at ~7 s); every cruising run ejected 6–18 s into the first boss (35.8–45.8 s). He never recovers (sat at 1 hp for 62 s) | play to wave 5, watch the RCK hull bar | A5/A6 — confirmed live |
| L5 | 1–2, boss | solo | S2 | "One heavy thing, coming down the middle. Deal with it." at 4.4–14.6 s, wave 1–2, with no heavy unlocked — in all 5 runs. "A swarm for a steady hand." visible 0.5–0.86 s. After ~9 s the boss voice goes silent for the rest of a run that is mostly boss fight (and for a cruising player outside bosses, since hunt is unannounced) | first 10 s of any run | A10/A11/A14 — confirmed live; **wave-1 feint lie is new** (`RckDirector.ts:159` + `:207-211`) |
| L6 | 5→10/11 | solo | **S1** | After gary_fog falls, the HUD jumps straight to WAVE 10/11 and the second boss (regulatory_behemoth) arrives 1.5 s later; waves 6–9/10 are never played. Score kept accruing during the 95–124 s boss fight (2025→5170) | play through boss 1 | **new**: `Game2A.ts:1854` (wave from score) + score from boss-fight kills; pre-existing mechanics but it guts the director's wave rails |
| L7 | 1–2 | solo, camp | S3 | HUD WAVE flips 2→1→2→1→2 four times (escape penalty -40 crosses the 500 line) | camp one lane at score ≈ 500 | **new, pre-existing**: `Game2A.ts:1924` + `:1854`; re-arms the heavy opener at `RckDirector.ts:202` |
| L8 | 5 | solo | S2 | Boss 1 (gary_fog) took 95–124 s with an i-framed bot under it; boss 2 had not fallen 45–60 s in. A real player has to survive that with a dead wingman (L4) | play to wave 5 | needs Michael/Remy's tempo call; `validate-boss-tempo.mjs` passes, so the harness and live play disagree |
| L9 | all | solo | S3 | Wingman within 30 px of the player in 5–13 of the ~70–170 alive half-second samples per run (cover/evade lane-hopping onto the player) | watch the "RCK" tag | A8 — confirmed live |
| L10 | 1 | solo | S3 | Visible horizontal seam in the flight background (y≈95 in the 1024-px shot) | first seconds of `/?flight` | new, visual; `desktop-camp-01…`, also in the desktop pass's shots |
| L11 | — | solo, `?log` | S3 | Pressing D to steer right also opens/closes the asset panel | `/?flight&log`, press D | new: `Input.ts:152`, `Game2A.ts:974` |
| L12 | — | all | S3 | Holding a key while the window loses focus leaves it held (ship drifts) | hold ←, alt-tab, come back | new, static: no `blur` handler in `Input.ts` |

Confirmed OK live: game over → results → Enter restarts clean at wave 1 (wingman respawns with the launch line; the box and director reset); level-up click; no console errors; no freeze across the transitions above; the dialogue lifetime is 4.5 s and lines wrap to 2 lines without an ellipsis at 1280 and 390 wide.

Not covered live yet: campaign mode (the director is inactive there, A13); boss 2 to the end; a human-speed run. The bot is i-framed, so survivability numbers are for the wingman, not the player.
