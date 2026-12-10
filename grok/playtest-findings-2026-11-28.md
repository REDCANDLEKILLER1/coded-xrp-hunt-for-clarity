# Grok playtest findings — CODED: XRP, RCK wingman + director build

> **On-foot RPG battle spec (783608c, 2026-12-09):** [grok/rpg-battle-spec-2026-12-09.md](rpg-battle-spec-2026-12-09.md) — FF7-style random encounters + ATB menu battles for the warship decks; pilot + RCK; separate on-foot save; narrow-victory tuning.
> **RPG spec update, Michael's Level 1 roster (2026-12-09 evening):** the ship is **Level 1**, party L1 → soft cap ~L5; boss checks **Warden ~2–3, Chief Jailer ~4, Captain ~5**, superseding the Captain L16/L15 proposal. Rescaled stats, XP curve and three-boss sim: RPG spec §6, §7.1, §9.5. Enemy roster with separate weapon props, animation sets, Jailer-weapon question, sampled enemy red (#A41615 / #F43429 / #7C0000): §18. Asset rule (weapons and shields are never baked into characters; separate GLBs on hand/forearm bones), clean shield-free Zamn, finished Blender shield prop: §19. Roster boards: `grok/playtest-shots/enemy-sheets/roster-board-{1,2,3}.png`. The 11 individual character sheets are still pending (not on the box yet).


> **Elevator animation spec (783608c, 2026-12-09):** [grok/elevator-animation-spec-2026-12-09.md](elevator-animation-spec-2026-12-09.md) — current ride is a cut + camera slide; spec for an animated ride with the swap hidden behind closed lobby doors.

