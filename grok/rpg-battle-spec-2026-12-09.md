# On-foot RPG battle spec — boarded warship decks first (783608c)

**Decision (Michael, 2026-12-09):** on-foot interiors, starting with the boarded warship decks on `muse/rck-empty-mothership` @ `783608c` and later buildings, become a **Final Fantasy VII-style RPG** (not Tactics):
- You walk, and random battles start from enemies you never saw.
- Bosses are visible, standing with guards.
- The battle is a menu battle with live-filling turn bars, like FF7's ATB.
- XP, levels, items and chests.
- On-foot progression is **separate from flight**. Flight stays as it is, and on-foot levels and items don't touch the ship.
- The party is **the pilot and RCK**. RCK is in everything and has his own moves.
- Narrow-victory doctrine: barely making it, possible but not easy, scarce healing, no undying HP, and RCK helps but never wins it for the player.
- Boss entrances reuse the talk-scene system: the boss's aside to the player first, then the heroes' exchange, voice-only with faces.

Earlier canon this builds on: `docs/deck-plan-draft-2026-12-05.md` (approved: FF7/8 scene battles, random encounters with per-deck tables, staged bosses, levels 1→99, boss level checks ~5 / ~12 / ~20) and design-doc entry 40 (the interior's future is an RPG; the vessel starts empty and big). Author: Grok. For Remy to implement. Nothing committed to `muse/*`, `astra/*` or `main`; no Vercel changes.

## 0. What exists to plug into (783608c)

| Area | Where | What matters for the RPG |
|---|---|---|
| Deck scene | `src/game/definitive/BoardingScene.ts` | Peaceful walk: floor-drag / WASD, 4.2 m/s (`:795`). Per-deck room id `vesselRoomId`, `deckIndex`. Rooms are built per deck at `deck*DECK_LEVEL` (`:462`, `DECK_LEVEL = 6` in `DeckPlans.ts:18`). Test-slot dataset hooks on `.boarding-ui` (`:1226+`). |
| Deck plans | `src/game/definitive/DeckPlans.ts` | Three decks. Deck 1: hangar, security, atrium, engineering, shield cache, command, core (Warden), elevator lobby. Deck 2: mess, brig (Chief Jailer), crew atrium, med bay, quarters, armory, RCK core, lobby. Deck 3: chart, bridge (Captain), ready room, lobby. Lobby ids in `ELEVATOR_ROOM_IDS` (`:20`). |
| Scene hosting | `src/game/definitive/MeshRuntime.ts`, `SceneController.ts` | `controller.change()` swaps scenes. `frame()` caps dt at **0.05 s** (`SceneController.ts:58`). **Known S1:** campaign `showBoarding` fails with "The saved route changed while the bridge was loading" (see findings "Part two deck level (783608c)"). The RPG cannot be reached by the campaign until that is fixed. `?review=walkthrough` works. |
| Elevator | `rideToDeck` (`BoardingScene.ts:829-845`) and `grok/elevator-animation-spec-2026-12-09.md` | Ride phases `closing → sealed → moving → arriving → opening → done`. **No encounters in the car**: the step counter is frozen while a ride is active. |
| Save | `src/game/definitive/CampaignSave.ts` | `DefinitiveSave` (`:13-33`): `revision`, `credits`, `inventory`, `quests`, `heroUpgrades`, `fighterUpgrades`… Stored under `coded-xrp-definitive-v1:<slot>` (`:6`, `:103`). `test:` slots are isolated (`:104`). The RPG gets its **own key** (section 8). |
| Voice / talk scenes | `Game2A.ts` talk scene (`openTalkScene` 2306, `advanceTalkScene` 2317, `updateTalkScene` 2339), `content/BossBanter.ts` (`BanterLine`, `BOSS_ASIDES` 250), `audio/VoiceDirector.ts` | A line advances when **its own** voice ends (`coded:voice-ended` matched by speaker+text), with a reading-time backstop. Boss aside comes first (round 18). Living pools are picked by hearing weight (`pickLine`, `WingmanPilot.ts:317`). Voice clips: 105 wingman, 65 boss, 26 xrpman (`public/assets/audio/voice`). Faces: `portraits/*_face`. |
| Sfx | `audio/Sfx.ts` | Voices: shoot, hit, explode, pickup, levelUp, pulse, hurt, deny… |
| Boarding dialogue | `definitive/Dialogue.ts` | Text-panel conversations (threshold, Mr Zamn). Separate from talk scenes. |
| Room tags | Silka: `grok/deck-rooms-plan-2026-12-09.md` (not in the repo yet) | She is tagging rooms safe / encounter. Section 2 leaves a hook for her table. |

## 1. Core loop
Walk the deck (existing peaceful movement) → a hidden **step counter** fills → a random encounter → **swirl/flash transition** → **battle screen** (party right, enemies left, ATB bars, command menu) → victory (XP, maybe an item) → back in the room exactly where you stood. Bosses stand visibly in their room with guards; walking up to them starts the boss entrance talk scene, then the battle.

## 2. Encounter system

### 2.1 Step counter
- Count **distance walked**, not frames: `steps += distance moved this frame (m)`. Time step caps don't affect it.
- Each room has a **danger level** `D` (0 = safe). Encounter threshold `T = base / D`, with `base = 26 m`. So D=1 → 26 m, D=2 → 13 m, D=0.5 → 52 m.
- On reaching T: roll the room's encounter table, start the battle, reset `steps = 0`, and set a **grace** of 6 m with no encounters after a battle.
- The threshold is re-rolled ±25% each time (`T *= rand(0.75, 1.25)`) so it isn't predictable.
- Counter frozen when: in a safe room, during an elevator ride (any elevator phase ≠ idle), in the deck map, in dialogue/talk scenes, in a battle, or while paused.

### 2.2 Danger per room (defaults; Silka's plan overrides)
| Deck | Room | D | Notes |
|---|---|---|---|
| 1 | 01 Capital Hangar | 0.5 | First steps; big empty space |
| 1 | 02 Security Relay | 1 | |
| 1 | 03 Security Atrium | 1 | Hub |
| 1 | 04 Engineering / 05 Shield Cache | 1 | Chest rooms |
| 1 | 06 Command Access | 1.5 | |
| 1 | 07 Ledger Defense Core | 0 | Boss room: staged Warden + guards, no randoms |
| 1–3 | 08 Elevator Lobby | **0 (safe)** | Elevator car/lobby |
| 2 | Mess, Brig (boss), Crew Atrium, Quarters, Armory, RCK Core | 1–1.5 | Brig is a boss room (0) |
| 2 | Med Bay | **0 (safe)** | Heal point |
| 3 | Chart, Ready Room | 1.5 | |
| 3 | Bridge (boss) | 0 | Captain + guards |

**Hook for Silka:** a data table `ROOM_TAGS: Record<deckRoomKey, { tag: 'safe'|'encounter'|'boss'|'chest'|'save'; danger: number; table?: string }>` in a new `src/game/rpg/RoomTags.ts`. Her plan fills the tags; the defaults above are placeholders until then. Key format `d{deck+1}:{roomId}` (same as `vesselVisited`).

### 2.3 Encounter tables (per deck)
- Deck 1: Patrol Drone, Regulator Trooper, Maintenance Bot. Group size 1–3 (weighted 25% / 55% / 20%).
- Deck 2: Enforcer, Security Hound, Compliance Caster (later phase).
- Deck 3: Elite Bridge Guard, Elite Warden-Caster (later phase).
- Pre-emptive / back attack (FF7): 1/16 chance each, from party facing vs approach. Optional, phase 3.

## 3. Battle-screen transition and layout

### 3.1 Transition
- Encounter triggers → input lock → **swirl**: the deck view pixelates/zooms with a radial wipe over 0.6 s (canvas 2D overlay; FF7's swirl simplified), `sfx 'battleStart'`.
- Battle scene loads instantly (all art is 2D portraits/sprites plus simple 3D stand-ins; no streaming).
- Return: reverse wipe 0.4 s, back to the same hero position, facing, deck and camera. Grace 6 m.

### 3.2 Layout — desktop (1280×800)
```
┌──────────────────────────────────────────────────────────────┐
│  ENEMIES (left 55%)                    PARTY (right 40%)     │
│   [Drone]  [Trooper]  [Bot]             PILOT   HP 64/64      │
│                                         ▓▓▓▓▓░░ ATB          │
│                                         RCK     HP 52/52      │
│                                         ▓▓▓▓░░░ ATB          │
├──────────────────────────────────────────────────────────────┤
│ ┌ COMMANDS ┐  ┌ TARGET / LIST ┐          damage numbers float │
│ │ ATTACK   │  │ ▸ Drone       │          over the target      │
│ │ SKILL    │  │   Trooper     │                               │
│ │ ITEM     │  └───────────────┘                               │
│ │ DEFEND   │                                                  │
│ │ FLEE     │                                                  │
│ └──────────┘                                                  │
└──────────────────────────────────────────────────────────────┘
```
- Command menu bottom-left; list/target panel next to it. Active character's portrait gets a highlight when their ATB is full.

### 3.3 Layout — phone landscape (844×390)
- Same left/right split. Enemies left 50%, party status right-top.
- Command menu bottom-right as a 2×3 grid of **≥ 48×48 px** buttons (Attack, Skill, Item, Defend, Flee, Back). Lists open above it with rows ≥ 44 px.
- ATB bars under each party member's HP, ≥ 8 px tall.
- Respect safe areas (`env(safe-area-inset-*)`), and keep clear of the global STAR MAP / LOG / ☰ buttons in the corners (the deck map already collides with them on phone, see findings).
- All text ≥ 13 px.

## 4. ATB rules and commands
- **Bar:** 0–100. Fill rate = `20 × SPD/10` per second → SPD 10 fills in 5.0 s, SPD 12 in 4.2 s. Uses the capped dt from `SceneController`.
- **Mode:** **Active** by default (FF7 default): bars keep filling while menus are open. A **Wait** option (bars pause while a target/list menu is open) is a settings toggle for accessibility. Michael can choose.
- When a party member's bar is full, their command menu becomes available. Only one menu is open at a time, in ATB-ready order.
- After a command is chosen, the actor's bar resets to 0 and the action plays (animation + sfx + damage number), about 0.8 s. Other bars keep filling.
- **Commands:**
  - **Attack:** basic physical, power 100.
  - **Skill:** character-specific list (section 5), costs nothing or a small MP-like **Focus** (start 3 Focus per battle, +1 per turn taken, cap 5). Keeps skills scarce.
  - **Item:** on-foot inventory only (section 7).
  - **Defend:** halve incoming damage until the actor's next turn; +1 Focus.
  - **Flee:** party success chance `clamp(0.35 + 0.05×(partyAvgSPD − enemyAvgSPD) + 0.1×attempts, 0.1, 0.9)`. No flee from bosses. Failed flee costs that actor's turn.
- **Down:** at 0 HP a party member is down (can't act). Battle lost when both are down → retry from the last on-foot save point (section 8), with HP restored to what it was at that save.
- **Limit-style meter** (FF7 Limit): optional later; not in the slice.

## 5. Starter moves

### Pilot (XRPMan, on foot)
| Move | Focus | Power | Effect |
|---|---|---|---|
| Attack | 0 | 100 | Single target |
| Pulse Strike | 1 | 160 | Single target, +10% crit |
| Breaching Charge | 2 | 110 | Hits all enemies |
| Brace | 1 | — | Defend + reflect 20% of the next hit |

### RCK (own moves, support-leaning so he helps but never carries)
| Move | Focus | Effect |
|---|---|---|
| Cover Fire | 0 | Attack, power 70 (his basic) |
| Scan | 1 | Reveals enemy HP and weakness; +15% party damage to that enemy for 2 turns |
| Patch Up | 2 | Heals one ally **12 HP** (small on purpose: scarce healing) |
| Jam Signal | 2 | Target enemy ATB −40% and −20% ATK for 2 turns |
| Rally | 3 | Pilot's next action +30% damage |

RCK's AI (when not player-controlled): default **player controls both**. Option: RCK auto with priority Scan → Patch Up if an ally < 30% → Cover Fire. RCK's damage share is tuned to about 35% of party damage (see section 9), so he never wins it alone.

## 6. Enemies (warship crew) and deck boss

Stats at the level the deck expects. Damage formula in section 9.

| Archetype | HP | ATK | DEF | SPD | XP | Behaviour |
|---|---|---|---|---|---|---|
| **Patrol Drone** (deck 1) | 26 | 7 | 3 | 11 | 5 | Fast, weak; single zap |
| **Regulator Trooper** (deck 1) | 40 | 9 | 5 | 8 | 8 | Balanced rifle shot |
| **Maintenance Bot** (deck 1) | 56 | 7 | 10 | 5 | 10 | High DEF; repairs an ally 10 HP every 3rd turn |
| **Security Hound** (deck 2) | 40 | 14 | 4 | 14 | 14 | Very fast; bites twice at power 60 |
| **Compliance Caster** (deck 2) | 44 | 6 | 5 | 9 | 16 | Casts "Audit" (party −15% DEF, 2 turns); weak to physical |
| **Enforcer** (deck 2) | 90 | 15 | 12 | 6 | 22 | Slow tank; heavy slam power 140 every 2nd turn |

**Deck 1 boss: The Ledger Warden** (deck-1 core, guards the elevator), **+ 2 guards** (1 Regulator Trooper, 1 Patrol Drone).
- Warden: HP **320**, ATK **16**, DEF 9, SPD 8, XP 60. Every 3rd turn: "Ledger Slam", power 140, single target. At 50% HP: calls one more Patrol Drone once.
- Visible in the room: Warden stands at the core with the two guards beside him. Walking within 3 m starts the entrance talk scene (section 10), then the battle.
- Boss room danger 0 (no randoms).

## 7. XP, levels, stats, items, chests

### 7.1 Stats and level curve (on-foot only)
| | Pilot L1 | per level | RCK L1 | per level |
|---|---|---|---|---|
| HP | 64 | +12 | 52 | +10 |
| ATK | 13 | +2 | 8 | +1.5 |
| DEF | 8 | +2 | 6 | +1.5 |
| SPD | 10 | +0.3 | 9 | +0.3 |

- **XP to next level** = `round(20 × L^1.6)`: L1→2: 20, 2→3: 61, 3→4: 116, 4→5: 184, 5→6: 263. Cumulative to reach L5: **381 XP**.
- Levels 1→99 (design draft). Cap growth linearly as above; revisit past L20.
- Deck 1 encounter XP: trooper+drone = 13, two troopers = 16, bot+drone = 15, three-enemy groups ≈ 21–26. Average ≈ 16–18 XP. Reaching L5 (381 XP) takes roughly **20–24 deck-1 fights** including the Warden (60). That supports designed grinding (draft: "pace a hallway").

### 7.2 Items (on-foot inventory, separate from flight `inventory`)
| Item | Effect | Scarcity |
|---|---|---|
| **Patch Kit** | Heal 30 HP, one ally | Start with **1**. Chests give 1. No shop in the slice. |
| **Stim** | Revive a downed ally at 25% HP | Rare chest |
| **Focus Cell** | +2 Focus in battle | Chest |
| **Deck Keycard** | Opens a locked chest/door | Story |

Healing is scarce by design: the med bay (deck 2) fully heals once per visit-cycle (cooldown: after 3 battles), and save points restore 25% HP.

### 7.3 Chests
- Placed in rooms tagged `chest` (Silka's plan). Deck 1 suggestion: Shield Cache (05) and Engineering (04).
- Open by walking up and pressing INTERACT (existing `interact()` path, `BoardingScene.ts:904`). One-time; recorded in the on-foot save `chestsOpened`.
- Contents: Patch Kit, Stim, Focus Cell, small XP (10), or on-foot gear later.

## 8. Save model (separate from flight)
- **New storage key:** `coded-onfoot-rpg-v1:<slot>` (flight stays `coded-xrp-definitive-v1:<slot>`). `test:` slots stay isolated the same way.
- **Record:**
```ts
interface OnFootRpgSave {
  version: 1; revision: number; updatedAt: number;
  party: { pilot: MemberState; rck: MemberState };       // level, xp, hp, focus
  inventory: Record<string, number>;                     // on-foot items only
  chestsOpened: string[];
  bossesDefeated: string[];                              // 'd1_warden', ...
  savePoint: { deck: number; room: string; x: number; z: number } | null;
  roomTagsSeen: string[];
  rngSeed: number;
}
```
- **No shared fields** with flight: no `credits`, no `heroUpgrades`, no `fighterUpgrades`. The RPG never writes `DefinitiveSave`. Add a validator asserting `OnFootRpgSave` code doesn't import `CampaignSave.update`.
- **Save points:** deck map "save" tag, and each elevator lobby doubles as a save point (lobbies are safe). Saving writes only the on-foot record.
- The existing S1 (campaign boarding load failure) is in the flight/definitive save path. The RPG save is independent, so it doesn't add to that bug, but the campaign route still needs the S1 fix to reach the deck.

## 9. Damage and narrow-victory math

### 9.1 Formula
```
damage = max(1, ATK × power/100 × 50/(50 + DEF)) × variance(0.92..1.08) × crit(1.5 at 5%)
```

### 9.2 Hits to down (party level 1, simulation `/workspace/pwdeck/rpg_sim.py`, copied to logs)
| Enemy | Pilot hit | Hits to kill (pilot alone) | RCK hit | Enemy hit on pilot | Hits to down pilot (64 HP) |
|---|---|---|---|---|---|
| Patrol Drone | 12.3 | 3 | 7.5 | 6.0 | 11 |
| Regulator Trooper | 11.8 | 4 | 7.3 | 7.8 | 9 |
| Maintenance Bot | 10.8 | 6 | 6.7 | 6.0 | 11 |

RCK deals about 60% of the pilot's per-hit damage and is slightly slower (SPD 9 vs 10), so his share of party damage is about **35%**. He helps; he doesn't carry.

### 9.3 Attrition across a deck-1 stretch (ATB sim, 1000 seeds per row, level-1 party, potion = Patch Kit used below 35% HP)
Median **party HP % left** after each fight, chain: trooper+drone → drone+drone → trooper+trooper → trooper+drone.

| Patch Kits carried | After fight 1 | After 2 | After 3 | After 4 | Wipes in 1000 runs |
|---|---|---|---|---|---|
| 0 | 69% | 43% | 3.5% | — | 1000 |
| 1 | 69% | 63% | 23% | 1% | 998 |

**Reading:** one random fight costs about 30% of party HP. With the starting single Patch Kit, the party is at about 23% after three fights and gone by the fourth. So **safe rooms must come every ~3 encounters**: lobbies, the med bay, and save points. Encounter pacing target: about 3 encounters per stretch between safe rooms. With `base = 26 m` and D = 1, that's about 80 m of walking, roughly the deck-1 spine from the hangar to the core. That is the narrow-victory curve: you reach the next safe room or the boss hurt, not fresh.

### 9.4 Deck-1 boss: Ledger Warden (320 HP, ATK 16) + Trooper + Drone (500 seeds per row)
The sim gives the pilot a skill (power 150) every 3rd turn, RCK a 12 HP Patch Up every 3rd turn, 1 Patch Kit, and the boss a power-140 hit every 3rd turn.

| Party level | HP at boss entry | Wins / 500 | Median party HP % left (wins) | p10 |
|---|---|---|---|---|
| 3 | 100% | 0 | — | — |
| 5 | 100% | 397 (79%) | **25%** | 8% |
| 5 | 75% | 89 (18%) | 7.5% | 2% |

**Reading:** at the draft's level check (~5), arriving full gives a hard but winnable fight that ends around a quarter HP. Arriving worn down (75%) mostly loses, and level 3 never wins. That matches "possible but not easy" and makes the safe lobby / save point before the core matter. These numbers come from a simplified AI (focus weakest enemy, heal under 35%). Real play with skills and Scan will shift them; retune after the first playtest.

## 10. Voice and line hooks (living pools)
- Reuse the talk-scene machinery: `BanterLine { speaker, text }`, speakers `'wingman' | 'boss' | 'xrpman'`. Lines advance on their **own** `coded:voice-ended`, with the reading-time backstop. Extract the talk-scene runner from `Game2A` into a shared `TalkSceneRunner.ts` so the RPG battle and boss entrance can use it without the flight loop. Don't copy it.
- **Boss entrance order:** boss aside to the player (from a pool) → heroes' exchange (pool) → battle.
- Pools, picked by hearing weight (`pickLine`, persisted counts in the on-foot save or a shared line-use store):
  - `RPG_BOSS_ASIDES.d1_warden[]`
  - `RPG_BOSS_ENTRANCE_EXCHANGE.d1_warden[]` (pilot ↔ RCK)
  - Battle barks: `RPG_BARKS.encounter_start`, `.victory`, `.low_hp`, `.rck_patch`, `.flee_fail`, `.level_up`
- Starter pool text (placeholders to be voiced; the existing voice manifest has wingman/boss/xrpman voices, so new lines need new clips):
  - Warden aside: "Two of them, on foot, in my ship. Seal the core. Let them walk all the way here."
  - Exchange: PILOT "He's standing right there." / RCK "With friends. I'll take the small ones off your hands — you take him."
  - Victory bark (RCK): "Still standing. Barely counts, but it counts."
- Faces: boss faces exist in `portraits/*_face` for the flight bosses. The Warden, Chief Jailer and Captain need face art. Until then, use a name plate plus voice only.
- Voice-only rule: no text crawl over gameplay. Battle barks are voice with a small subtitle chip, and never block ATB.

## 11. Files to add or touch
**Add** (`src/game/rpg/`):
- `EncounterSystem.ts`: step counter, danger, grace, tables.
- `RoomTags.ts`: room tag/danger table (Silka's plan fills it).
- `BattleScene.ts`: battle screen (2D canvas/DOM overlay), layout, ATB, menus.
- `BattleRules.ts`: pure functions: damage, ATB fill, flee chance, turn order, XP.
- `RpgParty.ts`, `RpgEnemies.ts`, `RpgMoves.ts`, `RpgItems.ts`: data.
- `OnFootRpgSave.ts`: separate storage key, parse/validate.
- `RpgLines.ts`: living pools.
- `TalkSceneRunner.ts`: extracted shared runner (or a thin adapter if extraction is risky).
- `scripts/validate-rpg-battle.mjs`: validator.

**Touch:**
- `BoardingScene.ts`: feed walked distance to `EncounterSystem`; freeze during elevator ride (`ride` state from the elevator spec), deck map, dialogue; return-position restore; boss proximity trigger; chest INTERACT.
- `MeshRuntime.ts`: route to `BattleScene` and back (keep the deck scene alive but paused, don't dispose it, so the return is exact).
- `style.css`: battle UI, 44–48 px targets, phone landscape.
- `package.json`: add the validator to `npm test`.

### Pseudocode
```ts
// EncounterSystem.ts (pure)
export function tickEncounter(s: EncState, moved: number, ctx: { danger:number; frozen:boolean }) {
  if (ctx.frozen || ctx.danger <= 0) return null;
  if (s.grace > 0) { s.grace = Math.max(0, s.grace - moved); return null; }
  s.steps += moved;
  if (s.steps >= s.threshold) {
    s.steps = 0; s.grace = 6;
    s.threshold = (26 / ctx.danger) * rand(s.rng, 0.75, 1.25);
    return rollGroup(ctx.table, s.rng);
  }
  return null;
}

// BoardingScene.updateWalkthrough(dt): after moving the hero
const moved = hero.position.distanceTo(prevPos);
const roomKey = `d${deckIndex+1}:${vesselRoomId}`;
const tag = ROOM_TAGS[roomKey] ?? DEFAULT_TAGS[roomKey];
const group = tickEncounter(enc, moved, { danger: tag.danger, frozen: rideActive || deckMap.isOpen || dialog.active });
if (group) host.startBattle({ group, deck: deckIndex, room: vesselRoomId, returnPose: snapshotPose() });

// BattleRules.ts
export function damage(atk, power, def, rng) { return Math.max(1, atk*power/100*50/(50+def)) * (0.92+0.16*rng()); }
export function atbFill(spd, dt) { return 20 * spd/10 * dt; }
```

## 12. Test hooks and validator
- Test-slot dataset on the deck UI: `data-enc-steps`, `data-enc-threshold`, `data-room-tag`, `data-battle` (`none|transition|active|victory|defeat`).
- Battle UI dataset: `data-atb-pilot`, `data-atb-rck`, `data-turn`, `data-battle-result`, `data-seed`.
- Seeded RNG for encounters and battles so tests are deterministic.
- Debug query (test slots only): `?review=walkthrough&rpg=battle:trooper,drone` jumps straight into a battle.
- `validate-rpg-battle.mjs` checks:
  - damage formula values for the table in 9.2,
  - ATB fill timing (SPD 10 → 5 s),
  - step counter: no encounters in safe rooms, frozen during elevator ride, grace after battle,
  - XP curve numbers and level-ups,
  - save separation: `OnFootRpgSave` uses its own key and never imports/writes `CampaignSave`,
  - flee rules, boss no-flee,
  - living pools have ≥ 3 lines each and use the hearing-weighted picker,
  - boss entrance order: aside before exchange.

## 13. Phased build order for Remy
0. **Prerequisite:** fix the campaign boarding load failure (S1 in the deck findings). Until then, develop through `?review=walkthrough`.
1. **Smallest playable slice: one random battle on deck 1.**
   - Step counter on deck 1 (danger defaults), one encounter group (Trooper + Drone).
   - Transition swirl → battle screen (desktop + phone landscape) → ATB → Attack / Skill / Item / Defend / Flee → victory XP → return to the same spot.
   - Party: pilot + RCK with starter moves (Attack, Pulse Strike; Cover Fire, Patch Up).
   - On-foot save record created (separate key), not yet with save points.
   - Validator for rules.
2. **Progression:** XP/levels, Patch Kit scarcity, 2 chests on deck 1, defeat → retry.
3. **Deck-1 boss:** visible Warden + guards in the core, entrance talk scene (aside → exchange), boss battle, elevator unlock.
4. **Elevator integration:** confirm no encounters in the car; lobbies as safe/save points (coordinate with the elevator animation spec phases).
5. **Deck 2:** new enemies (Hound, Caster, Enforcer), med bay heal, brig rescue beat.
6. **Deck 3:** elites, Captain boss, part-two ending.
7. Voice recording for RPG pools; boss faces.

## 14. Consistency with the elevator spec
- Step counter frozen while the elevator ride is active (phases `closing…done`).
- Elevator lobbies are safe rooms and save points.
- The ride's input lock and the battle's input lock share one "modal" flag so they never overlap.

## 15. Room for Silka's plan
`grok/deck-rooms-plan-2026-12-09.md` (Silka) will tag rooms safe / encounter. `RoomTags.ts` is the single place those tags land; the danger defaults in 2.2 are placeholders to be replaced by her tags without code changes.