> **Deck rooms plan (Silka, 783608c, 2026-12-09):** [grok/deck-rooms-plan-2026-12-09.md](deck-rooms-plan-2026-12-09.md) — Silka's room-by-room layout, SAFE / ENCOUNTER / BOSS tags with danger 1–5, 7 save points, 3 boss stages, chests; copied unchanged. The RPG spec section 16 aligns to it and maps her [TERM?] placeholders.
> **Deck rooms decisions + Meshy prop cost (2026-12-09):** [grok/deck-rooms-plan-decisions-2026-12-09.md](deck-rooms-plan-decisions-2026-12-09.md) — Michael's overrides to Silka's plan (Zamn is the D2 brig prisoner, bridge end = front, Captain lowered to L16, since superseded by Michael's Level 1 roster: Captain ~5); [grok/meshy-prop-cost-2026-12-09.md](meshy-prop-cost-2026-12-09.md) — 22 props × 15 credits = 330 vs 3320 balance; Zamn previews in `grok/playtest-shots/zamn-candidates/`.

Branch under test: `muse/rck-wingman-boss` @ `c5b7264` (the packet says 431f101 / 4d8223d; the branch has since gained c5b7264).
Findings branch: `grok/playtest-findings-2026-11-28` (local only until pushed).
Date: 2026-11-28 (America/Chicago). Author: Grok.

**Design spec for Remy (29 Nov 2026):** [grok/design-spec-2026-11-29.md](design-spec-2026-11-29.md) — changes, adds, and take-aways from the post-round-6 feel pass (Michael approved this direction in chat).

Severity: **S1** = breaks an explicit promise of the design / player-visible bug on the common path.
**S2** = works but feels wrong. **S3** = polish / dead code.

> **Michael's decision (Nov 28, 2026, 4:36 PM CT):** RCK's director should run the **campaign acts**, not just solo/arcade (currently skipped at `Game2A.ts:1045-1062`). **Corrected (round 6):** arcade is **not** being removed — Michael's call is **RCK in everything, arcade and campaign**. The director now runs the campaign flight acts too (`616b269`); see Re-play round 6.

## Part two deck level (783608c)

**Ask (Michael, 2026-12-09):** "Check out the second part where you board the deck we have set up an empty level".
**Build:** `origin/muse/rck-empty-mothership` @ **`783608c`** ("Round 32 fix 2: deck-scoped visibility — only your deck renders", 2026-12-06 11:15 CT). This branch holds rounds 28–32, branched from `muse/rck-wingman-boss` @ `b1cec86`; it is not merged (PR #165). No newer branch has deck work. `astra/*` and `main` were not touched.
**Played:** local Vite build. The Vercel preview is not needed, and I changed nothing on Vercel.
**Gates:** `npm test` ×4 exit 0 (the 4th run was after play), `tsc` 0, `npm run build` 0. No package-lock churn.

### Verdict: **NOT READY for the campaign. The empty deck itself is built and walkable, but only through the shortcut.**
- **Real path (boarding):** the boarding capture and the recovery-bay cinematic both work. Then the deck fails to load: **"Boarding could not load: Your checkpoint is retained. Try again."** with a **Retry boarding** button. Retry fails the same way, so this is a hard stop on the campaign route into part two (S1).
- **Shortcut `/?review=walkthrough`:** loads in about 2.6 s straight into "01 · CAPITAL HANGAR". From there the spine, the elevator and all three decks work.

### How to reach it
- **Real path:** title → BEGIN DEFENSE → boarding-lock checkpoint (`deployFromMap` with `resumeActKey: 'boarding'`, `checkpointKey: 'earth.boarding_lock'`). Fly the fighter into the portal on the disabled warship. The portal centre is at warship y + 28, and you must hold there 0.65 s. `DirectBoardingRuntime` then fires `coded:boarding-complete`. `main.ts` calls `enterWarship` → `showChapter('landing')` → the 3D recovery-bay cinematic (`LANDING_DURATION=18`). At the end, `dockFighter` → `onDock` → `MeshRuntime.showBoarding(save)`.
- **Shortcut:** `/?review=walkthrough`, the isolated review (no quest writes). **`/?review=boarding`** is the campaign-style boarding entry, and it hits the same load failure as the real path.

### Bugs, ranked
| # | Sev | Bug | Repro / evidence |
|---|-----|-----|------------------|
| 1 | **S1** | **Campaign boarding never reaches the deck: "Boarding could not load".** Captured error: `Error: The saved route changed while the bridge was loading`. Cause: the empty vessel makes every campaign boarding `peaceful` (`MeshRuntime.ts:253`, `peaceful = walkthrough \|\| VESSEL_EMPTY`). `BoardingScene`'s constructor then runs `enterPeacefulRoom(this.room)` (`BoardingScene.ts:218`), which writes the save (`quest.enter` / `clear`) and bumps `revision`. `showBoarding` compares revisions after construction and throws (`MeshRuntime.ts:264`). The walkthrough skips that write, so only the shortcut works. | Real path: boarding-lock → portal → recovery bay "Docking clamps secured. XRPMan is ready to disembark." → error panel + Retry boarding (2 runs). `/?review=boarding` alone reproduces it in about 5 s. `shot: deck-real-path-boarding-could-not-load-desktop.jpg`. Likely fix: take the `before.revision` snapshot after the constructor, or let the loader's own writes through. Not changed: findings only. |
| 2 | S2 | **Everything slows down below 20 fps.** `SceneController.frame` caps dt at 0.05 s (`SceneController.ts:58`). Walk speed is `dt*4.2` (`BoardingScene.ts:795`), and the landing cinematic advances by the same capped dt. On this box's software GL (about 0.5–1.8 fps) the Sentinel walks about 0.2 m/s and the 18 s cinematic takes about 100 s of wall time. A mid-range phone that drops to 10 fps would walk at half speed. | Measured fps: desktop 0.5–1.8, phone landscape CPU×4 0.3–1.8 (box-limited; not a device measurement). Fix direction: allow dt up to about 0.1 s, or sub-step movement. |
| 3 | S2 | **Foreground blast-door frames hide the hero on the upper decks and in the lobby.** The camera sits 8.3 m behind and 5.4 m up (`BoardingScene.ts:819-820`) and has no occlusion handling. On arrival on deck 2 or 3 the hero is seen only through the doorway gap. In phone landscape he is tiny. | Ride elevator to deck 2/3. `deck-deck2-elevator-lobby-desktop.jpg`, `deck-deck2-elevator-lobby-phone-landscape.jpg`. |
| 4 | S3 | **The deck-1 elevator lobby is still labelled "08 · WARSHIP BRIDGE"** in the HUD and the deck-map sector list. `DeckPlans.ts` renames it "08 · ELEVATOR LOBBY", but the deck-0 HUD reads `reviewDeckRoom(this.room).title` (`BoardingScene.ts:849`) and the map page reads `boarding-deck.json:102`. | Walk to the lobby at (0,40). |
| 5 | S3 | **A leftover red slab sits on the foreground door in the deck-1 lobby.** This is the combat-era exit field (`BoardingScene.ts:138`, z=36). It is red because `warshipOwned` is false. It reads as a locked or hostile marker in an empty, peaceful ship. | `deck-elevator-lobby-deck1-desktop.jpg`. |
| 6 | S3 | **Story contradiction on entry.** The campaign threshold dialogue still says "STONE · COMMS: Exterior batteries are down. Internal security is still awake." (`Dialogue.ts:44`), while the deck HUD says "FREE ROAM / NO COMBAT" and the map says "an empty vessel". | Campaign entry only; it could not be seen live because of bug 1. |
| 7 | S3 | **Phone landscape deck map is cramped.** The fullscreen icon overlaps the DECK 1 tab, the LOG/menu button covers the "DRAG TO PAN…" hint, and the sector list shows three items. | `deck-map-deck3-phone-landscape.jpg`. |

Not bugs, checked: no page errors and no failed network requests in any deck run. The only console output was WebGL ReadPixels performance warnings and the deprecated PCFSoftShadowMap warning. The Playwright locator clicks on the elevator and STAR MAP buttons timed out on this box. DOM `.click()` on the same buttons worked, so that is a bot artifact.

### Transition from boarding into the deck (real path)
- Flight boarding act: the fighter and the RCK wingman (labelled "RCK", formation) fly toward the portal. Voice: one RCK line, "RCK on station. Your wing, your cover, and the bad news all come through me." It started at 10.2 s and ended at 15.8 s, full. Boarding-complete fired at 13.5 s.
- The recovery-bay cinematic plays automatically (PAUSE shown, not BEGIN APPROACH): approach → "Recovery lift engaged" → "Docking clamps secured. XRPMan is ready to disembark." Then "Entering the Warship…", and then the load fails (bug 1).
- **Carry-over:** cannot be judged on the campaign path because the deck never appears. In the shortcut, the hero is the Nov-08 Sentinel, the Striker is berthed in the hangar, there is no wingman or RCK on the deck, and no voice plays (the voice log stayed empty during the deck and elevator rides). The deck UI is DECK MAP, RESET VIEW, the elevator panel in lobbies, plus the global STAR MAP, LOG and ☰.

### What the level contains now
- **Scale:** three decks, 6 m apart, on one spine, with one elevator shaft at (0,40).
  - Deck 1 HANGAR DECK: the 74×92 m capital hangar plus the spine rooms security → atrium → command → core → elevator lobby.
  - Deck 2 CREW DECK: mess, brig, crew atrium, med bay, quarters, armory, RCK core, elevator lobby.
  - Deck 3 BRIDGE DECK: chart room, the bridge (24×24), captain's ready room, elevator lobby.
- **Art:** tiled ceramic floor and low walls everywhere. Deck 1 has red wall-art plates and the berthed Meshy Striker. Decks 2 and 3 are "clean empty shells… no art plates yet" (`BoardingScene.ts:398`), with the same Meshy blast-door frames. Only deck-scoped rooms render.
- **Movement:** hold-and-drag floor steering, WASD/arrows, 4.2 m/s, two-finger pinch zoom/orbit, RESET VIEW. Doors slide open when you approach (green indicator). Collision is room bounds plus door apertures. Upper-deck movement ignores obstacles (`BoardingScene.ts:796`), which is harmless while the decks are empty.
- **Bounds:** you cannot leave the deck footprint. No falling off, no out-of-bounds.
- **Elevator:** the ELEVATOR DECK 1/2/3 panel appears only inside a lobby. Rides 1→2 and 2→3 worked on desktop and on the phone. You arrive in the target lobby.
- **Deck map:** one page per deck, with DECK 1/2/3 tabs. Unvisited rooms show "?" / UNEXPLORED. Verified on desktop; on the phone the page renders but is cramped.
- **Exit / die / finish:**
  - Die: impossible. Peaceful mode has no enemies and no damage.
  - Exit: STAR MAP returns to the route select (verified).
  - Finish: there is no part-two goal. The DEPART / CIVIC panel only opens through bridge INTERACT in the campaign, and the walkthrough has no INTERACT.
  - Soft-lock: none inside the deck. The only hard stop is bug 1, before the deck loads.

### Design read: what the empty deck needs to become a fun part two
Grounded in what exists: the spine, three decks, the elevator, the deck map, the Sentinel, the Striker, and the staged-boss plan in design-doc entry 45 (Warden at the deck-1 core, Chief Jailer at the brig, Captain on the bridge).
1. **Fix the door first (bug 1).** Until the campaign can enter the deck, part two doesn't exist for players.
2. **Give the walk a spine goal.** Right now the only objective text is "Walk her decks." Make the elevator the first beat: the lobby at the end of deck 1 should be visibly powered down, and RCK (voice, since he isn't in the deck) tells you the lift needs the deck-1 core. That turns an empty hangar into a short route with a destination. Michael's acceptance walk (spine → lobby → deck 2 → deck 3 bridge) becomes the quest line.
3. **Narrow victories without combat yet: pressure through the environment.** Use timed or scarce resources on the way up, for example a life-support or power budget that drains as you explore side rooms. Each deck should end with you "just barely" getting the lift running, not cruising. Later, the turn-based RPG battles (design doc entry 40) take over that tension. Keep the empty shell, but put one cost on exploration.
4. **RCK in everything.** RCK is absent from the deck today. Add him as the deck's voice: a room-entry line per sector (hangar: the berthed Striker; deck 2: "RCK core"; deck 3: the Captain's bridge), plus banter at the elevator. Use the existing dialogue panel and voice events (`coded:voice-*`). Rewrite the threshold line (bug 6) to match the empty ship.
5. **Placeholders with purpose.** Decks 2 and 3 have no art plates. Before the RPG content lands, give each room one readable landmark: a brig cell block, med-bay pods, a bridge viewport. That fixes the "same grey tiles" problem seen in the screenshots. Also fade or lower the foreground door frames so the hero stays visible.
6. **An ending for part two.** Standing on the deck-3 bridge should trigger a payoff: RCK claims the ship, the STAR MAP unlocks the next leg, and the captured-ship 3D flight (kept per entry 40) becomes the exit. Today there is no finish state on the deck.

### Screenshots (`grok/playtest-shots/`)
- `deck-real-path-boarding-could-not-load-desktop.jpg`: real path, "Boarding could not load" over the recovery bay.
- `deck-shortcut-hangar-arrival-desktop.jpg`: shortcut arrival, capital hangar with the Sentinel and the Striker.
- `deck-deck2-elevator-lobby-desktop.jpg`, `deck-deck2-elevator-lobby-phone-landscape.jpg`: deck 2 lobby, hero behind the door frame.
- `deck-deck3-captains-ready-room-desktop.jpg`, `deck-deck2-rck-core-desktop.jpg`: empty upper-deck shells.
- `deck-map-deck2-page-desktop.jpg`, `deck-map-deck3-phone-landscape.jpg`: deck map pages.
- `deck-elevator-lobby-deck1-desktop.jpg`: deck-1 lobby, "08 · WARSHIP BRIDGE" label and red slab.
- `deck-shortcut-hangar-arrival-phone-landscape.jpg`, `deck-real-path-recovery-bay-cinematic-desktop.jpg`.

## Round 16-18 (a1d9245) — READ THIS FIRST

**Build:** `muse/rck-wingman-boss` @ `a1d9245`. Tip `fc5fef5` is the empty redeploy commit: `git diff a1d9245 fc5fef5` is empty, so the code is identical. The tip was still `fc5fef5` at 10:13 CT, Dec 1 2026.
**Build played:** the Vercel preview still answers 302 → `vercel.com/sso-api` (login wall), so I played local builds of `a1d9245`. The instrumented runs used the Vite dev server, which is needed for the `window.__game` hook. The phone runs used `vite build` + `vite preview` (production bundle).
**Gates:** `tsc` 0; `npm run build` 0; `npm test` ×3 exit 0 (40/39/38 s); `validate-rck-wingman-director.mjs` exit 0. **The director-check flake did not show** (0/4). No package-lock churn: `node_modules` is a symlink, the lock is untouched.
**Runs:**
- **A:** full Earth campaign, invulnerable cruise bot, launch to boarding.
- **N:** full campaign with natural damage, 2400 s cap.
- **G1/G2:** Gary from the `earth.defense_grid` checkpoint on the starter gun (LIQUIDITY BEAM I, xp 1): G1 invulnerable, G2 natural.
- **Stage:** Earth entry, cloud descent, a downed wingman, a strafe-kill blast.
- **Phone:** 844×390 landscape, CPU throttle ×4, production build, run with and without touch gestures.

The audio is instrumented at `HTMLMediaElement.play/pause`. Every talk-scene line is paired with its actual clip: start, end, and the reason it ended.
**Box caveat:** both browsers stalled at the same moments, for 54 s, 442 s and 200 s of wall time. The game clock froze during each stall (runClock +0.3 s), so this was the box, not the game. I subtracted the stalls where wall time matters.

### Verdict: **NOT READY.** One headline S1: the round-18 "no interruptions" fix still cuts the boss aside on retries and checkpoint resumes. The rest is close.

| # | Item | Result | Numbers |
|---|------|--------|---------|
| 1 | Presence: entry / descent / city | **FAIL (entry only)** | Cloud descent: drawn 2352/2352 frames. City and every act: drawn 100% of the frames he exists. **Earth entry: 0/411 frames drawn**, even though he is updated (`drawEarthEntryFlight` never calls `drawWingman`). Wingman deaths: **0 in A (43 min) and 0 in N (40 min)**; bailed 63× (A) / 38× (N). Downed at entry start → returned **25.0 s later, ~18 s into the descent**: PASS. |
| 2 | Mortality | **PASS** (doctrine) | Full = 3 hull + shield. N died **5×**: fog ×2, Behemoth, Ledger City, Defense Grid. Hits-to-die from full: **4** and **6** early (fog, 21–34 s); **10**, **10** and **23** later, with shield regen and repairs in between. A straight 4–6 hits kills you from full. Kill repair = a repair pickup at `kills % 25`, only when hurt (`REPAIR_EVERY_KILLS = 25`): 5 hull repairs in 1094 kills. Shield: `SHIELD_REGEN_DELAY = 10`, `STEP = 10`; first segment back ≈20 game-s after the last hit. G2 natural Gary: 2 hits taken, no death. |
| 3 | Breakaway vs 40 % bail | **PASS (cadence) / FAIL (return line)** | A: 65 breakaways. Median gap 25.2 s; 58/62 gaps were 24–45 s (24 s = cooldown floor). N: 60, median 24.6 s. The bail did not eat it. Breakaway lines: 15-line pool, each heard 1–6×, fine. **Strafe-return lines: 0 in 125 breakaways** (still dead, see S2-b). His blast uses the same green spark art as every kill, only doubled and longer. It reads as "bigger", not "his" (shot `r18-strafe-blast`). |
| 4 | **HEADLINE: talk-scene cuts** | **FAIL** | 54 scene lines played across runs (A, N, G1, G2, phone). 51 FULL, **3 CUT**, all on the boss aside: Behemoth aside `boss-36226644a6` heard 1.19/5.16 s (N, retry after death); Gary aside `boss-29e6c90353` heard 1.12/5.49 s (G1) and 1.09/5.49 s (G2), both checkpoint resumes. First-run scenes: 22/22 full in A, 6/6 opening lines full on the throttled phone. Every advance was `voice-ended` (none from the backstop). The backstop's worst-case margin is 2.62 s (static, all 31 scene clips). |
| 4b | Scene pacing / who's speaking | **PASS** | Opening scene 23.5 s; Behemoth 14.3; Destroyer 17.0; Gary 16.2; Warship 15.7. About 87 s of held world in a 31-min run. Face + name + color draw 0–8 ms after line start, before the voice starts (desktop +12–30 ms, phone +0.18–0.27 s). Late faces: 0/48 (instrumented runs). Missing art: 0. Lines butt end-to-end with about 10 ms between speakers (see S3-c). |
| 5 | Boss aside first | **PASS** (when not cut) | 5/5 entrances open with the boss aside under his own ship art, before any hero line. It lands as a villain beat. Escorts ("squads") do fly once the fight opens. |
| 6 | Gary at 128 HP; other entrances | **PASS (feel) / NOTE (length)** | Starter gun + wingman: **62.0 s (G1, invulnerable bot)**, **50.3 s (G2, natural, 2 hits taken)**; campaign gun in A: 48.1 s. Remy's harness says 42 s; our bot aims worse. It threatens without walling. Behemoth and Gary open with their authored `aimed_volley` = `script[0]` (6/6), 10.6–11.1 s after the scene closes. Warship: scene, then fight (system targeting not instrumented). **Clarity Destroyer has no authored attack script** (`phases[].attacks` absent) and dies in **18.5 s (A) / 6.4 s (N)** after a 17 s scene (S2-c). |
| 7 | Time-to-boarding | **FAIL** | A (never dies): boarding at **29.5 min of game clock** (1769 s); 31.4 min of wall time minus the stalls. Round 14 was 40.7 min. Biggest acts: Defense Grid 448 s, Ledger City 426 s, Final Assault 312 s. N (dies) had not reached Gary after 40 min. |
| 8 | Flat lines | see below | 620 (A) / 519 (N) lines per run. **The journal keeps only the last 300** (S3-b). |
| 9 | Flake | **PASS** | npm test 3/3 + validator 1/1, exit 0. |

### Ranked findings

**S1-a — A talk-scene line is still cut mid-sentence: the boss aside, on every retry and checkpoint resume.** Seen 3/3 times on resume or retry; 0 times on a clean first pass.
*Cause:*
1. A field line starts a few ms before the scene opens. The wingman's launch line is "Here. Like always. Let's go to work." on a respawn, or "On your wing. I fly cover…" on a checkpoint.
2. `openTalkScene → emitVoice → VoiceDirector.stop()` pauses that element while its `play()` promise is still pending.
3. The promise rejects with `AbortError`, which runs `.catch(() => release())`. `release()` dispatches **`coded:voice-ended`**.
4. `talkVoiceEnded` flips true for a line that is not the scene's line, and `updateTalkScene` advances at `clock > 1.2`. The aside dies at ~1.1 s.

*Repro:*
1. Start the campaign at the `earth.defense_grid` checkpoint (`resumeActKey: 'gary_fog'`).
2. Gary's aside "Two contacts on my lane…" stops after "Two contacts", and "Gary Fog. I hold this lane…" starts.
3. Alternatively, die in the Behemoth fight and press restart; the Behemoth aside is cut the same way.

*Fix sketch:* tie the ended event to the element (pass a token or src in `detail`, and have the scene accept only its own line's end). Or don't dispatch from the AbortError path.

**S2-a — RCK went from present to carrying.** He has 0 deaths in 83 min across 2 runs and **48–50 % of all kills** (A 553/1144, N 550/1094). 35 % of all kills land in his strafe (410 and 382). Round 14 on the same harness: 13.5–27 % of kills, 4–30 strafe kills, at least 1 ejection. The damage per shot didn't change, but uptime plus the 24 s breakaway cadence add up to half the game's kills. That brushes "RCK helps and never beats the game for the player". Michael's feel call; if trimming, the strafe kill share is the lever.

**S2-b — Strafe-return lines still never fire (0/125).** `STRAFE_SECONDS = 4.5` < `SAY_GAP = 6`, and the strafe line reset `sayClock` at entry. The 8-line `strafeReturn` pool is unreachable. Unchanged from round 14.

**S2-c — Clarity Destroyer is a pushover with a long intro.** It has no authored script; the fight lasts 6.4–18.5 s after a 17 s talk scene. Repro: run A at `clarity_destroyer`.

**S2-d — Part one is still ~30 min to boarding against the 20-min target**, on a bot that never dies. Defense Grid and Ledger City are about 7 min each.

**S2-e — In-fight voice still cuts across speakers.** A: 641 voice plays, 328 heard in full, 303 cut, 10 AbortError (silent). N: 537 plays, 303 full. RCK's launch line is **silent in 4/4 runs**: a director line starts 13 ms later and aborts it. `e511d3bf0e`/`e8b96b59e1` (and `c3b21e59eb` on the phone) are never heard. The XRPMan "Wingman, that last one nearly took your tail off" exchange plays 26× per run and is heard in full 3×. Unchanged from round 14 (S1 there; S2 now that talk scenes carry the story beats).

**S3-a — RCK is not drawn during the 7 s Earth entry** (`drawEarthEntryFlight`), though he is updated (shots `r18-earth-entry-no-rck-*`). He pops back in at the descent. The round-16 validator only checks that `drawWingman()` appears ≥2 times. It's short, but it's exactly the "vanishing" Michael reported. Repro: finish the Behemoth fight and watch the "ENTERING EARTH" card.

**S3-b — `__codedLineJournal` caps at 300**, so a full run (520–620 lines) loses its first half. Raise the cap or add a counter map.

**S3-c — A short touch skips a scene line on phones.** Steering drags don't skip (verified). A 90 ms re-grip skipped opening line 4 at 1.32/6.15 s (phone gesture run). Consider the grade card's 0.4 s tap guard, or panel-only taps. Also: lines butt together with about 10 ms between speakers; a 0.25–0.4 s beat would let each face land.

**S3-d — RCK is absent from screen during the opening briefing** (he spawns after the scene). He talks about being "on your wing" while no wingman is visible. Restarts also replay the full boss entrance (14 s) on every retry.

**Round 9-14 S1 status:**
- Voice cutting across speakers: **not fixed in-fight** (S2-e). Talk scenes fix it for the story beats, except S1-a.
- Strafe threshold: **fixed** (`STRAFE_MIN_HULL` 0.08 plus the charge meter; cadence ~25 s).
- Campaign beacon cooldown: **not fixed.** `beaconCooldown` still only ticks in `updateHazards()`, which the mission branch never calls; only 1–3 beacons per run.

### Flat-line report (journal plus all `setDialogue` calls, run A / N)
- **Chain callouts: rewrite them as living pools.** "x3 — keep it rolling!" fires **66× / 71×** per run, about every 37 s, and is heard in full 58/68 times; it's the most-heard line in the game. "x5 — now you're flying!" fires 34× / 34×. The chain-break gloat "There it goes. Momentum is a loan, pilot." fires 34× / 34× and is just as fixed. All three grate by the third act. Make each one a 6–8 line pool.
- The wingman-hurt pair ("Wingman, that last one nearly took your tail off" / "Nearly is my favorite word…") fires 26× / 17×, and "RCK, you are smoking" / "I've got it. Eyes forward" fires 15× / 16×. With only two variants they rotate like a metronome during his bails. Needs a longer cooldown or more variants.
- Director strategy taunts ("Let's see you count fast. Swarm out." 34×, "A swarm for a steady hand." 28×, "Numbers, then…" 24×) loop on swarm-heavy acts. "Good as I get out here. Back on station." (19×) and "Back on the wing." (16×) are his repair-return lines, frequent because he bails 63×.
- Landed well: the breakaway pool (15 lines, 1–6× each), the asides, and the entrance exchanges.

**Artifacts:**
- Shots: `grok/playtest-shots/r18-*.jpg`. These cover the Earth entry without RCK, the descent with RCK drawn, RCK landing mid-descent, the strafe blast, all 4 Gary scene lines, and the 6 opening lines on the phone.
- Logs: `grok/playtest-logs/round18/` (analysis-*.json, gzipped raw logs, gates, clip durations, PROGRESS.md).
- Tools: `grok/playtest-tools/browser/round18/`.

## Round 9-14 (b1f2d82) (superseded by round 16-18 above)

**Tested:** `muse/rck-wingman-boss` @ **b1f2d82** ("Visuals per Michael: restored-ground green plus removed; heal beacon is now a red-cross package"), covering rounds 9-14 (c4768a0 → b1f2d82). Played from a fresh worktree and dev server at that exact SHA, plus a local `vite build` + `vite preview` of the same SHA for the phone check. The PR #159 preview URL is behind Vercel SSO (it redirects to vercel.com/login), so I couldn't play it. Nothing on Vercel was touched. 2026-11-30, America/Chicago.
Logs: `grok/playtest-logs/round14/` (`analysis.txt` is the full dump, `PROGRESS.md` is the run diary, `campaign-*-log.json.gz` are the raw bot logs). Shots: `grok/playtest-shots/r14-*.jpg`. Tools: `grok/playtest-tools/browser/round14/`.
**Harness:** headless Chromium with a scripted pilot. Audio is instrumented at `HTMLMediaElement.play/pause`, so "heard" means the clip reached `ended`; "cut" means `pause()` came before the end; "silent" means `play()` was rejected (`AbortError`). Canvas `fillText`/`strokeText` is hooked to catch any on-screen dialogue text. Runs: **A2** = full campaign, invulnerable cruise bot (2453 s). **N** = campaign with damage on (1000 s). **LC / NLC** = Ledger City starts, invulnerable or damage on (600 / 700 s). Plus a staged voice scene, beam rigs, a beacon rig, opening timers and a phone layout probe. At most two browsers ran at once, and none ran during `npm test`.

### Verdict: **NOT READY. Three S1 findings**, all with small, local fixes (below). Everything else measures well: all 22 new groups land, the opening runs at real speed, the beam melts drones, damage bites, there are 0 console errors and the gates are green.

### Ranked findings

| # | Sev | Finding | Exact repro / scene | Suggested fix |
|---|---|---|---|---|
| 1 | **S1** | **Voice-only loses most lines.** `VoiceDirector` is one global channel and `play()` calls `stop()` on whatever is still speaking. The dialogue stage is per speaker, though, so wingman, boss and XRPMan lines land on top of each other and cut each other off. Now that captions are gone (r13), a cut line is simply lost. **All runs: 1378 lines staged → 727 heard in full (53%), 605 cut, 46 silent (play rejected).** Staged boss entrance + hurt exchange: **7 of 25 heard in full, 3 silent.** | Behemoth entrance (`stage14.mjs`): "You've reached my flagship…" cut at 69%. Gary entrance: "Gary Fog. I hold this lane…" cut at **86%** by "That's him. Foghorn himself." 4.5 s later. Hurt exchange: "You're hit — I'm on my way, boss." cut at **27%** by the boss 0.6 s later; "Copy. Still flying. Keep them off me." cut at 37%. Wingman "Hull is thin…" heard in full **1 of 71** times. | Queue voices across speakers in `VoiceDirector`: hold the next clip until `ended`, drop a queued clip older than ~4 s, and let only `sayBeat`/boss-entrance lines pre-empt. Or make the dialogue stage single-speaker. |
| 2 | **S1** | **The strafe overdrive almost never fires.** The wingman's field repair stops at `EVADE_UNTIL = 0.55`, but the strafe needs `hull > STRAFE_MIN_HULL = 0.55` (strict). After his first hit he can never strafe again until a fresh wingman launches. **12 break-aways in 79 min of play = 1.5 per 10 min** (the 42 s cooldown allows ~14). The full-campaign run had **1 strafe in 41 min** (at t = 26.8 s); his hull was above 3.3/6 at only 0.7% of mode changes. | Any campaign run: the first strafe comes at ~17-27 s (the initial 16 s cooldown), then nothing until the player dies and a new wingman launches. LC: strafes at 16.9 s and 59.9 s, then none for 540 s. | `STRAFE_MIN_HULL = 0.5` (or `>=`), or let repair continue to full outside evade. |
| 3 | **S1** | **The beacon ration is one per session in the campaign, not one per 90 s.** `beaconCooldown` only ticks inside `updateHazards()`, and that runs only on the non-mission branch. Campaign flight uses `updateAuthoredFlight` → `moveHazards`, so the cooldown never counts down. The field is never reset, so the lock survives deaths and restarts. | `beacon14b.mjs`: relay kill at 2/3 hull → beacon, cooldown 90. Pickup works (hull 1 → 2). After **95 s of real play (runClock +94.4 s)** the cooldown is **still 90**, and a second relay kill at 2/3 hull → **0 beacons**. NLC: the only relay beacon came at 60 s, then none in the next 640 s. | Move `beaconCooldown -= dt` into the run-level clock block that runs every play frame in every mode, and reset it on deploy. |
| 4 | S2 | **The strafe's lines miss the strafe.** Return line: the pilot only says it `if sayClock >= SAY_GAP (6 s)`, but `pickLine()` reset `sayClock` when the strafe began, 4.5 s earlier. **0 of 12 returns were voiced, and none of the 6 return clips was ever staged.** Break-away line: requested at entry but staged **~4.9 s later** (after the 4.5 s run ended), and **0 of 12 heard in full** (across all runs the strafe-line clips were staged 14 times: silent 13, cut once). | N run: strafes requested at 26.76 / 266.07 / 500.56 / 868.47 / 936.89 s, staged at 31.66 / 270.97 / 505.46 / 873.38 / 941.79 s. | Make the return line a `sayBeat` that skips the gap. Give the break-away line priority so it pre-empts the wingman queue (or drop it if it would stage more than ~1 s late). |
| 5 | S2 | **The beam kills guardians faster than the first weapon, so the intended ordering is inverted.** Guardian rig: Regulatory Behemoth with HP fixed at 150, no wingman, hostile shots cleared, pilot tracking the boss. On paper the beam does 13.2 DPS to a boss against LIQUIDITY BEAM IV rapid-4 at 26.4 DPS, so it should take twice as long. Measured, it's faster in practice. | `beam14h.mjs` + no-wingman rig: **PULSE LANCE beam 13.2 / 13.3 s** vs **LIQUIDITY BEAM IV r4 19.4 / 18.6 s**, LIQUIDITY BEAM IV r3 42.2 s, PULSE LANCE r3 bolts 23.0 / 42.2 s, starter LIQUIDITY BEAM I r0 **>190 s** (25 of 150 HP left). | The beam never misses and the bolts do. Measure rather than model: a boss multiplier of ~0.3 instead of 0.5 would bring 150 HP to ~19 s, on par with LB IV; lower still to keep it clearly slower. |
| 6 | S2 | **Part one is long: 40.7 min from launch to boarding with no deaths.** That's double the ~20 min target and +31% over Remy's 31 min model. With deaths it grows fast (each death restarts the act; Fog Belt took 520 s with 2 deaths). | A2: Orbital 192.6 s, Fog Belt 282.0, Behemoth 98.4, **Ledger City 641.9**, Destroyer 80.0, **Defense Grid 623.7**, Gary 116.7, Final Assault 329.9, Warship 79.6 → boarding at **2444.8 s** (game clock 2418 s, so this is not harness slowness). | If 20-30 min is the goal, trim Ledger City and Defense Grid (about 30 and 32 groups, ~10.5 min each). |
| 7 | S3 | **Phone: the preview notice is still under the ☰ button.** Notice "TEST RUN · RELOAD STARTS FRESH" at x102-289 / y823-841; ☰ at x118-162 / y806-838. Same on the title screen and in game. In game the ☰ also covers the mission tag ("DEFEND EARTH // FIRS…"). The legend vs planet 1 is **fixed** (legend y79-100, planet 1 y293). | 390×844, dev and prod build: `r14-phone-notice-under-menu-title.jpg`, `r14-phone-notice-under-menu-ingame.jpg`. | Dock the notice right of the ☰ (x ≥ 170) or above y 800. |
| 8 | S3 | **The wingman's "flagship" lines play at guardian entrances.** | Behemoth entrance: "You've reached my flagship. I won't fly it gentle…"; Gary entrance: "That flagship is my other body…". Those are RCK-warship lines. | Gate the `LINES.boss` pool to the warship, or add guardian lines. |
| 9 | S3 | The HUD names the beam **"LASER PULSE I"**, the same name as LIQUIDITY BEAM I at rapid 4, so the player can't tell the beam gun by name. | `r14-beam-on-target.jpg` (HUD line 2). | Label it e.g. "PULSE LANCE · BEAM". |
| 10 | S3 | One pacing hitch: **RELAY CROSSFIRE held 40.1 s** in A2 (23.0 s in LC). A2 also had **47 s** of dead air before Ledger City's first group (14.6 s in N). | A2 t = 911.5 s and t = 573.0 s. | Watch only. |

### Item by item (numbers next to Remy's)

1. **Launch to boarding: 40.7 min wall / 40.3 min game, no deaths** (Remy: modelled part one ~31 min, robot boarding ~10 min). **All 22 new round-9 groups land.** With A2 times: ESCORTED WHALE PAIR 21.7 s, SECOND INVASION LINE 20.0, ROCK GAUNTLET 11.8, RAIDER AND RUG 14.6, WHALE PAIR IN FOG 18.0, LAST BELT SCREEN 15.1, TURRET CROSSFIRE 22.4, RELAY CROSSFIRE **40.1 (the only near-stall)**, WHALE PAIR OVER DOWNTOWN 20.3, ROOFTOP BATTERY 22.8, CITY GAUNTLET 23.0, SKYLINE CROSSFIRE 22.9, TRIPLE WHALE LINE 17.1, JAMMER CROSSFIRE 23.6, DEEP SATURATION 23.2, BATTERY CROSSFIRE 23.2, GRID SIEGE 17.2, DOUBLE HEAVY ESCORT 7.1, ELITE WHALE WING 18.8, CAPITAL CROSSFIRE 13.8, FORTRESS GAUNTLET 14.7, LAST BATTERY 13.9. Part one more than earns ~20 min; it now runs about twice that (finding 6). The damage-on bot died 4 times in 16.7 min and never got past Ledger City, so a human pace with deaths will run longer still.
2. **Guardian fights** (A2: invulnerable, wingman up, weapon level 4 / 8 / 13): **Regulatory Behemoth 86.3 s** (N, damage on: 74.8 s), **Clarity Destroyer 67.9 s**, **Gary Fog 104.3 s** (Remy ~50 s modelled, so **2.1×**), **Warship act 79.6 s** (systems 16/16/19/19/19/24 HP, +33% vs r8). Nothing is a pure sponge and nothing is too soft. Gary is the long one at twice the model, and Behemoth/Destroyer sit at a healthy 60-90 s. The intros add ~10 s each.
3. **Cold-start launch reveal at real speed: yes.** The 10.4 game-s reveal takes **10.75 s wall on desktop (0.97)**, 11.54 s at 4× CPU throttle (0.90), 12.05 s at 6× (0.86), **11.81 s on a 390×844 phone at 4× (0.88)** and 12.58 s at 6× (0.83, 13 fps). Nowhere near ⅓ speed. Begin click → reveal: 77-204 ms.
4. **Voice only:** manifest **95/95 clips return 200 and decode** (0 × 404, 0 decode failures; 0 non-200 audio responses in any run). **No on-screen dialogue text:** 0 canvas strings match any voiced line (25 distinct canvas strings of 12+ characters were HUD and banners). **Staged lines: 25 in the boss entrance + hurt exchange, all in the manifest, 7 heard in full, 14 cut, 1 still playing at the end of the scene, 3 silent.** Silent ids: **`wingman-8b66b05387`** (launch "Wingman up…", cut 10 ms later by the boss), **`wingman-c4b1a7ea42`** ("Going hunting…"), **`wingman-81d0e08ae5`** ("Off the wing…"). Across all runs, these strafe-line ids were never heard in full: `wingman-2c2dd81f32`, `wingman-e09308a60e`, `wingman-b1e18fabe7`, `wingman-362b20a6da`, `wingman-d4756b6730` (silent every time), `wingman-9926e1d9a6` (silent once, cut once); `xrpman-85cd70d8ad` was silent 21 of 104 times. **Manifest coverage: 72/95 clips were staged at least once, and 45/95 were heard in full at least once.** The 23 never staged: all 6 strafe returns (finding 4), 3 of the 12 break-aways, the 3 wingman "cover" lines, eject, "Flagship down…", and 9 boss lines (the warship-fight set, the press/wingman-down lines and two opening probe lines). These need a warship fight with the wingman alive or a wingman ejection, which the bots didn't produce, so treat them as unverified rather than broken.
5. **Strafe overdrive: 1.5 break-aways per 10 min** (12 in 4753 s; 3.0 and 3.4 per 10 min in the damage-on runs only because deaths bring new wingmen; 0.2 in the invulnerable full run). **6.7 kills per break-away** (80 kills, 68 credited to the wingman; range 3-10). **0 back-to-back repeated lines** within a wingman's life (`pickLine` excludes the last line; NLC repeated "Watch my lane…" across a death and a new wingman). **Returns: 12 of 12 formed back up, 0 return lines voiced.** The overdrive ring and twin bolts render: `r14-overdrive-ring*.jpg`.
6. **Solid beam at full-rapid PULSE LANCE:** **no bolts** (player bolts max **0** over 234 beam frames, wingman bolts 0, `beam14b.out`). **Centered 60 HP drone melts in 0.32 / 0.65 / 0.68 s** (Remy <1 s ✓); for comparison LIQUIDITY BEAM IV r4 takes 2.0-2.9 s and the starter LB I 3.5 s. A 200 HP drone takes 1.7 s on the beam against 7.7 s on LB IV r4. **Guardian (150 HP, no wingman): beam 13.2 / 13.3 s vs first weapon LB IV r4 19.4 / 18.6 s and LB I r0 >190 s, so the beam is FASTER, not slower ✗** (finding 5).
7. **Round-12 balance feel: damage bites.** Damage-on runs: **4.2 and 3.3 hits/min, 90% of them cost shield or hull** (63 of 70 in N, 36 of 38 in NLC), with i-frames blocking the rest. **Hull lost 0.72 and 0.86 per min** plus 51 / 27 shield points, and **4 deaths in 16.7 min and 3 in 11.7 min.** So the player is not "hit constantly but barely hurt". The invulnerable bots drew 7.2-8.9 hit attempts per minute, which is what full hull exposure would cost. **Beacons:** pickup heals +1 hull (`beacon14b`). The authored "CLARITY BEACON" lesson spawns one even at full hull. Relay beacons respect the <85% gate (none at 3/3), but because of finding 3 the 90 s ration doesn't work: it's one per session in the campaign, which makes them *too* rare (NLC: 1 relay beacon in 700 s, missed).
8. **Director-check flake: 400/400 clean** (`validate-rck-wingman-director.mjs`, 85-86 decisions per run), so there's no failure line to paste. **Console: 0 errors and 0 warnings** in every dev run (only `[CODED assets] {total: 107, loaded: 107, missing: 0, error: 0}`). One earlier prod-build probe logged two unnamed `404` resource errors; a clean re-check of the same build (title → BEGIN DEFENSE on 390×844) saw **0 responses ≥ 400**, so it's not reproducible.

**Gates:** `tsc --noEmit` exit 0; `npm run build` exit 0; **`npm test` ×3 exit 0 ×3** (33 s each). No package-lock churn (the worktree shows only the untracked `node_modules`).
**Phone 390×844:** legend vs planet 1 **fixed**; preview notice vs ☰ **still overlapping** (finding 7); the medkit renders as a red-cross package with "FLY THROUGH · REPAIR" (`r14-medkit-crop.jpg`); I saw no green plus in any capture.
**Screenshots:** `r14-beam-on-target.jpg`, `r14-beam-empty-column.jpg`, `r14-overdrive-ring.jpg` (+`-crop`), `r14-medkit-full.jpg` (+`-crop`), `r14-boss-entrance-behemoth.jpg`, `r14-boss-entrance-gary.jpg`, `r14-hurt-exchange-no-text.jpg`, `r14-phone-*.jpg`, `r14-open-phone-t6-{start,mid,end}.jpg`, `r14-open-desk-mid.jpg`.

**Not covered:** I couldn't play the PR preview itself (SSO). I didn't do a hands-on human-paced run; the pace numbers come from the bot, and part one is bound by spawn pacing, so a human's no-death time should be close. The 23 never-staged clips (warship-fight set, eject, cover lines) are unverified.

## Re-play round 8: ebf750e

**Tested:** `muse/rck-wingman-boss` @ **ebf750e** ("Round 8: boss-voice gap everywhere, DESPERATE_HULL 0.22, grade polish"). Fresh worktree + dev server at that exact SHA. **Tip re-checked at the end of the round: still ebf750e.** 2026-11-29, America/Chicago.
Logs: `grok/playtest-logs/round8/` (`analysis.txt` is the full dump). Shots: `grok/playtest-shots/round8-*`. Tools: `grok/playtest-tools/browser/*-round8.mjs`.

**Harness note:** my first batch of arcade/campaign runs overlapped `npm test` and the box froze their pages (sampling stops at t=130 s); I discarded and re-ran them. A later batch lost 34–48 s of page time simultaneously across all concurrent Chromes (a box hiccup, game time simply did not advance). Those runs are kept only where the metric is by sample count (evade share); Fog Belt / quiet window / boss-line timing come from a **clean campaign re-run (`campaign-cruise-780s-CLEAN.json`, max sample gap 12 s, one level-up)** and two clean arcade repeats. Single runs vary by about ±6 points of evade share, so I give two samples where I have them.

### Verdict at a glance

| Item | Verdict | Key numbers (r8 vs r7) |
|---|---|---|
| Gates | **PASS** | tsc 0, build 0, `npm test` ×3 = exit 0 ×3. 0 console errors/warnings in every run (only the asset-load info line). |
| Director validator flake | **did not trip** | **400/400 clean** on ebf750e (r7: 1 red in 450). No failed check line to paste. The script uses no explicit seed (the game's `Math.random` is unseeded), so there is no seed to report; the loop saved full output of any failure to a file that was never created. |
| 1. Boss-voice 8 s gap in every mode | **FIXED for the flood and the drops; PARTIAL on share (still ~half)** | On-screen share outside fights: **desktop 41% / 61%** (two runs; r7 **69%**); **mobile 39% / 66%** (r7 **92%**); campaign 36% / 38% (r7 38%). Boss lines outside fights per min: desktop 6.7 / 9.6 (11.4), mobile 7.8 / 12.1 (**21.6**), campaign 3.9-4.2. Decision (p0) lines outside fights: min gap **8.1-9.0 s** arcade, 8.2 s campaign (r7: **2.2 s**). **Drops** outside fights: mobile **3 of 41** requests in run 1 (1 boss, 2 wingman) and **0 of 39** in run 2 (r7 **8 of 75**); desktop 0 of 23 and 0 of 35; campaign 0 boss lines of 49 (1 wingman line in the first run). Max boss queue depth 1-2 (r7: 3). In-fight timing unchanged and good (3.2-5.7 boss lines/min, all staged, no queue wait over 3 s). |
| 2a. Forced boss-fight hurt case (DESPERATE_HULL 0.22) | **FIXED** | 3 stress runs, **94 evade entries (60 in boss fights), 0 ejections** (r7: **27**). Still 0 hits inside the 1.2 s break-off burn. Natural runs: 0 ejections in all of them. |
| 2b. Camp-lane retreat rate | **as predicted (cost accepted)** | **8.9 retreats/min** (r7 5.6; your ~8.2), median gap 3.6 s (5.7), min 2.6 s (4.3), evade share **31.9%** (30.4%), ejections 0, 3 deaths after the invulnerability inject was dropped (by design). Cruise retreat rates did **not** rise: 3.8 / 5.3 per min desktop (r7 4.9), 4.6 / 4.4 mobile (3.9), 3.7-3.9 campaign (3.0). |
| 3a. Grade card ignores taps for 0.4 s | **FIXED** | Taps landing at **53 / 203 / 353 ms**: card stays up (clock 3.15 / 2.98 / 2.83 left); **503 ms**: dismissed and the act advanced. A later tap after an ignored one works. A flurry of 6 taps in 0.3 s neither dismisses early nor wedges; the card auto-advances normally (4 s later it is gone, mode `play`). Same on desktop and 390×844. Auto-advance still **3.22 s**; real-play taps dismissed at 0.87-0.91 s. |
| 3b. Guardian kill grades as GUARDIAN DOWN | **FIXED** | Natural campaign guardian card reads **GUARDIAN DOWN** (A, k13-19); `round8-guardian-down-card-desktop-campaign-natural.jpg` (+ staged desktop/mobile). Flight acts still read ACT COMPLETE. |
| 3c. RUN GRADE clears RESTART | **FIXED** | Stats line baseline **432 px** vs RESTART top **464 px** at 1280×800; **455 vs 490** at 390×844 (32-34 px clear; screenshots `round8-results-run-grade-desktop/mobile.jpg`). |
| Evade share by scenario vs 10-15% target | **PARTIAL** | See table below. In range: arcade cruise (13.9), arcade hurt (14.4), campaign cruise clean (14.0), campaign hurt (10.2). Over: mobile (20.8 / 18.0), arcade cruise run 2 (20.2), camp lane (31.9). |
| Fog Belt vs pre-director baseline | **FIXED** (clean run) | Whole act **218 s** vs baseline **200 s (+9%)** (r7 228, r6 236). Last group spawns at **187 s vs 192 s (-3%)**. Orbital Approach 177 s vs 169 s (+5%). |
| r7: x10 payoff | **still FIXED** | Forced climb desktop + 390×844: two windows of **5.0 s** (5.0 / 5.09 mobile), volleys **2.97 mean, max 3** inside the window vs **1** outside, **0 refreshes** with kills held at x10, re-armed on the second climb. Natural (mobile bot): 5 payoffs over two runs, 5.0-5.55 s each, one per climb. |
| r7: save combo | **still FIXED** | Staged: S1 player kill pays ("Saved by my own wingman…", burst 3.37, clock 7.87); second save inside 8 s: nothing; wingman kill: nothing; after 8 s pays again; wingman kill with clock clear: nothing. Natural rate 10-27 per run (~one per 20-40 s). |
| r7: quiet window | **still FIXED** | Clean campaign run: 40 authored landings, next filler spawn p10 2.5 / p50 2.9 / p90 8.6 s. One 1.5 s reading is the **act boundary** (last Orbital group at 175.65 → first Fog Belt filler at 177.15, when the grade card dismisses), not a mid-act breach. The first run (33 landings) and the hurt run (22) had 0 below 2.5 s. |
| r7: feint share | **still FIXED** | Feint share of decisions **23-25%** (24 / 23 arcade desktop, 24 / 26 mobile, 25% campaign ×2; r7 26/26/28). Mercy intact: **99%** of decisions in arcade hurt and campaign hurt (289 of 300 s). |
| Campaign through the guardian | **PASS** | Clean run: Orbital → Fog Belt (card, tap 0.87 s) → guardian (62 s, 5 boss lines, all staged, 0 expired) → GUARDIAN DOWN card (tap 0.9 s) → Ledger City at 469 s, flown to 780 s, 0 errors, 0 freezes beyond the by-design modal flags. Filler 69% of the sky, load > cap 14% (r7 61% / 13%): data only, no cap by Michael's call. |

**Ready verdict: READY to show Michael.** Every round-8 item is in and measured; nothing crashes or softlocks, `npm test` is stable (400/400 on the director check). The only open items are tuning, not blockers.

### Boss voice, in detail (item 1)

| Run | Boss lines/min outside fights | On-screen outside | Decision-line min gap | Dropped (all speakers) |
|---|---|---|---|---|
| r7 desktop | 11.4 | 69% | 2.2 s | 0 of 21 |
| **r8 desktop run 1 / run 2** | 6.7 / 9.6 | 41% / 61% | 8.6 / 8.1 s | 0 of 23 / 0 of 35 |
| r7 mobile | 21.6 | 92% | 2.2 s | **8 of 75** |
| **r8 mobile run 1 / run 2** | 7.8 / 12.1 | 39% / 66% | 9.0 / 5.1 s | **3 of 41** / 0 of 39 |
| r7 campaign | 5.5 | 38% | n/a | 0 |
| **r8 campaign clean** | 4.2 | 38% | 8.2 s | 0 of 138 (boss 0 of 49) |

The 8 s gap did what it said: the nonstop stream (a line every 2.2 s for 35 s on mobile) is gone, boss queue depth is 1-2 instead of 3, and drops fell from 8 to 0-3. What is left: arcade still shows the boss voice **about half the time** (average of the two runs 51% desktop, 52% mobile; run-to-run range 39-66%). That is largely arithmetic, not a bug: a staged line holds the stage for **4.5 s**, so lines 8 s apart already cover ~56% of the time, and priority-1 beats (chain callouts, entrances) legitimately bypass the gap (6 of 15 desktop and 13 of 20 mobile run-2 start-to-start gaps are under 8 s, all beats or beat-adjacent). One mobile run-2 decision pair sits 5.1 s apart (a beat between them). **The issue reopens only if you want it lower than ~50%:** cheapest levers are a shorter staged clock for taunts (3 s instead of 4.5 s would put 8 s spacing near 38%) or a 12 s gap outside fights. The 4 s queue expiry is not needed outside fights any more: queue depth never exceeded 2 and no taunt waited more than 3 s.

### Forced boss-fight hurt case (item 2a)

Same harness as round 7 (`bot8f`: wingman hull clamped to 2.0 hp whenever he is not retreating, player invulnerable, three runs): evade entries 30 / 32 / 32 (17 / 21 / 22 in boss fights, 26 / 23 / 18 inside RETURN_GRACE) → **ejections 0 / 0 / 0** (r7: 12 / 7 / 8). Hits in the burn: 0. Mobile took 19 hits while already retreating (after the burn) and still lived. Stress-run evade share 28% / 42% / 29% is the harness, not a scenario.

### Evade share, every scenario

| Scenario | r8 | r7 | r6 |
|---|---|---|---|
| Arcade cruise 270 s | **13.9%** / 20.2% (run 2) | 22.0% | 17.0% |
| Arcade hurt | **14.4%** | 15.0% | 5.8% |
| Camp lane | **31.9%** | 30.4% | 29.3% |
| Mobile 390×844 | **20.8%** / 18.0% (run 2) | 21.2% | 16.5% |
| Campaign cruise | **14.0%** (clean) / 22.2% (stalled run) | 12.9% | - |
| Campaign hurt | **10.2%** | 12.3% | - |

0.22 did not push cruise-type scenarios up (retreats/min flat); the one scenario it clearly costs is the camp lane. Noise between two runs of the same scenario is up to ±6 points, so treat 20% vs 14% as inside the band.

### Grade polish (item 3)

Screens: `round8-results-run-grade-desktop.jpg`, `round8-results-run-grade-mobile.jpg`, `round8-guardian-down-card-mobile.jpg`, `round8-guardian-down-card-desktop-campaign-natural.jpg`, `round8-guardian-down-card-desktop-staged.jpg`. Also `round8-payoff-active-desktop/mobile.jpg`, `round8-payoff-flash-x10-mobile.jpg`, `round8-save-combo-line-desktop.jpg`.

### Top next items

1. **Boss voice share (S3, optional).** Still ~half of arcade time between guardians. If Michael wants it less: taunt staged clock 3 s outside fights, or gap 12 s outside fights. No longer a flood and no longer drops lines.
2. **Camp-lane churn (S3, accepted cost).** 8.9 retreats/min, a retreat every 3.6 s, 32% evade share; the wingman's "Back on the wing." was requested 37 times and shown 12 in the 297 s run. If camping players matter, cap the new 0.22 band to once per ~4 s or only when the last hit was a boss shot (untested).
3. **Arcade/mobile evade share is still noisy around the target (13-21%).** A slow passive repair in cover/formation is the one untried lever; otherwise ship as is.
4. Housekeeping: my harness lost page time to box stalls when many Chromes ran at once; for the next round I'll cap concurrency at two.

## Re-play round 7: e522be8 (superseded by round 8 above)

**Tested:** `muse/rck-wingman-boss` @ **e522be8** ("Round 7: Grok's spec built whole"), the tip at test time (it also carries `1a1b453` round-6 fixes and `99d9c59` the no-cap call, both after ffbfc2c). Dev server restarted on a worktree of that exact SHA. 2026-11-29, America/Chicago.
Tools: `grok/playtest-tools/browser/*-round7.mjs`. Logs: `grok/playtest-logs/round7-*`. Shots: `grok/playtest-shots/round7-*`. Full analyzer dump: `round7-analysis.txt`.

### Verdict at a glance

| Item | Verdict | Key numbers |
|---|---|---|
| Gates | **PASS** (1 flake) | tsc 0, build 0, `npm test` ×3 = exit 0 ×3. Director validator **449/450 clean**: 1 failure in the first 150 ("heavy never flew in the wave 3-4 stretch"), then 300/300 clean. ~0.2% flake; `npm test` can go red on it once in a few hundred runs. 0 console errors/warnings in every run. |
| TAKE AWAY 1 (feint cut) | **FIXED** | Feint share of decisions **26% arcade / 26% mobile / 28% campaign** (round 6: **56%**). Mix: hunt 58-60, swarm 12-14, feint 26-28, probe 3-5. Mercy intact: hurt arcade **99%** of decisions, hurt campaign **289 of 300 s** (same as r6). |
| CHANGE 1b (quiet window) | **FIXED** | 33 authored landings (campaign cruise) + 22 (campaign hurt): next filler spawn is **never earlier than 2.5 s** after a landing (p10 2.5 / p50 3.2 / p90 8.3 s; 0 violations of <2.4 s). |
| CHANGE 1 (arena cap) | **PARTIAL** (data) | Samples with load>cap **13%** campaign cruise / 17% hurt (r6: 27%). Spec target was <5%, but that assumed 1a. Max load 15 vs cap 6-8 (authored groups pierce by design). |
| 1a filler share cap | **not built (Michael's no-cap call) — data only** | Filler = **61%** of the sky (hurt: 65%; r6: 68%). Per act (cruise): Orbital 2.2 filler / 1.2 authored, Fog Belt 2.0 / 2.0, Ledger 2.6 / 0.3, guardian 0 / 3.0. |
| Fog Belt group times vs pre-director baseline | **PARTIAL** | Whole act: baseline **200 s** / r6 236 s (+18%) / **r7 228 s (+14%)**. Last group spawns: 192 / 219 / **208.5 s (+8.6%)**. Orbital Approach: 169 / 165 / **185.5 s (+10%)**. Group starts are inside ±10%; the clear-out tail and the grade card (3 s) put the whole act at +14%. |
| CHANGE 2 break-off burn | **FIXED** | 67 evade entries across 3 stress runs: **0 hits inside the 1.2 s burn**; 0 of 27 ejections happened in or after an evade. Natural runs (4 arcade + 2 campaign): **0 ejections** (min wingman hull 0.30-0.41 hp in every run that logged it). |
| CHANGE 2 desperation (DESPERATE_HULL 0.08) | **PARTIAL — see the answer below** | In the stress runs 27/27 ejections happened inside RETURN_GRACE at 1.0 hp (hull 0.17, above 0.08, so he cannot bail). The burn does not help there; a burst override does not either. |
| CHANGE 3 boss taunts (in fights) | **FIXED** | Staged boss *taunts* (p0) in guardian fights: min gap **7.2 s**, typical 10-30 s (r6: **3.4 s**). Campaign guardian: **5 boss lines in 81 s** (r6: 9 in 46 s). Taunt expiry never had to fire in a fight (no queue wait >1.2 s); in-fight requests all staged. Guardian samples agree with the rule. |
| CHANGE 3 "queue never eats a line outside fights" | **PARTIAL / BROKEN on mobile arcade** | Outside fights the boss voice has no gap at all: desktop arcade 11.4 lines/min, **69% on screen**; **mobile 21.6/min, 92% on screen** (r6: 83%); campaign 5.5/min, 38%. On mobile **8 of 75** outside-fight requests were shed unspoken by the 3-deep queue (`DIALOGUE_QUEUE_MAX`). Desktop/campaign: 0 lost. |
| TAKE AWAY 2 (dead air) | **FIXED** | Static: every `restBefore` ≤ **2.0 s** (cloud_descent 3.0/3.5/4.0/4.5 → 2.0). Live (campaign, 780 s): no empty-sky streak >2.0 s in Fog Belt (0%), Ledger (max 2.0 s); Orbital's only long gap is the 11 s launch/briefing open (same as r6). cloud_descent not reachable in the bot flow, verified from source only. |
| ADD 1 x10 payoff | **FIXED** | Forced climb, desktop + 390×844: flash 0.32-0.33 + **5.0 s** of volley **3** (vs 1), 68 triple volleys in the window, **0 refreshes** during 8 s of kills held at x10, re-armed on the second climb (5.0 s again). Natural: mobile bot fired it 3× (5.0/5.4/5.5 s), once per climb. Armory pattern: [0] → [0,-9,9], restored after. |
| ADD 2 save combo | **FIXED** (staged) | See staged table. Natural rate: 7 per 270 s desktop, 11 per 233 s mobile, 20 per 780 s campaign. |
| ADD 3 grade screen | **FIXED, 3 nits** | Cards after Orbital, Fog Belt and the guardian kill; tap 0.84-1.0 s, auto **3.22 s**; RUN GRADE on game over, desktop and mobile. No softlock/freeze. Nits below. |
| Evade share vs 10-15% target | **PARTIAL** | arcade cruise **22.0%** (r6 17.0), hurt **15.0** (5.8), camp **30.4** (29.3), mobile **21.2** (16.5), campaign cruise **12.9**, campaign hurt **12.3**. Campaign and hurt hit the target; arcade cruise/mobile/camp don't. |

**Ready verdict: READY to show Michael.** Everything in the spec works, no crashes/softlocks/console errors, campaign flies clean through the first guardian into Ledger City. Not blockers, but fix before a long demo: the boss voice between guardians (item 1), the wingman desperation band (item 2).

### Answer: is the break-off burn enough, or is the burst override needed?

**Neither alone. The burn works; the hole is the grace window, and a hits-based override can't plug it.** I held the wingman near the edge (stress harness: hull clamped to 2.0 hp whenever he was not retreating; player invulnerable; 3 runs; `bot7f`) so the boss-fight 1-hp case happens every few seconds instead of once per run:

- Evade entries 67 (23 / 20 / 24; 46 of them mid-boss-fight). **0 hits inside the 1.2 s burn.** Ejections after an evade: **0**.
- Ejections: **27** (12 / 7 / 8), all `cover`/`formation`, all with `returnGrace` 0.4-6.4 s still running, lastHp 1.0 (hull 0.17). 22 were in boss fights. `maxHp` is 6 and hits do 1.0 (drones) / 1.3 (boss shots), so at 1.0 hp hull is 0.17 > 0.08: DESPERATE_HULL never fires, and the next hit kills.
- A burst override (≥2 hits in ~1.5 s) would not have saved him: **13 of 27** deaths were a single hit with no earlier hit in the previous 1.6 s, and in the other 14 the second hit *is* the killing hit. A raise to 0.15 does not help either (0.15 × 6 = 0.9 hp; he is at 1.0).
- Natural play: 0 ejections in 6 runs, but every run saw him down to 0.30-0.41 hp, so the hole is real, just not often hit while the player is alive and moving.

**Tested the fix I'd make (scratch worktree only, not pushed to any branch): `DESPERATE_HULL = 0.22`** ("one more hit kills → break off, grace or not").
- Stress cruise: **27 ejections → 0**, 29 evade entries, still 0 hits in the burn.
- Camp lane 270 s: **ejections 0, evade share 28.9%** (≤30%, vs 30.4% on 0.08). Cost: retreats **8.2/min vs 5.6/min**, median gap between retreats 3.5 s (5.7), min 2.7 s (4.3) — the round-5 churn concern, visible but only in the camp lane worst case. Normal cruise was not re-measured with 0.22.
- Suggest 0.20-0.22 and re-run cruise + camp; or 0.22 only when the last hit was a boss shot. Validator fixture ("10% holds, 6% bails") needs the new numbers.

### Staged save combo (page-side staging: hostile shot on the wingman tags the nearest drone, then a bolt kills it)

| Case | Expected | Result |
|---|---|---|
| S1 player kills tagged threat | thanks line + burst | line "You watch my back too. Noted — and returned.", burst 3.37 s left 0.15 s after (3.5 s), clock 7.87 → **PASS** |
| S3a second player save 2.5 s later | nothing (8 s limit) | no line, burst untouched, clock 5.4 → **PASS** |
| S2 WINGMAN kills the tagged threat (inside the limit) | nothing | no line, no burst → **PASS** |
| S3b player save after the 8 s | pays again | "That one was on me. Thanks, pilot. My turn.", burst 3.37 → **PASS** |
| S2b WINGMAN kill with the clock clear | nothing, nothing starts the clock | no line, clock stays 0 → **PASS** |

Shot: `round7-save-combo-line-desktop.jpg`. Natural rate is high (one per 21-39 s): the rate limit works but three lines will start to repeat; consider 12-15 s if it feels cheap.

### Grade screen (ADD 3)

- Campaign cruise (desktop): **Orbital A** (k45, x2, hits 0, wingman lived) → tapped at 0.88 s; **Fog Belt A** (k60) → auto-advance **3.22 s**; **guardian A** (k18) → tapped at 1.0 s, then "SPACE SECTION CLEARED / ENTERING EARTH" and Ledger City. Next act always started after the card; campaign hurt run: Orbital A (k71, x3) → tap 0.84 s.
- Staged on desktop AND 390×844: rubric returns S (0 hits, x9), A (3 hits), B (6 hits, wingman lived), C (8 hits, wingman lost) exactly as written; a second `completeMissionFlightAct()` while the card is up is ignored; the advance happens once; the world is live 6 s later; pause during the card holds it past 3.8 s and it resumes; auto-advance ≈3.2 s total.
- Arcade RUN GRADE: shown on game over at 1280×800 and 390×844 (grade, kills, best chain, hits, wingman).
- The bot's `FREEZE` flag fires during the card and the post-guardian "entering Earth" cutscene: both are modal by design.
- **Nits:** (1) **no arm clock**: a tap 0-100 ms after the card appears dismisses it (the level-up card has `upgradeArmClock`; this one should too, ~0.4-0.5 s); (2) **RUN GRADE stats line touches the RESTART button** (desktop and mobile, `round7-run-grade-gameover-*.jpg`); (3) guardian kill reads "ACT COMPLETE" like any act, and the frozen fight (hostiles, shots) stays visible behind the card. Card is small on desktop (~300×170 px at 1280×800) but readable. Hits were 0 in bot runs (invulnerability inject), so only the staged runs exercised B/C.

### Chain, x10 (screenshots at both sizes)

`round7-payoff-flash-x10-desktop/mobile.jpg`, `round7-payoff-active-desktop/mobile.jpg` (triple volley visible), `round7-payoff-rearm-mobile.jpg`. Arcade ladder at **≥5 barrels (11 shots = MAX_VOLLEY) gets the flash but no extra pair** (checked: base 11 → payoff 11); fine, just know it.

### Boss-line timing and eaten lines

| Run | Fights | Boss lines IN fights /min (on-screen) | OUT of fights /min (on-screen) |
|---|---|---|---|
| r6 desktop cruise | 171 s | 9.1 (61%) | 9.1 (46%) |
| **r7 desktop cruise** | 164 s | **4.7 (36%)** | 11.4 (69%) |
| r6 mobile | 145 s | 11.6 (67%) | 18.5 (83%) |
| **r7 mobile** | 127 s | **8.0 (54%)** | **21.6 (92%)** |
| r6 campaign | 46 s | 11.6 (61%) | 3.0 (27%) |
| **r7 campaign** | 81 s | **3.7 (25%)** | 5.5 (38%) |

The fight half of CHANGE 3 is done. The between-fights half is the opposite problem: arcade has long run-ups between guardians (waves step every 6 s), the director talks on nearly every decision, there is no gap, and the harness shows boss lines at 0, 2.8, 5.0, 7.2, 9.6, 14.8, 17, 19.7, 21.9, 24.1 s in the opening. Priority-0 taunts that never staged on mobile: 72.99, 74.96, 132.47, 133.82, 136.15 s ... (shed by queue overflow).

### Strategy, load, filler (data only)

Cruise campaign (780 s, through the guardian into Ledger City at 506.9 s): 232 decisions (17.8/min), kills 13.2/min, guardian fight 81 s (r6 46 s; bot-dependent). Per-act empty sky: Orbital 6%, Fog Belt 1%, guardian 16%, Ledger 2%. Arena load/cap: max 15 / 6-8, over cap 13%.

### Other regression checks

Stationary survival (6 runs each): RCK on **24.1 s** mean (r6 24.0), off 22.9 (23.2), forced step **35.2** (34.5); guns-live warning at 16.05 s, grace shots 0. Director sim and harness play ran without error. Arcade evade/retreat: cruise 4.9 retreats/min (median 2.1 s), mobile 3.9/min, hurt 3.6/min, camp lane 5.6/min. Why arcade evade rose: **outside-fight evade share went 12.3% → 22.8% (desktop)** and 12.0 → 15.0 (mobile). Feint cut means more hunt/swarm shots at the wing; the burn prevents deaths, not retreats.

### Top 3 next items

1. **Boss voice between guardians (S2).** Apply `BOSS_SAY_GAP` (or ~5 s) and the 4 s taunt expiry outside fights too, at least in arcade; 92% on-screen on mobile is the "furniture" problem CHANGE 3 was written to kill, and the 3-deep queue sheds lines there.
2. **Wingman desperation band (S2).** `DESPERATE_HULL` ~0.20-0.22 (tested 0.22: stress ejections 27 → 0, camp evade 28.9%, retreat cadence +48% in camp lane). The burst override is not enough. Then tune arcade evade share (22% vs 10-15%): e.g. a slow passive repair while in cover/formation so chip damage stops stacking into retreats.
3. **Grade-card polish (S3).** Arm clock on the card (~0.4 s), fix RUN GRADE layout vs RESTART, guardian-specific title. Optional: save-combo rate limit 12-15 s; stabilise the validator's wave 3-4 heavy check (1/450 red).

## Re-play round 6: ffbfc2c (superseded by round 7 above)

**Commit tested:** `ffbfc2c` (tip of `muse/rck-wingman-boss`: "Round 5 residuals: phone chain readout, hold-cut lines, bail band, flaky checks", on top of `616b269` campaign wiring). Fetched Nov 28 2026 ~10:55 PM CT; nothing newer. Dev server restarted from a detached worktree at `ffbfc2c`. **Scope note:** arcade is *not* being removed — Michael's call is RCK in everything (arcade **and** campaign); the earlier "drop arcade" wording in this file has been corrected.

**Gates:** `tsc --noEmit` **exit 0** · `npm run build` **exit 0** · `npm test` **exit 0 on 3 of 3 runs** (round 5: 1 of 2) · `validate-rck-wingman-director` looped **150×: 0 failures** (round 5: 2 in 98).
**Runs:** 4 arcade bot runs (desktop cruise 270 s, hurt-at-1/3 270 s, camp lane 270 s with invulnerability dropped at 60%, mobile 390×844 233 s); stationary survival (8 RCK on, 6 off, 4 forced early wave step); forced chain test at 390×844 (x3→x10, boss entrance, two-speaker box); burst test; director sim + headless harness (exit 0); **campaign**: 720 s cruise run (Orbital Approach → Fog Belt → first guardian → Ledger City), 300 s hurt-at-1/3 run, and a **same-bot baseline on `5c415ac`** (540 s, director not wired) for a like-for-like comparison. Console: **0 errors / 0 warnings / 0 JS exceptions in all 10 runs**; no true freezes (bot FREEZE flags were the comms briefing and level-up modal, both by design). Logs `grok/playtest-logs/round6-*`; tools `grok/playtest-tools/browser/*round6*` (need the round-2 `common.mjs`).

### Verdicts — round-5 items

| # | Item | Verdict | Evidence |
|---|---|---|---|
| R1 | Validator flake (and `npm test` as referee) | **FIXED** | 0/150 standalone, 3/3 `npm test` exit 0. |
| R1b | Warning cuts a held line (priority 2) / lead | **FIXED** | "Guns are live" staged **0.00–0.02 s** after request in every run (arcade ×4, campaign ×2, camp restarts ×4). Lead before first enemy shot **2.42 / 2.27 / 2.37 / 2.31 s** (cruise / hurt / camp / mobile; round 5 low: 0.56 s). Stationary: line at runClock 16.02–16.07, first shot 18.3–18.5 → **2.3 s** in 12/12 RCK-on runs. |
| R2 | Mobile chain readout clear of buttons/box, decay bar visible | **FIXED** | 390×844 at x3, x4, x5, x8, x10, two-speaker box, and **during the boss entrance** (readout drops 44 px with the box): no overlap with ⛶ / STAR MAP / ❚❚ or the dialogue box, "C" no longer clipped, decay bar visible in every shot (`round6-mobile390-01…04`). Live run also shows it clean at x5 over a busy sky (`…02`). |
| — | Gloat cuts a held line | **FIXED** | 4 gloats (mobile ×3, campaign ×1) shown **0.00–0.02 s** after the break; the 3 that met a held boss line cut it (held 2.78 / 0.35 / 1.33 s) — round 5: 1–2 s late. |
| R3 | Camp-lane bail loop (DESPERATE 0.08 / grace 7 s) | **PARTIAL** | Camp lane: evade share **29.3%** (r5 42.3%), bails **5.3/min** (r5 7.9), min gap 3.5 s, **never ejected** (r5 ejected at 240 s). **But** the hurt run lost him in the boss-1 fight at **68.6 s** (r5: no ejection): returned at 60.95 s, grace ran to ~68 s, three hits in 1.4 s (hull 2.3 → 1.3 → 0.3) before he could bail, ejected 1.7 s later. 1 ejection in 4 arcade runs both rounds — moved from camp to boss fight, not removed. |
| R4 | Chain-paid score inflation | **UNCHANGED (by design)** | Paid ÷ base **×1.16 / ×1.16 / ×1.20 / ×2.84** (desktop / hurt / camp / mobile); mobile bot scored 74 955. Wave clock still on base score (waves step at base 500/1025/1525/2025). |
| — | C1 queue / dialogue | **FIXED** | 0 beats lost in 4 arcade + 2 campaign runs (106 / 74 / 74 / 12 / 135 / 43 requests); 1 p0 taunt shed in a x9 chain (by design). **Watch:** in that x9 run p0 taunts waited **6.8–10.5 s** behind beats and boss p1/p2 lines (queue max 3). |
| — | Chain x8 / x10 / gloat live | **FIXED** (x8, gloat live) | Mobile bot reached **x9 (24-kill chain)**: x3/x5/**x8 ("He's getting cocky. End it.")** callouts and **3 gloats** fired live. x10 forced only (27 kills). |
| — | Burst / sparks / N1 | **FIXED** | Burst fire 5.1 vs 1.61 /s (3.2×) cruise, 5.1 vs 1.88 mobile, 3.5 vs 1.60 campaign; kills/s in burst 0.84 vs 0.59 mobile, 0.32 vs 0.28 cruise (campaign 0.28 vs 0.29) — visible fan unchanged (`round5-desktop-05…`). N1 median offset **−48 / −44 / −42 px** (camp lane −115 by design), within 30 px 12–14% of formation time. |
| — | Grace / ramp / warning | **FIXED** | 0 enemy shots before 18 s in all 18 stationary runs incl. 4 forced-step runs (wave 5 at t≈0; first shot 20.15 s). Survival **median 23.95 s RCK on (21.8–25.2, n=8), 23.3 s off (22.7–23.5, n=6)**; target ≥ 20 s met. |
| — | Wave clock / bosses | **FIXED** | First boss **46.4 / 46.6 / 67.1 / 26.3 s** (r5 51 / 53 / 75 / 30); spacing end → next start **26.05, 26.05** (cruise), **26.3, 26.8** (mobile). No skips; backward only on death restart. |
| — | Evade share (10–15%) | **PARTIAL** | **17.0% / 5.8% (ejected at 68.6 s) / 29.3% / 16.5%** (r5 17.4 / 12.1 / 42.3 / 14.0). Campaign: 17.4% cruise, 20.9% hurt. |

### Campaign — director wired (`616b269`)

All numbers: Orbital Approach → Fog Belt → Regulatory Behemoth (first guardian) → Ledger City, `/` → BEGIN DEFENSE, invulnerable cruise bot. "Baseline" = the same bot on `5c415ac` (no campaign director), 540 s.

| Metric | **ffbfc2c campaign (720 s)** | Baseline `5c415ac` (540 s) | r5 smoke |
|---|---|---|---|
| Director decisions | **259 (21.6/min)** (hurt run 114 in 300 s = 22.8/min) | 21 (2.3/min, guardian only) | 0 |
| Strategy mix (time) | feint 56% · hunt 33% · swarm 9% · probe 1.5% · mercy 0 | probe 71% (idle) | probe 100% |
| Kills/min | **17.6** (hurt run 16.8) | 10.0 | 7.2 |
| Best chain / paid÷base | x6 (16 kills) / ×1.53 | x3 / — | x2 |
| Empty-sky share (Orbital / Fog Belt) | **7% / 0%** | 45% / 16% | — |
| Avg drones on screen (Orbital / Fog Belt) | 4.1 / 4.8 — **filler = 68% / 58%** | 1.1 / 1.9 | — |
| Act timing | Orbital **165.1 s** · Fog Belt **236 s** (→ 401.2) · guardian intro 11 s + fight 46 s · Ledger City from 458.5 s | Orbital **169.4 s** · Fog Belt **200 s** · guardian fight 84 s | Orbital 157.9 s (wave 3) |
| Act-clear → next act | Orbital → Fog Belt, Fog Belt → guardian, guardian → Ledger City all **clean**; comms briefing at each act start | same | — |
| Errors / freezes | 0 / 0 (FREEZE flags = comms + level-up modals) | 0 / 0 | 0 / 0 |

- **Filler recall works.** In the seconds before each act close, authored count goes to 0 and the director's hulls all flip to `fleeing` (Orbital: 163 s `auth 0 / filler 2 / fleeing 2`; Fog Belt: 399 s `auth 0 / filler 3 / fleeing 3`), the last straggler leaves ~1–2 s later and the act closes (`completeMissionFlightAct` then clears the sky). I could not reproduce a held-open completion gate. (My "recall" event fires on any fleeing filler — drones also flee naturally when their patience runs out — so mid-act recalls in the log are not recalls.)
- **Authored pacing:** Orbital Approach 165 vs 169 s (**no delay**). Fog Belt 236 vs 200 s (**+36 s, +18%**, one sample each) — the extra time is in the last five groups (group 14: 21 s vs 13 s; 16: 18.5 vs 12; 18: 17 vs 8), consistent with the bot shooting the *nearest* drone, which is now often filler, so authored stragglers live longer. Early groups are within ±2 s of baseline. Not starved, but late groups are slower.
- **Arena budget:** filler honours `arenaEnemyCap() − arenaLoad()`, but authored groups spawn regardless: load exceeded cap in **27% of samples** (peak 16 vs cap 6–8; up to 10 drones) — e.g. t=386 s authored group of 5 lands on 4 filler hulls → load 13 / cap 6. Same phenomenon occurs in arcade only during boss-pressure waves (pre-existing, 5–24% of samples, all during boss fights). Not a crash and not obviously unfair, but the filler is not withdrawn when an authored group lands.
- **Guardian (Regulatory Behemoth):** intro line at 401.6 s ("You face my flagship now…"), fight at 412 s, wingman: "That flagship is my other body…". Director cycles hunt → swarm → feint → hunt every 3–4 s and **speaks on every flip: 8 boss lines + 7 wingman lines in 46 s** (4 evades with "Back on the wing"). Fight 46 s vs 84 s baseline (single samples).
- **Mercy in campaign:** hurt run — strategy `mercy` for **289 of 300 s**, "You're flying hurt. I'll lighten it — I want a fight, not an execution." at 10.8 s, cadence pinned at 1.35 (calmer). ✓
- **Ledger City:** not cleared in 262 s (baseline reached only 77 s into it). The sky there is **88% filler** (avg 5–6 filler vs 0–1 authored air units; authored content is ground hazards, which my bot does not target), groups run ~22 s each. **Unverified** whether a human clears it normally.
- **Warning in campaign:** "Guns are live" at 26.76 s (bot clock; act starts after the 8.7 s launch) → first shot 29.03 s: 2.27 s lead — grace/warning/ramp work in campaign too.
- Visual (S3): Fog Belt backdrop is a near-empty starfield (`round6-campaign-03…`) — the filler sky is alive but the stage around it is flat next to the arcade lanes.

### Everything else
- **Regressions:** (a) boss-fight wingman ejection in the hurt arcade run (R3); (b) Fog Belt +18% slower in the tail groups; (c) taunt backlog up to ~10 s during an x9 chain (queue behaves as designed — beats first); (d) desktop campaign HUD: `CHAIN xN` sits directly under the mission/act text with the WEAPONS panel just below it — tight but not overlapping (`round6-campaign-01…`). No other regressions; round-5 items did not regress.
- **Not verified:** whether a human clears Ledger City; kill-rate lift of the burst is within noise (0.32 vs 0.28).

### Expert feel verdict (Raiden / DoDonPachi / Ikaruga hat on)

**The campaign now feels like the game.** The difference is dramatic and measurable: the old Orbital Approach was a screen with one ship on it for nearly half the time (45% empty sky, 10 kills/min); now there is always something to shoot, a voice calling feints and swarms, mercy when you bleed, and a chain that actually builds (x6 in the campaign with the same bot that managed x3 before). The act transitions are clean, the filler peels away in the last seconds so the act closes on the authored stragglers, and the guardian fight has the director talking *through* it — "That flagship is my other body" followed by hunters, swarm, feint — which is exactly the "one mind, two bodies" fantasy.

**Intentional? Mostly — but the director is shouting over the authors.** Two-thirds of the sky is now his: authored formations ("Rock and Screen", "Fog Contact") are a minority of the enemies, and feint (the single heavy "coming down the middle") is 56% of campaign time. In a Raiden stage the authored set-pieces are the *music*; filler should be the rhythm section. Right now the filler can drown the set-piece (load 13 on a cap of 6 when a group lands), and the late groups of Fog Belt run 5–9 s long. Pull the filler back to ~40% of the sky and withdraw it when an authored group arrives and it will read as "the stage, plus RCK" instead of "RCK, plus a stage".

**Exciting? Yes — the arcade/phone side is now genuinely polished.** Warning 2.3 s ahead, ramped opener, clean mobile chain with the bar in view even at the boss entrance, a x9 chain whose callouts and gloats land on the beat (the gloat now cuts in at +0.02 s — that is the DDP "you lost it" slap). The one thing I'd change before Michael gets attached: in the guardian fight the voice speaks every 3–4 s (8 boss lines in 46 s). A boss that talks that much stops being menacing; rate-limit boss-fight taunts to ~1 per 8 s and let the beats (phase change, x8/x10) carry.

### Ready for Michael's hands?

**Yes.** Gates are green and stable (tsc, build, 3/3 `npm test`, validator 0/150), 0 errors / 0 freezes across arcade desktop/phone and a 12-minute campaign through the first guardian, mobile chain fixed, warning/gloat land on time, mercy and director work in campaign. Tell him three things: (1) in campaign the director's filler is ~2/3 of the sky — that is a *tuning* question for him to react to by feel, not a bug; (2) the wingman can still be lost in a boss fight when the player is at 1 hp (R3); (3) Ledger City's completion and a human's pace through Fog Belt are unverified.

### Top next items

1. **Campaign balance — authored vs filler (S2):** cap filler at ~40% of on-screen hulls, don't spawn filler while an authored group is within ~2 s of landing (or fleeing-flip the oldest filler when one arrives), cap `feint` share (56% of campaign time), then re-measure Fog Belt group times (target: within ±10% of the 200 s baseline) and Ledger City clear time with a human.
2. **Wingman boss-fight bail band (S2):** `RETURN_GRACE` 7 s blocked a bail through three hits in 1.4 s. Let a *burst of damage* (≥2 hits in 1.5 s) or hull < 0.15 override the grace (`DESPERATE_HULL` 0.08 → ~0.15 while keeping grace 7 s for the camp-lane). Success = camp-lane evade ≤ 30%, ejections 0/4 incl. the hurt run.
3. **Boss-fight chatter / stale taunts (S3):** rate-limit director boss-fight taunts (~1 per 8 s) and expire queued p0 taunts after ~4 s (they waited 7–10 s in the x9 run); also give Fog Belt/Ledger City a backdrop pass.

### Prioritized list (updated)

| # | Sev | Item | Fix |
|---|---|---|---|
| 1 | S2 | Campaign filler 58–88% of the sky, over cap when authored groups land, Fog Belt +18% | filler share cap, back-off on authored arrival, feint cap |
| 2 | S2 | Wingman ejected in boss fight (hurt run, 68.6 s) after grace blocked bailing through 3 hits | damage-burst/≥0.15 override |
| 3 | S3 | Guardian voice every 3–4 s (8 boss lines / 46 s); taunts wait 7–10 s in a x9 chain | rate-limit + expire p0 |
| 4 | S3 | Fog Belt backdrop near-empty; desktop campaign `CHAIN` tight under act text | art/HUD pass |
| 5 | S3 | Ledger City not cleared in 262 s by the bot (ground-target blind) | human check |
| 6 | — | Chain ×2.8 pay (mobile bot) — score-keyed unlocks unverified | verify |

---

## Re-play round 5: 5c415ac (superseded by round 6 above)

**Commit tested:** `5c415ac` (tip of `muse/rck-wingman-boss`, "Round 4 fixes: clock-keyed grace + ramp, dialogue queue, chain retune, base-score wave clock"; fetched Nov 28 2026 ~9:55 PM CT, nothing newer). Dev server restarted from a detached worktree at `5c415ac`.

**Gates:** `tsc --noEmit` **exit 0** · `npm run build` **exit 0** · `npm test` **exit 0 on 2nd run, exit 1 on the 1st** — see **R1** below: `validate-rck-wingman-director` is **flaky (~2%)**; it failed once inside `npm test` and once in 80 standalone runs (98 runs, 2 fails, two different assertions). Logs: `grok/playtest-logs/round5-npm-test-run1-FAIL-flaky.log` / `…run2-ok.log`.
**Runs:** the same 4 live Chromium bot runs (desktop cruise 270 s, hurt-at-1/3 265 s, camp-one-lane 265 s with invulnerability dropped at 60%, mobile 390×844 cruise 233 s), plus: stationary-survival (14 RCK-on attempts / 13 clean, 6 RCK-off, 4 "wave stepped early"), a forced chain test (x3→x10 + gloat, desktop + 390×844), a burst screenshot test, a campaign-mode smoke run (200 s), and the director sim + headless harness (exit 0). Console: **0 errors / 0 warnings / 0 JS exceptions** in every run. Logs `grok/playtest-logs/round5-*`, tools `grok/playtest-tools/browser/*round5*` (need the round-2 `common.mjs`).
**Harness note (unverified, probably mine):** with 5 Chromes in parallel one stationary run stalled at runClock 14.3 s (77 s wall, mode still `play`) and one desktop-cruise attempt hit a Playwright screenshot timeout. Neither reproduced in 23 clean serial runs and the desktop cruise re-run (270 s, 0 freezes) — I treat it as CPU starvation, not a game freeze, but I did not prove it.

### Verdicts on the 9 round-4 items

| # | Item | Verdict | Evidence (numbers) |
|---|---|---|---|
| 1 | **G1** grace keyed to `runClock`, not wave | **FIXED** | Enemy shots before 18 s: **0 in every run** — 13 clean RCK-on, 6 off, and 4 forced-step runs (score pinned to 2600 → wave 5 at t≈0; first shot 20.1 s). In r4, 2/6 RCK-on runs leaked 19–25 shots from 13 s. Natural wave steps before 18 s (waves 2–3) no longer cancel it. |
| 2 | **C1** dialogue queue — lines dropped (target 0) | **FIXED** | **0 lost of 241 requests** (96 / 25 / 53 / 67 by run; 41 + 15 + 30 + 26 = 112 were beats at priority 1). r4: 5–9% lost. 29 / 6 / 3 / 26 requests queued; queue wait p50 0.1–1.5 s, p90 ≤ 2.9 s, **max 3.9 s**. No `shed` event (queue never overflowed its 3 slots). |
| 3 | Chain window 2.5 s / step 3 | **FIXED** (numbers) | Gaps inside the window 75% / 57% / 39% / 81% (r4: 47 / 30 / 33 / 63). Chain length max **18 / 6 / 5 / 13** (r4: 8 / 3 / 4 / 12); best mult **x7 / x3 / x2 / x5** (r4: x4 / x1 / x2 / x4); median chain 1 / 2 / 1 / **5**. x3 callout 7× desktop, x5 callout **live 2×** desktop and 2× mobile, **gloat live 2×** each (135.0, 205.7 s; 96.9, 145.4 s) and landed 1–2 s after the break. **x8 and x10 callouts verified only by forcing** `chainKillScore` (count 21 → "He's getting cocky. End it." / count 27 → "x10. Nobody holds that. Nobody."); no bot got past x7. |
| 4 | Chain HUD 20 px + decay bar | **PARTIAL** — desktop **FIXED**, mobile **NOT FIXED (new regression)** | Desktop: `CHAIN x5` big, green, bar under it, nothing overlaps (`round5-desktop-01…`, `…03…`). **Mobile 390×844 (R2): the readout sits at y≈70 right under the ⛶ fullscreen button and directly above the dialogue box (y≥88)** → the first letter is clipped ("HAIN x8"), and the decay bar is covered whenever a line is up — i.e. exactly when a milestone callout fires (`round5-mobile390-01/02/03…`). |
| 5 | **G2** warning at t=16 + fire ramp 0.35→1.0 over 18–28 s | **FIXED** (one S3) | "Guns are live" staged at runClock **16.02–16.05 s** in all 13 clean RCK-on stationary runs, 18.3–18.5 s first shot (**2.3 s lead**, was 0.35 s); ramp visible (shots/5 s: 13–20 in 18–23 s; 28–42 on the pinned-wave runs). Stationary survival **median 24.2 s RCK on (22.3–25.5, n=13 clean)**, **23.4 s off (22.8–24.4, n=6)** — target ≥ 20 s met; the cliff is gone (first hit 20.7–22.7 → dead 22.3–25.5; death ~6.2 s after guns live vs 5.0 in r4). Bots: warning lead 0.56 s (cruise) / 1.85 / 1.8 / 1.8 s — **S3 R1b: the warning is a beat but waits behind a still-held line** (min hold 2.2 s), so it landed at 17.8 s on desktop; a callout at ~15.9 s would push it past 18 s. This is the same race that failed the validator once. Campaign: line at 26.4 s bot-time, first shot 28.7 → 2.3 s lead. |
| 6 | Evade 0.25 / 6 s return grace (share vs 10–15%) | **PARTIAL** | Evade share **17.4% / 12.1% / 42.3% / 14.0%** (r4: 18 / 15.7 / 29.9 / 20.1). In target on hurt and mobile, 2 pts over on cruise, **camp lane much worse** (42%, 7.9 retreats/min, min gap 4.4 s — desperate-hull bail ignores the grace — and an **ejection at 240.4 s**, boss still alive — none in the other three runs). Retreats/min 4.0 / 2.8 / 7.9 / 3.2 (r4 4.5 / 3.8 / 6.0 / 3.9); retreat median 2.1 s (3.1 s camp); "Back on the wing" shown 17/18, 9/9, 22/25, 8/8. |
| 7 | **C2** chain pay no longer drives wave clock | **FIXED** | Wave steps land on **base** score exactly (w2 at base 500; w3 ≥ 1025; w5 ≥ 2025) while paid score was 700→4190 at the same moments (cruise), 800→4960 (mobile). First boss at **50.9 / 53.4 / 74.5 / 30.4 s** (r4: 37 / 35 / 84 / 16). Boss spacing unchanged: boss end → next boss start **26.0–26.4 s** (cruise 116.8→142.8, 188.4→214.8; mobile 78.1→104.2, 133.4→159.8). No wave skips, never backward except death restart (camp 5→1 at the 246 s death). |
| 8 | Burst 3.5 s twin-spread, visible | **FIXED** (visibility) / **PARTIAL** (kill lift) | Visible: paired teardrop bolts in a fan, clearly different from the player's green bars (`round5-desktop-05-burst-twin-spread-fan.jpg`). Fire rate **4.8 vs 1.58 /s (3.0×) cruise, 4.1 vs 1.66 hurt, 6.6 vs 2.19 mobile** (camp 1.1 vs 1.37 — mostly un-targeted). Kills/s in burst vs overall: **0.40 / 0.38, 0.34 / 0.17, 0.10 / 0.14 (camp), 0.65 / 0.33**; pooled excl. camp **0.44 vs 0.29 /s (1.5×)**, pooled all 0.26 vs 0.25. 8–24 bursts per run. |
| 9 | Amber heavier sparks; N1 offset; mobile box at boss entrance | **FIXED** / **FIXED** / **PARTIAL** | Sparks amber and thicker, readable against the cyan trail (`round5-desktop-04…`). **N1** median offset **−46 / −49 / −40 / −43 px** (target ≈ −58), within 30 px of the ship 14 / 14 / 4 / 13% of formation time (r2 57–77%; r4 6–19%); in campaign 27% — no sitting on the player. Mobile box at boss entrance: the boss body is now visible below it, but the box + the chain readout stack in the top 170 px (R2). |

### Everything else the brief asked to check

- **Errors / freezes / regressions:** 0 console warnings/errors, 0 JS exceptions, 0 true freezes (bot "FREEZE" flags in the campaign run were the Stone comms briefing and a level-up card — both modal by design). Camp: 1 death + clean restart. **Regressions found: R1 flaky validator, R2 mobile chain HUD clipped, R3 camp-lane wingman ejection/42% evade, R4 chain-paid score inflation (below).**
- **Score inflation:** paid ÷ base **×2.06 desktop, ×1.91 mobile** (r4: 1.30 / 1.29); final scores 40 910 / 29 915 (r4: 23 965 / 21 915). Nothing breaks (no NaN, no overflow), and the wave clock no longer follows it, so it is purely a leaderboard/feel matter — but any score-keyed unlock, rank or XP threshold now moves ~2× faster for a good player (**unverified**; I only saw the HUD rank tick and the level-up cards, both normal).
- **Boss fights:** boss-1 took 66 / 197 / >172 (died) / 48 s across the bots (r4: 93 / 120 / 33 / 71). The hurt and camp bots fly badly by design, so I'd watch a human before calling it a problem, but camp (r4: 33 s, r5: unfinished after 172 s with the wingman evading 42% of the time) is the one swing worth a human look.
- **Campaign mode (light smoke, `?` no params → map → BEGIN DEFENSE):** reachable. 200 s, **0 errors, 0 warnings, no freeze**. Opens with a Stone comms briefing (SKIP works), act starts at "wave 2 — Orbital Approach", wingman present and talking ("On your wing…", "Guns are live" **2.3 s before the first shot**, so grace + warning + ramp work in campaign too), whales from 35 s. **Director not wired, as expected:** strategy stays `probe` the whole 200 s (0 decisions) — no taunts, no mercy, no feint. Pace is slow (wave 3 at 157 s, 7.2 kills/min, best chain x2). `round5-campaign-01…`, `…02…`.

### Expert feel verdict (Raiden / DoDonPachi / Ikaruga hat on)

**The opening is now correct.** Eighteen quiet seconds, a call at 16, a 10-second spool to full fire: that is what a stage-1 intro should be — the player learns the ship before the guns learn the player, and the first death arrives with the warning already in their ears. The 2.3 s lead is the right length; keep it.
**The wingman is a partner now.** He sits off the wing (−40…−49 px), bails shorter (2.1 s) and less often (2.8–4 /min in normal play), comes back with a loud, readable twin-fan and a line. The burst reads as an *event*. Kill rate is 1.5× only in the burst windows, which is the right size for a help-not-carry wingman.
**The chain finally plays like a chain.** Median chain 5 on the fast mobile bot, x5 reachable in ~2 minutes, x7 at 18 kills, callouts and the gloat land. Two cautions from a score-attack eye: (1) the gloat arrives 1–2 s *after* the break — in DDP the loss is felt instantly, so queue it ahead of a held taunt (priority 2 / may cut a hold); (2) ×2 average pay means the multiplier is now doing more than the base score — fine for a scoring game, but then print it: a tiny `+N` score pop and a rank/bonus line at the end will make people play for it. x8/x10 are real endgame (27 kills) — I never saw a bot get there, which is the right rarity.
**What spoils it for a first-time player is the phone.** The chain readout hides under the fullscreen button and the dialogue box on 390×844 — the platform Michael told us to protect — and it does so at the exact moment the game says "x5!". Fix that and the batch is done.
**What I'd still push on the whole game:** the campaign has none of this yet (no director, slow pace) — which is the real "feel gap" a player will notice going from `?flight` to the map; and the camp-lane boss fight (wingman 42% evade, one ejection at 240 s, boss unfinished in 172 s) says a player who parks under fire gets no help.

### Ready for Michael's hands?

**Yes — for a play session on the arcade/flight route, desktop and phone.** It is stable (tsc, build, 0 errors / 0 freezes across 5 live runs + campaign), all five feel items are in and measurable, and the opening/chain/wingman now feel like the design. **Two caveats he should hear:** (a) on a phone the CHAIN readout is clipped/hidden behind the dialogue box — tell him before he judges the chain on mobile; (b) `npm test` is flaky ~2% (a red run doesn't necessarily mean a real regression — re-run). The director in campaign is the open item he already knows about.

### Top 3 for the next pass

1. **Mobile chain HUD (R2, S2):** move `CHAIN xN` + bar clear of the ⛶ button and out from under the dialogue box (e.g. right of ⛶ at x≥44, or below the box at y≈172 on `w<560`, or put it center-top under the wave label), and re-shoot 390×844 at x3/x5/x8/x10. Same pass: let the gloat (and the "Guns are live" warning) **cut** a held line instead of waiting out the 2.2 s min-hold (fixes the 0.56 s warning lead, the 1–2 s late gloat, and the validator's second flake).
2. **Campaign: wire the director (RCK in everything, arcade and campaign — Michael's call)** — then re-run this exact suite on the campaign route. Right now the campaign is the slow, silent version of the game: `probe` for 200 s, 7 kills/min, wave 3 at 157 s, no taunts, no mercy.
3. **Make the referee deterministic (R1, S2) and tame the camp-lane wingman (R3, S2):** seed `Math.random` (or inject an RNG) in `validate-rck-wingman-director.mjs` — the wave-1 "paid score alone" check can be tripped when the sim wingman earns ≥500 *base* in 5 s, and the warning check races the dialogue hold; and for a player who parks under fire, cap the desperate-hull bail loop (min gap 4.4 s, 42% evade, first ejection at 240 s) — e.g. `DESPERATE_HULL` 0.12 → 0.08 or a 3 s floor between any two bails.

### Prioritized list (updated)

| # | Sev | Item | Fix |
|---|---|---|---|
| 1 | S2 | R2 mobile CHAIN readout clipped by ⛶ + hidden by dialogue box | reposition for `w<560` (see Top-3 #1) |
| 2 | S2 | Campaign has no director (strategy `probe` forever), slow pace | wire director (RCK in everything, arcade and campaign — Michael's call) |
| 3 | S2 | R1 `npm test` flaky ~2% (`validate-rck-wingman-director`: "paid score alone…", "Guns are live… never reached the stage") | seed RNG; give the warning beat a hold-cut |
| 4 | S2 | R3 camp-lane wingman: 42% evade, 7.9 retreats/min, ejected at 240 s | desperate-hull floor / min bail gap |
| 5 | S3 | R1b warning lead as short as 0.56 s when another beat is on stage | priority-2 warning cuts the hold |
| 6 | S3 | Gloat lands 1–2 s after the break | same hold-cut for the gloat |
| 7 | S3 | R4 ×2 pay inflation (score 41 k) — check any score-keyed unlock/rank thresholds | verify; print the multiplier/bonus at the end |
| 8 | S3 | Cruise evade 17.4% (2 pts over target) | `EVADE_BELOW` 0.22 or `RETURN_GRACE` 7 s |
| 9 | S3 | Burst kill lift only 1.5× outside camp | leave — right size for a wingman |

---

## Re-play round 4: feel batch a7739cc (superseded by round 5 above)

**Commit tested:** `a7739cc` (tip of `muse/rck-wingman-boss`, fetched Nov 28 2026 ~8:50 PM CT; nothing newer). Dev server restarted from a detached worktree at `a7739cc`.
**`npm test`:** exit **0**, and it **now runs `validate-rck-wingman-director`** (chained into `package.json`). No package-lock churn kept.
**Runs:** the same four live Chromium bot runs (desktop cruise 270 s, hurt-at-1/3 270 s, camp-one-lane 270 s with invulnerability dropped at 60%, mobile 390×844 cruise 200 s) plus the director sim and a new **stationary-survival test** (no input, no invulnerability, 6 runs RCK on, 6 off). Console: **0 errors, 0 warnings, 0 freezes** in all four. The camp run died 5×, restarted 4× cleanly. Stepped wave clock: no skips, never backward except death-restart. Logs: `grok/playtest-logs/round4-*`; tools: `grok/playtest-tools/browser/{bot-round4,analyze-round4,stationary}.mjs` (need the round-2 `common.mjs` next to them).
**Not covered:** campaign mode (Michael's "director runs campaign" seam is still open at a7739cc — bots only fly `?flight`).

### Verdicts in one table

| Change | Verdict | One line |
|---|---|---|
| Wave-1 grace (18 s) | **PARTIAL** | Zero enemy fire during grace *when wave stays 1*, stationary survival ≥ 20 s met — but the grace is cancelled by the wave counter, and the end is a cliff. |
| Wingman evade rework | **PARTIAL → mostly landed** | N1 (sitting on the player) **FIXED**; repair/grace/comeback line/sparks all work. Evade share is 16–30%, above the 10–15% target; burst fires at 2.2× but doesn't visibly kill more. |
| Chain multiplier | **NOT LANDING YET** | Works mechanically, but x5+ was never reached in 800 s of bot play, so 3 of 4 callouts and the gloat never fired; HUD readout is an 11 px text; pending dialogue slot eats callouts. |

### 1. Wave-1 grace (18 s no fire, then "Guns are live")

Stationary player, no input, no invulnerability (`stationary.mjs`, `round4-stationary-grace.json`). `runClock` = in-run play seconds.

| | RCK on (6 runs) | RCK off (6 runs) |
|---|---|---|
| Death at runClock | 17.5 / 20.4 / 23.0 / 23.1 / 23.4 / 23.5 — **median 23.05 s** | median **22.4 s** (21.6–23.0) |
| First hostile shot | 18.35–18.5 in 4 runs; **13.3 and 15.2** in 2 runs | 18.3–18.5 in all 6 |
| Enemy shots fired before 18 s | **0** in 4 runs; **25 and 19** in the 2 where wave became 2 | 0 in all 6 |
| "Guns are live" line | played at 18.05 in 4 runs; **never played in the 2 early ones** | n/a (RCK off) |
| Hits (3 hp) | 3 hits spread over 1.1–2.3 s; first hit 21.4–22.0 (4 normal runs), dead 23.0–23.5 | same shape |

Bot runs agree: first hostile shot at runClock 14.4 / 13.3 / 16.5 / 6.0 s in cruise / hurt / camp / mobile — i.e. grace ended early in all four (waves 1→2 at 15.0 / 13.8 / 16.9 / 6.4 s). Where wave 1 survived to 18 s (camp restarts) the line played at 190.6 s and 237.0 s (4.5 s each).

**Findings**
- **G1 (S1) The grace is tied to `wave === 1`, not to the clock.** `enemyFire` bails only `if (this.wave === 1 && this.runClock < OPENING_GRACE_SECONDS)`. A wingman that scores 500 points in the first 13–16 s (stationary player, RCK on!) flips the wave to 2 and the guns go live *silently*, 3–5 s early; the "Guns are live" call is gated on `wave === 1` too, so it never plays. Good players (my bots) lose the grace in every run. Fix: key both on `runClock` only; if the wave steps early, keep the grace running or at least play the line when fire actually starts.
- **G2 (S2) Cliff, not a ramp.** At 18 s *everything* opens at once: first hit 3–3.5 s later, dead ~1.5–2.3 s after that. The first death is "earned" only if the player knew it was coming — the call plays at 18.05 s and the first bullet at 18.4 s, **0.35 s apart**, so the warning is not actionable (and in 2 of 6 RCK-on runs it never played).
- Survival target: **met** (median 23 s RCK on, 22.4 s off; 20 s+ in 5 of 6 on-runs; the 17.5 s run is G1).

**Feel verdict (vertical-shooter view).** The *idea* is right — Raiden / DDP give ~8–12 s of sparse stage-1 fire, never zero — and 18 s of nothing is generous enough that a stationary newbie lives to ~23 s. But a silent→fully-live switch is the arcade-bullet-hell anti-pattern: the first volley should be *readable*. Tune: (a) **time-key the grace** (G1); (b) **ramp** — scale enemy fire rate/volley count 0.35→1.0 over 18→28 s instead of a switch (or keep 18 s, then first 6 s at half rate); (c) put the "Guns are live" call **2 s before** the guns go live (t=16) with a brief HUD flash, not at t=18.05; (d) consider shortening to 12–14 s once (a)–(c) exist — 18 s with a stationary-proof ramp is more than a real player needs.

### 2. Wingman evade rework

| Metric (run) | cruise | hurt (1/3) | camp lane | mobile |
|---|---|---|---|---|
| Evade share of alive time (target 10–15%) | **18.0%** | **15.7%** | **29.9%** | **20.1%** |
| Retreats (per min) | 20 (4.5) | 17 (3.8) | 27 (6.0) | 13 (3.9) |
| Retreat duration median / p90 | 2.1 / 3.1 s | 2.1 / 3.4 s | 3.1 / 3.5 s | 2.6 / 4.2 s |
| Gap between retreats median / **min** | 6.6 / **6.1 s** | 12.1 / 6.0 s | 5.6 / 4.4 s | 9.2 / 6.1 s |
| "Back on the wing" shown / returns | 19 / 20 | 16 / 17 | 24 / 27 | 12 / 12 |
| Comeback bursts | 19 | 16 | 25 | 12 |
| Burst fire rate vs normal | 3.4 vs 1.56 /s (**2.2×**) | 3.5 vs 1.53 (2.3×) | 0.4 vs 0.79 (0.5×, few targets in lane) | 4.3 vs 1.91 (2.3×) |
| Kills/s in burst vs overall | 0.48 vs 0.33 | 0.17 vs 0.23 | 0.30 vs 0.25 | 0.43 vs 0.43 |
| Overall wingman bolts/s | 1.9 | 1.8 | 0.7 | 2.3 |
| N1 formation offset median (target ≈ −58 px) | **−46 px** | −45 px | −42 px | −40 px |
| N1 within 30 px: formation-only / all alive | **19% / 11%** (was 69–77%) | 17% / 10% | 6% / 9% | 14% / 11% |
| Ejected | never | never | never | never |

- **N1 is FIXED.** Round 2: he sat within 30 px of the ship 57–77% of formation time; now 6–19%. Median offset −40…−46 px (a wing, not a passenger; still ~12–18 px closer than the −58 target).
- **4 s no-bail grace works:** the minimum gap between retreats is 6.0–6.1 s (4 s grace + ~2.1 s retreat), 4.4 s only in the camp lane (where he is shot constantly). No retreat loop.
- **Repair > 2× faster works:** median retreat 2.1 s. Comeback line plays on 12 of 12 – 24 of 27 returns (the misses are G3 below).
- **Sparks:** visible (small cyan debris trailing from the limping ship) but subtle — `round4-desktop-02-wingman-evade-sparks-w5.jpg`. A dim "he's hurt" tell; won't be missed by someone watching the wingman, will by someone watching the lane.
- **Evade share above target:** 15.7% only in the hurt run; 18–20% in cruise/mobile and ~30% in the camp lane. Faster repair made each retreat shorter, but **retreat frequency rose** (3.8–6 /min) — he bails as often as ever, just for shorter. 
- **Burst:** fires and doubles the rate (2.2–2.3× in three runs), but **kills/s in burst windows are not meaningfully higher** (+45% cruise, −26% hurt, +20% camp, 0% mobile; 12–25 bursts each, small samples). A burst is 2.5 s every ~7 s, so he is in "burst" for ~18–23% of his alive time in cruise — a duty cycle, not a moment.

**Feel verdict.** The retreat→heal→"Back on the wing"→double-fire loop is the right rhythm and the wingman now feels like a *partner* who comes back loud. What doesn't land: the comeback burst is invisible (just more of the same bolt) and he retreats too often for it to be an event. Tune: (a) **cut retreat frequency** — `EVADE_BELOW` hull 0.30→0.25 and `RETURN_GRACE` 4→6 s should bring evade share to ~11–14% (retreats ≈ 3/min); (b) make the burst a *moment*: 2.5→3.5 s but at ×1.5 rate, or 2 spread bolts + a muzzle flash / "RCK" tag pulse on the ship, so it visibly clears a lane; (c) keep `REPAIR_RATE` 0.16 (retreats are now ~2 s — shorter than that reads as flicker); (d) sparks: raise count/brightness ~1.5× and tint amber so they read against the cyan trail; (e) camp-lane evade (30%) is a lane-pressure artefact: when the *player* sits under fire he is shot too — fine, but check that he doesn't retreat out of the very lane the player holds.

### 3. Chain multiplier (1.5 s window, +1 per 4 chained kills, cap x10)

| Metric | cruise | hurt | camp | mobile |
|---|---|---|---|---|
| Kills (per min) | 88 (19.6) | 62 (13.8) | 68 (15.1) | 87 (26.1) |
| Gap between kills p10 / **p50** / p75 / p90 | 0.21 / **1.68** / 3.25 / 5.98 s | 0.32 / **2.9** / 5.3 / 10 s | 0.33 / **2.3** / 4.5 / 9.7 s | 0.26 / **1.05** / 2.4 / 4.8 s |
| Gaps inside the 1.5 s window | 47% | 30% | 33% | 63% |
| Chain length (kills) median / p90 / **max** | 1 / 3 / **8** | 1 / 2 / 3 | 1 / 3 / 4 | 1 / 5 / **12** |
| Best multiplier | **x4** | x1 | x2 | **x4** |
| Chains ≥ 4 kills | 5 | 0 | 1 | 8 |
| Reached x5 / x8 / x10? | no / no / no | no | no | no |
| Avg pay multiplier (paid ÷ base) | **×1.30** | ×1.00 | ×1.06 | ×1.29 |
| Callouts heard | x3 ×2 (226.6, 237.3 s; 4.5 and 3.4 s on screen) | none | none | x3 ×1 shown (173.2 s, 2.9 s) — **1 lost** |
| x5 / x8 / x10 callouts, gloat (x5+ break) | **never fired** | never | never | never |
| Final score | 23 965 | 8 840 | 280 (died) | 21 915 |

- **Visible on screen?** Yes but weak: `SCORE 14515  CHAIN x3` in ~11 px next to the score at top-left, no decay bar, no pop. Desktop `round4-desktop-01-chain-x3-hud-and-callout-w9.jpg`; mobile `round4-mobile390-01-chain-x3-hud-and-callout.jpg` — readable when you look for it, invisible in play. On mobile the dialogue box now sits **below** STAR MAP / fullscreen / pause (round-2 clip: **FIXED**) — remaining nit: at boss entrance it covers the top ~30 px of the boss approach (`round4-mobile390-02-boss-entrance-box-covers-boss-top-w5.jpg`).
- **Callout timing / collisions:** the x3 line was shown instantly or deferred ≤ 2.2 s behind another wingman line. **C1 (S2): one pending slot per speaker means a later line overwrites an earlier pending one.** Lines requested but never shown as their own span: cruise 5 of 80 (4 boss taunts, 1 "Back on the wing"), hurt 1 of 38, camp 3 of 75 ("Guns are live" among them!), mobile 6 of 65 — including the **x3 callout at 164.35 s (overwritten by "Back on the wing" at 166.07 s)**. 5–9% of all lines vanish, and chain milestones (the point of the feature) are as vulnerable as taunts. Never two speakers simultaneously overlapping beyond the 2-line box; no line clipped mid-display (min span 2.21 s).
- **Score inflation:** nothing broke (no NaN, no cap trouble, scores 8.8–24 k). But **C2 (S2): chain-paid score feeds the wave clock**, so a hot player ramps faster: waves 1→5 in 15–37 s, and on the mobile run the first boss started at **16 s**. Stepped clock itself is correct (first step instant, then +1 / 6 s; **no skips**, never backward other than death-restart).
- **Boss spacing:** boss ends → next boss ~26 s later (6-s steps: waves 6–8 and 10–12 last 6 s each). Cruise bosses at 37 / 157 / 248 s; mobile 16 / 114 / 183 s. Waves 6–8 / 10–12 are transit — a heavy opener (whale) has 6 s to land; whales were 16 (cruise) / 13 (mobile), first at 19.6–19.8 s, 0–1 in waves ≤ 4.

**Feel verdict.** In DoDonPachi / Ikaruga the chain is the game: the meter is on-screen, big, and *feeds* the player — the window is long relative to enemy density because the screen is full. Here density is 5–8 enemies and kill gaps are 1–3 s (median 1.7 s desktop), so a 1.5 s window breaks on every other kill: median chain = 1 kill, x3 needs 8 consecutive in-window kills, x5 needs 16, and a human player will see one callout per run, if that. The mechanic is correct; the numbers are tuned for a screen this game doesn't have. Tune: (a) **window 1.5 → 2.5 s** (covers p75 on cruise, ~85% of gaps) — or scale it with live enemy count; (b) **step 4 → 3 kills** (x3 at 6, x5 at 12, x8 at 21, x10 at 27); (c) **HUD:** 20–22 px multiplier with a draining 2.5 s bar under the score and a +1 flash — the bar is what makes players *play for* the chain; (d) **dialogue priority:** FIFO queue (depth 2) with chain callouts and the gloat above taunts, or make the pending slot "replace only if lower priority"; (e) decouple the wave clock from chain-paid score (use base score or time) so chaining doesn't pull bosses forward; (f) force-test x5/x8/x10 and the gloat after retuning — they have **never fired in a live run** (unverified: do callout lines + gloat fit the box).

### Updated prioritized list for Remy

| # | Sev | Item | Fix |
|---|---|---|---|
| 1 | **S1** | G1: grace cancelled by wave step; "Guns are live" lost | key grace + line on `runClock` only |
| 2 | **S2** | C1: dialogue pending slot overwrites (5–9% of lines incl. x3 callout, "Guns are live", "Back on the wing") | FIFO depth 2 / priority; chain + gloat + guns-live outrank taunts |
| 3 | **S2** | Chain unreachable at current density; x5/x8/x10 + gloat never exercised | window 2.5 s, step 3, then live-verify the callouts |
| 4 | **S2** | Chain HUD is an 11 px text | big multiplier + decay bar + flash |
| 5 | **S2** | G2: guns-live cliff (3 hits in ~2 s; 0.35 s warning) | 10-s fire ramp, call 2 s early |
| 6 | **S2** | Evade share 16–30% vs 10–15% (frequency, not duration) | `EVADE_BELOW` 0.25, `RETURN_GRACE` 6 s |
| 7 | S2 | C2: chain-paid score drives wave clock (boss at 16 s on mobile) | wave clock from base score/time |
| 8 | S2 | Burst invisible, no measurable kill lift | 3.5 s, spread/flash/tag pulse |
| 9 | S3 | Sparks subtle; mobile box covers boss top at entrance | ×1.5 count/brightness; hold box lower during boss entrance |
| 10 | — | Campaign mode untested (director seam open) | Michael's call — separate pass |

**Ready for Michael's hands?** **Yes to play it, not yet to judge it.** It's stable (0 errors, 0 freezes, clean restarts, `npm test` exit 0 with the RCK validator in the chain) and N1/repair/grace-length are fixed. But items 1–4 above all concern what Michael will *see first* — a silent early grace end, a chain he'll never see past x3, and a callout that can get eaten. Items 1, 2 and 4 are small; I'd land them (plus the window/step retune) before he scores himself against it.

---

## Re-play round 2 — tested `3147db7` (Remy's round-1 fixes) (superseded by round 4 above)

**Commit tested:** `3147db7` (tip of `muse/rck-wingman-boss`; `96bed71` fixes + packet note). Fetched at 2:12 PM CT; nothing newer.
**What was run:** the same 4 live Chromium bot runs (desktop cruise 270 s, hurt hp-pinned-1/3 270 s, camp one lane 270 s with invulnerability dropped at 60%, mobile 390×844 cruise 200 s; test-only invulnerability injected page-side, not a branch change), `director-sim.mjs`, `harness-play.mjs` (6 runs), and a new RCK-on/off stationary-player comparison. Logs: `grok/playtest-logs/round2-*`; screenshots: `grok/playtest-shots/round2-*`.
**`npm test`:** exit **0** — but it **still does not run `validate-rck-wingman-director.mjs`** (`package.json` has no reference; the validator passes when run by hand: "56 decisions … heavy flew"). Console: 0 errors, 0 warnings in all runs; no freezes (detector never fired); 10 deaths + 9 restarts in the camp run all came back clean.

### Verdicts on the round-1 prioritized list

| # | Item | Verdict | Evidence |
|---|---|---|---|
| 1 | Mercy never fires on the default ship | **FIXED** (default 3-hp hull) | `MERCY_HULL = 1/3`, `RckDirector.ts` (fix commit). LIVE hurt run: mercy for **269.3 s of 270 s**, "You're flying hurt…" shown. Harness hurt1 (waves 3 and 6): mercy 90/90 s. Camp run: mercy 4.3 s when the player really dropped to 1 hp. Caveat: 2-hp hulls (xrpl_striker: 1.0 → 0.5 → dead) still never reach 1/3. |
| 2 | Dialogue box covers HUD / boss bar | **PARTIAL** | Box now at y = 60. **Desktop 1280×800: FIXED** — clear of score, bars, wave label, boss name and boss bar (`round2-desktop-01…`). **Mobile 390×844: HUD text, bars and boss bar are clear, but the DOM buttons STAR MAP (top-right) and fullscreen (top-left) sit on the box's first line and hide words** ("K · BOSS", "Everything" behind STAR MAP; `round2-mobile390-02…`). The box is up to 4 lines tall when both speakers talk (it also covers the entry strip y 60–140; both voices simultaneously: 38 s and 43 s of a 90-s harness run). |
| 3 | Wingman dies in the first boss / never heals | **FIXED** (survival) / new issues below | Healing works: "Back on the wing" played 3 / 5 / 10 / 5 times (cruise / hurt / camp / mobile). First ejection now: cruise **257 s** (4th boss), mobile 148.6 s, hurt and camp **never** (round 1: 36–72 s, first boss, every run). Harness: wingman alive the whole 120 s in 2 of 4 cruise runs. But see N1 (stacks on the player) and N2 (spends 25–53% of his life in evade). |
| 4 | Boss fights undirected / boss voice silent | **PARTIAL** | Voice **FIXED**: 13 / 7 / 32 / 14 boss-voice lines per run, entrance + halfway ("You face my flagship now…", "You fly better angry. So do I.") at 4.5 s each. Reinforcements **NOT FIXED**: `bossPressure` still uses `selectEnemyKey(... Math.random())` (`Game2A.ts:2470-2476`), and every whale in the hurt run (7) came from boss-fight pressure, not RCK. |
| 5 | Waves skip after the boss | **NOT FIXED — worse** | `wave = 1 + floor(score/500)` unchanged (`Game2A.ts:1907`). Cruise: 5→8, 9→16, 16→20; hurt: 5→11, 11→17; mobile: 5→9, 9→13, 13→16. All four bosses (gary_fog, regulatory_behemoth, clarity_destroyer, final_clarity) arrive within 168–250 s; waves 6/7, 10–15, 17–19 are never played. |
| 6 | Heavy unreliable | **PARTIAL** | Code: press now keeps the opener; mercy removes heavies. Harness (wave pinned, 120 s): wave 3 **1 whale at 22.5 s** (round 1: 2, first at 97.7 s); wave 4 **7** (was 2); wave 6 10 (was 13); wave 10 **1** (was 2, press 97.8 s). Director sim wave 3 cruising: 11 whales in 40 decisions (was 10). **Live, early game not improved:** desktop cruise 0 whales in waves 1–4 (first at 37 s in boss 1; waves 3 and 4 lasted 4 s and 10 s); camp 0 whales until 165 s; mobile 1 whale (13 s, wave 4). The opener fires only once per wave, and with the score-driven wave clock (item 5) a wave can be over before the sky clears. |
| 7 | Director lines false / too fast | **PARTIAL** | "A swarm for a steady hand" now stays ≥ 2.2 s (min on-screen 2.2 s; round 1: 0.5 s) — **FIXED**. Hunt taunts shown live ("You're cruising. That ends…", "Too comfortable…") — **FIXED**. **Still NOT FIXED:** "One heavy thing, coming down the middle" is said at wave 1–2 with no heavy unlocked (camp run: waves 1, 1, 2, 3, 1; `strategyFor` still returns `feint` at `decisions % 7 == 6` with no heavy in `available`; sim wave 1 #6, #13, #20…). |
| 8 | `npm test` missing the new validator | **NOT FIXED** | `grep rck-wingman package.json` → 0 matches; `npm test` exit 0 runs 65 validators and none is ours. |
| 9 | Mercy still sends the heavy | **FIXED** | Heavies are filtered out of the pool under mercy (`pickable`, `due` gated). Director sim hull 0.2, wave 3: 40 decisions = 30 regulator / 10 fog / **0 whale** (was 5 whale). Harness hurt1: 0 whales in 90 s at wave 3 and wave 6. Live hurt run: all 7 whales were boss-fight pressure. |
| 10 | Director off in campaign | **NOT FIXED** (unchanged; `Game2A.ts` update split untouched). Not run live. Still needs Michael's call. |
| 11 | Wingman targeting / cover lane-hopping | **PARTIAL + regression** | Targeting: he now slides toward his target's column (80 px leash). Harness fire rate 3.24 / 1.88 / 2.12 / 2.35 shots/s while alive (round 1: 1.09–2.84) — better — but 0.46 shots/s in the camp run (53% of his time in evade). **Regression N1.** Cover mode still lane-hops (cover = 35–38% of alive samples). |
| 12 | Small items | **NOT FIXED** (unchanged) | Wave counter backwards: 3 flips in the camp run (`Game2A.ts:1977` + `:1907`). `D` double-binding and `event.key` unchanged (`Input.ts:140-153`), no blur handler. Seam not seen in this round's screenshots (not re-verified). |

### New findings in round 2

| # | Severity | What | Evidence / repro | Where |
|---|---|---|---|---|
| N1 | **S2 — regression** | The "step toward the target's column" leash drags the wingman onto the player's own ship. In formation his median x-offset from the player is **−2 px** (live cruise) and −5 px (mobile); round 1 was −52 px. Share of formation samples within 30 px of the player: 69% / 77% / 57% / 77% (round 1: 38% / 13% / 15% / 8%). So he is stacked on the player and fires down the player's own lane, duplicating shots instead of covering the flank. `round2-desktop-02…` shows him beside/under the player at wave 1. | `WingmanPilot.ts` target-leash block: `anchorX += clamp(target.x - anchorX, ±TARGET_LEASH)` — the leash (80) is bigger than the formation offset (58), so it crosses the player. Fix: keep him ≥ ~40 px from the player's x (clamp the slide to stay on his side), or make the leash target an x on the wing side only. | A7 follow-up |
| N2 | S2 | Wingman now spends a lot of life in evade: 25% (cruise), 31% (hurt), 53% (camp), 34% (mobile) of alive samples, and 28 evade entries in the camp run. In evade he still fires but at 0.46 shots/s overall in the camp run. The 0.55 return line plus cover-mode hull trading means he cycles cover → evade → cover. Judge by feel; may be fine as "wounded wingman" if cover hits are cut. | Live logs `round2-compare.txt` | `WingmanPilot.ts` EVADE_BELOW/UNTIL, REPAIR_RATE 0.07 |
| N3 | S2 (pre-existing, measured) | **Wave 1 is lethal for a stationary player: ~6 s with RCK off, ~8.4 s with RCK on** (4 runs each, 1280×800, no wingman help beyond that). RCK is not the cause — it adds ~2.5 s — but a first-time player who does not move dies in under 10 s; the earlier desktop pass saw the same (8–20 s). Camp run: 10 deaths, all within ~7–10 s of restart on wave 1. | `grok/playtest-tools/browser/camp-rck-on-off.mjs` | Balance, not RCK; Michael's call |
| N4 | S3 | Several boss pressure whales (7 of 7 in the hurt run) arrive during boss fights while mercy is on: mercy does not cover `bossPressure`, so "mercy" can still send a whale at a player on 1 hp during a boss fight. | live hurt run: whales at 65–127 s inside gary_fog | `Game2A.ts:2470-2476` |
| N5 | S3 | The wave counter and the score-driven wave clock make `openedWave` (heavy opener) re-arm on each wave change, so a jump 9→16 triggers one opener, not seven; with the skip in item 5 the heavy gets *fewer* openers than a continuous run would. | consistent with item 5/6 | `RckDirector.ts` `openedWave` |

### Answers to the specific questions
- **Mercy at low hull:** fires (live and harness); sends no heavies from the director. Not covered: boss-fight reinforcements (N4).
- **Whale Scout early:** better in the harness (wave 3 first at 22.5 s vs 97.7 s; wave 4 seven vs two), **not better live** — 0 whales before wave 5 in desktop cruise and camp, 1 in mobile; hurt run correctly 0 under mercy. The blocker is the score-based wave clock (items 5 and 6), not the director's scheduling.
- **Wingman survival/healing:** fixed — he lives through 1–4 bosses, heals to 55%, speaks "Back on the wing". Cost: he stacks on the player (N1) and is in evade a quarter to half of the time (N2).
- **Dialogue box:** desktop clean including over the boss bar; mobile clears the HUD stack but is overlapped by the STAR MAP and fullscreen buttons.
- **Wave skipping:** not fixed, now a bigger problem because the director's boss voice and wave rails depend on it.
- **`npm test`:** exit 0; does **not** run `validate-rck-wingman-director.mjs`.

### Updated prioritized list for Remy (after round 2)
1. **Wave skipping after bosses** (item 5): make the wave clock not advance on boss-fight score (or hold wave while a boss is up and clamp the post-boss wave), so waves 6+ are played and the heavy opener fires in each. `Game2A.ts:1907`.
2. **Add `node scripts/validate-rck-wingman-director.mjs` to `npm test`** (item 8). One-line change.
3. **Wingman stacks on the player** (N1): keep the leash on his own side of the player; re-check fire rate afterwards.
4. **Dialogue box vs STAR MAP / fullscreen buttons on mobile** (item 2): shift the box below y ≈ 80 on narrow viewports, or give it a left/right inset that clears the buttons.
5. **Wave-1 "One heavy thing…" line** (item 7): only feint/announce the heavy when a heavy is unlocked; otherwise fall back to hunt.
6. **Boss-fight reinforcements through the director** (item 4, N4), including mercy.
7. **Early heavy**: verify after #1 that wave 3–4 get a whale within ~15 s (item 6); a per-wave opener that is blocked by a full sky should keep trying (screen-and-clear) rather than expiring with the wave.
8. Mercy for 2-hp hulls (≥ 0.5), wave counter going backwards (`Game2A.ts:1977`), key blur/`D`/AZERTY, campaign decision (item 10), wave-1 lethality (N3, Michael's call).

### Ready for Michael's hands?
**Not yet.** It runs clean (no errors, freezes, or soft-locks across ~10 boss/restart cycles), mercy, heavy-under-mercy, wingman healing, hunt/boss voice and the desktop dialogue box are fixed. What blocks: (1) the wave skip means a player sees waves 1–5 and then bosses back-to-back, which defeats the director's rails and the heavy; (2) the wingman sits on the player's ship; (3) the dialogue box is clipped by buttons on a phone — Michael plays on mobile; (4) the new validator is still outside `npm test`; (5) the false wave-1 heavy line. Items 1–5 are all small, local changes.

---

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
