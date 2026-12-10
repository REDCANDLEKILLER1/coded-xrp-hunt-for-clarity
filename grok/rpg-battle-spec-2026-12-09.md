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
| Room tags | Silka: `grok/deck-rooms-plan-2026-12-09.md` (copied unchanged to this branch, 2026-12-09) | Tags every room SAFE / ENCOUNTER (danger 1–5) / BOSS ROOM, gives metres walked per battle per danger, places 7 save points ("Ledger Close Beacon"), chests ("Seizure Lockbox") and pickups, and stages 3 bosses with 2 / 3 / 4 guards. This spec adopts her tags and pacing (sections 2, 6, 7, 16). |

## 1. Core loop
Walk the deck (existing peaceful movement) → a hidden **step counter** fills → a random encounter → **swirl/flash transition** → **battle screen** (party right, enemies left, ATB bars, command menu) → victory (XP, maybe an item) → back in the room exactly where you stood. Bosses stand visibly in their room with guards; walking up to them starts the boss entrance talk scene, then the battle.

## 2. Encounter system

### 2.1 Step counter (aligned with Silka §3.2)
- Count **distance walked**, not frames: `steps += distance moved this frame (m)`. Time-step caps don't affect it.
- Each room has a tag (**SAFE**, **ENCOUNTER**, **BOSS ROOM**) and, for ENCOUNTER rooms, a **danger** 1–5. Danger sets the average **metres walked per battle**:

| Danger | Avg. metres walked per battle (Silka) | ≈ seconds walking at 4.2 m/s | Roll range ±25% |
|---|---|---|---|
| 1 | 140 m | ~33 s | 105–175 m |
| 2 | 100 m | ~24 s | 75–125 m |
| 3 | 75 m | ~18 s | 56–94 m |
| 4 | 55 m | ~13 s | 41–69 m |
| 5 | 40 m | ~10 s | 30–50 m |

  This replaces the earlier placeholder `T = 26 m / D`. Use `METRES_PER_BATTLE = { 1: 140, 2: 100, 3: 75, 4: 55, 5: 40 }`; the threshold is `T = METRES_PER_BATTLE[danger] × rand(0.75, 1.25)`.
- When `steps ≥ T`: roll the room's encounter table, start the battle, reset `steps = 0`.
- **Guard rail: 15 m grace** (Silka's figure, replaces the earlier 6 m). After a battle, a save, a door crossing (when the door finishes sliding) or a deck change / elevator ride, the counter cannot trigger for the next 15 m walked. This also guarantees at least 15 m between battles on a bad roll. At danger 5 the roll floor is 30 m, so the guard rail never binds there.
- Counter frozen (does not advance) when: in a SAFE or unbeaten BOSS ROOM, while a door is mid-slide, during an elevator ride (any elevator phase ≠ idle), in the deck map, in dialogue/talk scenes, in a battle, or while paused.
- Carry-over: `steps` carries across rooms. Crossing from danger 2 into danger 3 can shorten the wait; crossing into a SAFE room pauses the counter but does not reset it, except save points, which reset `steps = 0` (a save is a clean start).

### 2.2 Room tags (from Silka §6.1; this is the `ROOM_TAGS` data)
Tags: **S** = SAFE · **E1–E5** = ENCOUNTER danger · **B** = BOSS ROOM (no randoms until beaten, then flips to **S**) · **SP** = save point.

| Deck | Room id | Tag | m / battle | Save point | Chests | Pickups |
|---|---|---|---|---|---|---|
| 1 | `hangar` | E2 | 100 | **SP-1A** (9,-62) | 2 | 1 |
| 1 | `security` | E1 | 140 | – | 1 | (note) |
| 1 | `rescue` (Security Atrium) | E2 | 100 | – | 0 | 1 |
| 1 | `engineering` | E3 | 75 | – | 1 | 1 |
| 1 | `cache` | E3 | 75 | – | 2 | 0 |
| 1 | `command` | E2 | 100 | **SP-1B** (7,17) | 1 | 1 |
| 1 | `core` | **B** (Warden + 2 guards) → S | – | – | 1 (post-boss) | 0 |
| 1 | `bridge` (lobby) | S | – | – | 0 | 0 |
| 2 | `d2_elevator` | S | – | – | 0 | 0 |
| 2 | `d2_core` (RCK Core) | S | – | **SP-2A** (5.5,23) | 1 | 0 |
| 2 | `d2_armory` | E3 | 75 | – | 2 | 1 |
| 2 | `d2_atrium` | E3 | 75 | – | 0 | 2 |
| 2 | `d2_medbay` | S | – | **SP-2B** (-23.5,-6.5) | 1 | 0 |
| 2 | `d2_quarters` | E4 | 55 | – | 2 | 1 |
| 2 | `d2_brig` | **B** (Chief Jailer + 3 guards) → S | – | – | 1 (post-boss) | 0 |
| 2 | `d2_mess` | S (after the Jailer) | – | **SP-2C** (-5.5,-37) | 2 | 1 |
| 3 | `d3_elevator` | S | – | **SP-3A** (-3.5,43) | 0 | 0 |
| 3 | `d3_ready` | E4 | 55 | – | 2 | 1 |
| 3 | `d3_bridge` | E5 until the Captain (outside his trigger radius), **B** (Captain + 4 guards), then S | 40 | – | 3 | 1 |
| 3 | `d3_chart` | S (through the Captain) | – | **SP-3B** (4.5,-7.5) | 1 | 0 |

- **Seven save points:** SP-1A, SP-1B, SP-2A, SP-2B, SP-2C, SP-3A, SP-3B. Each has a 1.5 m SAFE bubble and a 15 m grace circle. Every boss has a save within two rooms before it.
- **Lobbies:** all three lobbies are SAFE. Only the Deck-3 lobby (SP-3A) is a save point; Deck 1 and Deck 2 lobbies are safe retreat rooms, not saves. (This corrects the earlier draft line "each elevator lobby doubles as a save point".)
- Coordinates are in current `DeckPlans.ts` coordinates as listed by Silka; her Tier 1 resizes move the Deck-2 wings and atrium (see section 16.4).

**Data:** `src/game/rpg/RoomTags.ts`:
```ts
export type RoomTag = 'safe' | 'encounter' | 'boss';
export interface RoomTagDef { tag: RoomTag; danger: 0|1|2|3|4|5; savePoint?: SavePointId; table?: string; afterBoss?: 'safe'; }
export const ROOM_TAGS: Record<`d${1|2|3}:${string}`, RoomTagDef> = { /* table above */ };
export const METRES_PER_BATTLE = { 1: 140, 2: 100, 3: 75, 4: 55, 5: 40 } as const;
export const GRACE_M = 15;
```
A beaten boss room reports tag `safe` at runtime (`afterBoss`).

### 2.3 Encounter tables (per deck)
- Deck 1: Patrol Drone, Regulator Trooper, Maintenance Bot. Group size 1–3 (weighted 25% / 55% / 20%).
- Deck 2: Enforcer, Security Hound, Compliance Caster (later phase).
- Deck 3: Elite Bridge Guard, Elite Warden-Caster (later phase).
- Pre-emptive / back attack (FF7): 1/16 chance each, from party facing vs approach. Optional, phase 3.

## 3. Battle-screen transition and layout

### 3.1 Transition
- Encounter triggers → input lock → **swirl**: the deck view pixelates/zooms with a radial wipe over 0.6 s (canvas 2D overlay; FF7's swirl simplified), `sfx 'battleStart'`.
- Battle scene loads instantly (all art is 2D portraits/sprites plus simple 3D stand-ins; no streaming).
- Return: reverse wipe 0.4 s, back to the same hero position, facing, deck and camera. 15 m grace.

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
| **Patrol Drone** (deck 1) | 26 | 7 | 3 | 11 | 18 | Fast, weak; single zap |
| **Regulator Trooper** (deck 1) | 40 | 9 | 5 | 8 | 22 | Balanced rifle shot |
| **Maintenance Bot** (deck 1) | 56 | 7 | 10 | 5 | 26 | High DEF; repairs an ally 10 HP every 3rd turn |
| **Security Hound** (deck 2) | 40 | 14 | 4 | 14 | 90 | Very fast; bites twice at power 60 |
| **Compliance Caster** (deck 2) | 44 | 6 | 5 | 9 | 100 | Casts "Audit" (party −15% DEF, 2 turns); weak to physical |
| **Enforcer** (deck 2) | 90 | 15 | 12 | 6 | 120 | Slow tank; heavy slam power 140 every 2nd turn |

**Deck 1 boss: The Ledger Warden** (deck-1 core, guards the elevator), **+ 2 guards** (1 Regulator Trooper, 1 Patrol Drone).
- Warden: HP **320**, ATK **16**, DEF 9, SPD 8, XP 60. Every 3rd turn: "Ledger Slam", power 140, single target. At 50% HP: calls one more Patrol Drone once.
- Visible in the room: Warden at (0, 31.5) with guards at (-4.5, 29.5) and (4.5, 29.5) (Silka §4.3). Walking within the **6 m trigger** (Silka; `z ≈ 25`) starts the entrance talk scene (section 10), then the battle.
- BOSS ROOM: no randoms until beaten, then SAFE.

**Three staged bosses (Silka §4.3 positions; stats for decks 2–3 are first-pass and need their own sims):**

| Boss | Room | Guards | Trigger | Level check | Boss stats HP / ATK / DEF / SPD | XP |
|---|---|---|---|---|---|---|
| **Ledger Warden** | `core` (D1) | 2: Trooper + Drone | 6 m | ≈ L5 | 320 / 16 / 9 / 8 | 60 |
| **Chief Jailer** | `d2_brig` (D2) | 3: Enforcer + Security Hound + Compliance Caster | 6 m | ≈ L12 | 900 / 34 / 20 / 10 | 400 |
| **The Captain** | `d3_bridge` (D3) | 4: 2 Elite Bridge Guard + 2 Elite Warden-Caster | 7 m (Silka) | ≈ L20 | 1,900 / 52 / 32 / 11 | 1,200 |

- Group layout: boss on a 0.15 m dais, guards in an arc, about 10 m wide × 5 m deep, standing between the player and the next door (Silka §3.4).
- Deck 3 elites (first pass): **Elite Bridge Guard** 150 / 30 / 22 / 10, XP 360; **Elite Warden-Caster** 120 / 22 / 18 / 12, XP 340 (XP set by the level-span math in 7.1).
- Deck 2 and Deck 3 enemy XP is raised so Silka's battle counts hit the level checks; values in 7.1.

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
- **Aligned with Silka §6.2** (suggested battles to reach each boss on level): **D1 ~8–10** (L1→L5), **D2 ~16–22** (L5→L12), **D3 ~14–20** (L12→L20). The earlier draft said 20–24 deck-1 fights, which was too many.
- Cumulative XP (curve above): L5 = 381, L12 = 4,399, L20 = 17,376. So the spans are: D1 381 XP over 8–10 battles → **~40 XP/battle**; D2 4,018 XP over 16–22 → **~200 XP/battle**; D3 12,977 XP over 14–20 → **~750 XP/battle**.
- Enemy XP per deck (raised from the first draft's 5–22 flat):

| Deck | Enemy XP | Typical group (2 enemies) |
|---|---|---|
| 1 | Drone 18, Trooper 22, Maintenance Bot 26 | ~40–48 |
| 2 | Hound 90, Caster 100, Enforcer 120 | ~190–220 |
| 3 | Elite Bridge Guard 360, Elite Warden-Caster 340 | ~680–720 |

- The Warden's 60 XP lands after the level check, so it helps Deck 2 rather than Deck 1.
- Boss drops (Silka placeholders): Warden → Ledger Shield + Authority Chip; Jailer → Jailer's Clearance Tag (+ frees the prisoner); Captain → Route Ledger.

### 7.2 Items (on-foot inventory, separate from flight `inventory`)
| Item (this spec) | Silka's placeholder | Effect | Scarcity |
|---|---|---|---|
| **Patch Kit** | LIQUIDITY CELL | Heal 30 HP, one ally | Start with **1**. Chests give 1–3. No shop in the slice. |
| **Patch Kit+** | CELL+ | Heal 80 HP, one ally | Chests |
| **Full Restore** | FULL RESERVE | Heal one ally to full | Rare chest; post-boss chest |
| **Antidote** | TRUSTLINE PATCH | Cure one status | Chests |
| **Reviver** | LEDGER RESTORE | Revive a downed ally at 25% HP | Rare (med bay chest) |
| **Charge** | ESCROW CHARGE | Throwable, power 180, single enemy | Chests |
| **Focus Cell** | DROP VIAL | +2 Focus in battle | Chests |
| *(currency)* | DROPS | On-foot currency only; never flight `credits` | |

On-foot gear in Silka's list (Clawback Gauntlet, No-Ripple Boots, Freeze-Proof Visor, Reserve Plate, Ledger Shield, Elite Plate, Genesis Reserve) is a later phase; it lives in the on-foot inventory only.

Healing is scarce by design: the med bay (deck 2) fully heals once per visit-cycle (cooldown: after 3 battles), and save points restore 25% HP.

### 7.3 Chests
- Chest positions and contents come from Silka §5 per-room lists (2.2 counts: D1 8 chests + 4 pickups, D2 9 + 5, D3 6 + 2). Silka's "Seizure Lockbox" is this spec's **chest**; her floor "pickup" is a **pickup**.
- Open by walking up and pressing INTERACT (existing `interact()` path, `BoardingScene.ts:904`). One-time; recorded in the on-foot save `chestsOpened`. Pickups are walked over.
- Contents: the item mapping in 7.2 (Patch Kit tiers, Antidote, Reviver, Charge, Focus Cell, gear).
- Collision caveat (Silka C11): upper decks ignore obstacles today (`BoardingScene.ts:796`), so chests, beacons and boss stages need colliders on Decks 2–3 before they are solid.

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
  rckUpgrades: string[];                                // proposed: RCK Core ability unlock (16.5)
  savePoint: { deck: number; room: string; x: number; z: number } | null;
  roomTagsSeen: string[];
  rngSeed: number;
}
```
- **No shared fields** with flight: no `credits`, no `heroUpgrades`, no `fighterUpgrades`. The RPG never writes `DefinitiveSave`. Add a validator asserting `OnFootRpgSave` code doesn't import `CampaignSave.update`.
- **Save points:** Silka's seven Ledger Close Beacons (SP-1A … SP-3B, table 2.2). Only the Deck-3 lobby has one (SP-3A). Saving writes only the on-foot record. A save resets the step counter and starts the 15 m grace.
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

**Reading:** one random fight costs about 30% of party HP. With the starting single Patch Kit, the party is at about 23% after three fights and gone by the fourth. So **safe rooms must come every ~3 encounters**: lobbies, the med bay, and save points. Encounter pacing target: about 3 encounters per stretch between safe rooms. With Silka's rates that is about 420 m of walking at danger 1, 300 m at danger 2, 225 m at danger 3. Silka's critical paths to each boss are only ~90 m / ~50 m / ~25 m, so the critical path alone gives about one battle per deck; the ~3-fight stretch happens in her designed grind lanes (D1 hangar floor, D2 armory ↔ atrium axis, D3 bridge north half). The level-1 attrition numbers above therefore describe a grind loop, not the walk to the boss. That is the narrow-victory curve: you reach the next safe room or the boss hurt, not fresh.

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
- `RoomTags.ts`: room tag/danger table filled from Silka's §6.1 (table 2.2).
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
    s.steps = 0; s.grace = GRACE_M;               // 15 m (Silka §3.2)
    s.threshold = METRES_PER_BATTLE[ctx.danger] * rand(s.rng, 0.75, 1.25);
    return rollGroup(ctx.table, s.rng);
  }
  return null;
}

// BoardingScene.updateWalkthrough(dt): after moving the hero
const moved = hero.position.distanceTo(prevPos);
const roomKey = `d${deckIndex+1}:${vesselRoomId}`;
const tag = effectiveTag(ROOM_TAGS[roomKey], rpgSave.bossesDefeated); // beaten boss room -> safe
const frozen = rideActive || doorMidSlide || deckMap.isOpen || dialog.active || tag.tag !== 'encounter';
const group = tickEncounter(enc, moved, { danger: tag.danger, frozen });
// grace = 15 m also set on: save, door crossing (door finished sliding), deck change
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
  - step counter: no encounters in SAFE or unbeaten BOSS rooms, frozen during elevator ride and door slides, 15 m grace after battle / save / door crossing / deck change, thresholds 140/100/75/55/40 m ±25%,
  - `ROOM_TAGS` matches Silka §6.1 exactly (20 rooms, 7 save points, 3 boss rooms),
  - XP curve numbers and level-ups,
  - save separation: `OnFootRpgSave` uses its own key and never imports/writes `CampaignSave`,
  - flee rules, boss no-flee,
  - living pools have ≥ 3 lines each and use the hearing-weighted picker,
  - boss entrance order: aside before exchange.

## 13. Phased build order for Remy
0. **Prerequisite:** fix the campaign boarding load failure (S1 in the deck findings). Until then, develop through `?review=walkthrough`.
1. **Smallest playable slice: one random battle on deck 1.**
   - Step counter on deck 1 using Silka's rates (hangar E2 = 100 m, security E1 = 140 m, atrium E2 = 100 m) and the 15 m guard rail; one encounter group (Trooper + Drone).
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
- Elevator lobbies are SAFE rooms. Only the Deck-3 lobby is a save point (SP-3A, Silka §6.1).
- The ride's input lock and the battle's input lock share one "modal" flag so they never overlap.

## 15. Room for Silka's plan
Silka's `grok/deck-rooms-plan-2026-12-09.md` is now on this branch (copied unchanged). Her tags, danger rates, save points, chests and boss stages are folded into sections 2, 6, 7 and 14. Section 16 lists the term mapping, the numbers that changed, and the merged open questions.

## 16. Alignment with Silka's deck-rooms plan (added 2026-12-09)

### 16.1 [TERM?] and placeholder mapping
Silka left two explicit `[TERM?]` marks and a set of placeholder item names "to be renamed to the battle spec's item list".

| Silka's term | This spec's term | Notes |
|---|---|---|
| Danger → "step-counter rate" [TERM?] | **Encounter threshold `T`** (metres walked per battle), `METRES_PER_BATTLE` | Her metres are used directly; no "step" unit is introduced. Distance-based, so the 0.05 s dt cap doesn't change it. |
| "LEDGER CLOSE BEACON" [TERM?] | **Save point** (SP-1A … SP-3B) | Prop name stays "Ledger Close Beacon"; the mechanic is the save point, 1.5 m SAFE bubble + 15 m grace. |
| SAFE / ENCOUNTER / BOSS ROOM | Same tags | BOSS ROOM → SAFE after the boss (`afterBoss`). |
| "SEIZURE LOCKBOX" | **Chest** | One-time, INTERACT, `chestsOpened`. |
| Floor glint | **Pickup** | Walk-over. |
| LIQUIDITY CELL | **Patch Kit** (heal 30) | |
| CELL+ | **Patch Kit+** (heal 80) | |
| FULL RESERVE | **Full Restore** (full HP) | |
| TRUSTLINE PATCH | **Antidote** (cure status) | |
| LEDGER RESTORE | **Reviver** (revive at 25%) | |
| ESCROW CHARGE | **Charge** (throwable, power 180) | |
| DROP VIAL | **Focus Cell** (+2 Focus) | Silka calls it "the resource item"; Focus is the on-foot battle resource. |
| DROPS | On-foot currency | Separate from flight `credits`. |
| "filling turn bars" | **ATB bars** | |
| "hidden step counter" | **Encounter step counter** (`EncounterSystem`) | |
| Staged group / "boss + 2–4 guards" | **Boss stage** | Entrance talk scene at trigger 6 m (Captain 7 m). |

Item effects for Silka's names are first proposals; the names themselves can stay in Silka's voice if Michael prefers (see open questions).

### 16.2 What changed in this spec to match her plan
| Topic | Before | Now |
|---|---|---|
| Danger scale | D 0.5–1.5, `T = 26 m / D` | Danger 1–5, T = 140 / 100 / 75 / 55 / 40 m ±25% |
| Grace | 6 m after battle | 15 m after battle, save, door crossing, deck change; frozen during door slides |
| Room tags | Placeholder defaults | Her 20-room table (2.2) |
| Save points | "Each lobby doubles as a save point" | Her 7 beacons; only the D3 lobby saves |
| Bosses | Warden + 2 guards, trigger 3 m | Warden + 2, Jailer + 3, Captain + 4; trigger 6 m (Captain 7 m); her stage positions |
| Deck-1 battles to L5 | ~20–24 | ~8–10 (Silka §6.2) via higher D1 enemy XP |
| Items | Patch Kit, Stim, Focus Cell, Deck Keycard | Mapped to her placeholder list (7.2) |

### 16.3 Level spans
Silka: arrive D1 at L1, D2 at ≈5–6, D3 at ≈12–13; boss checks ≈5 / ≈12 / ≈20. With the XP values in 7.1 the expected battles are within her counts. Deck 3's span (L12→L20 on a ~50 m deck) stays her open decision: the designed grind lane (bridge north half, E5, 40 m per battle → one round trip ≈ one battle) or a lower Captain check.

### 16.4 Code check: C5 wing/atrium overlap (1 m)
Silka's C5 (code-reading only on her side): the deck-2 wings (`d2_medbay`, `d2_quarters`) overlap the atrium by 1 m, so the wing inner wall at x = ±11 might not be cut at the doorway.

Scene-graph check in `/?review=walkthrough` @ `783608c` (world positions of wall meshes):
- Deck 2 `d2_atrium` west/east walls at x = ±12 are **cut**: two segments each, z -5.45 and +5.45, length 7.1 m, leaving a ~3.8 m gap at z = 0.
- Deck 2 `d2_medbay` inner wall at **x = -11**: one solid segment, length 12 m, **not cut**. `d2_quarters` inner wall at **x = +11**: same, not cut.
- Deck 1 is the same: `rescue` walls at ±12 are cut; `engineering` at x = -11 and `cache` at x = +11 are solid 12 m segments.
- Doors are at (±12, 0), 3.6 m wide (`DeckPlans.ts`), and the wall-cut test is `|door.x − wallX| < .22` (`BoardingScene.ts:367-369`).

**Answer: YES.** The wing's inner wall is uncut at the doorway at (±11, 0), on deck 2 and on deck 1. Movement still passes because collision uses room bounds, not wall meshes, so the player walks through a visible solid wall (visual bug, not a soft-lock). Silka's fix (move the Deck-2 wings to x ±19, Deck 1 later) resolves it.

On screen (`/?review=walkthrough`, Deck 2 crew atrium, hero at (-5.9, 0), camera rotated to look west at the med-bay doorway):
- [deck-d2-wing-doorway-uncut-wall.jpg](playtest-shots/deck-d2-wing-doorway-uncut-wall.jpg) and the brightened copy [deck-d2-wing-doorway-uncut-wall-brightened.jpg](playtest-shots/deck-d2-wing-doorway-uncut-wall-brightened.jpg): the blast-door frame at x = -12 is visible with its opening, but a solid dark wall (the med bay's inner wall at x = -11, 1.25 m tall, running the full 12 m of the room) stands 1 m in front of it on the atrium side and crosses the whole doorway. No opening lines up with the door.
- [deck-d2-hero-inside-medbay-through-uncut-wall.jpg](playtest-shots/deck-d2-hero-inside-medbay-through-uncut-wall.jpg): the hero walked west from the atrium and is standing in `d2_medbay` (HUD "DECK 2 · 04 · MED BAY"), so the wall is visual only; movement passes through it.
- Door frames: the wing door frame meshes span x -12.21…-11.79 (scene dump), so the frame is on the door plane at -12 and the uncut wall at -11 sits between the player and the frame.

### 16.5 RCK in the party (Michael, via Silka, 2026-12-09)
- **Decided:** RCK is XRPMan's AI assistant in a robot body, so **RCK is in the on-foot party from the start** (level 1, Deck 1). This matches section 5 (RCK's own moves) and the narrow-victory tuning (his share ≈ 35% of party damage).
- **Proposal (Silka's suggestion, not yet confirmed by Michael):** the Deck 2 **RCK Core** (`d2_core`, SAFE + save point SP-2A) is RCK's **plug-in and power-up safe room**. RCK docks there once and unlocks an ability; it is not a join point. Design sketch if Michael accepts:
  - Trigger: first visit to `d2_core`, INTERACT at the core terminal (existing `interact()` path, `BoardingScene.ts:904`).
  - Unlock: one new RCK move for the Skill menu, e.g. **Overclock** (RCK's next two support moves cost 0 Focus) or an upgraded **Patch Up** (12 → 24 HP). Keep it support-leaning so RCK still never wins fights alone.
  - Recorded in the on-foot save (`rckUpgrades: string[]`), never in the flight save.
  - Afterwards the room stays SAFE + save point.

### 16.6 Open questions for Michael (Silka's + Grok's, duplicates removed)
1. **Brig prisoner (Silka C8):** an unnamed Fleet-trained crew medic as a non-party cameo (Silka's recommendation), or Zamn / Corn (both contradict canon)?
2. **RCK Core proposal (Silka's suggestion, not yet confirmed by Michael):** the Deck 2 RCK Core (`d2_core`, SAFE + SP-2A) is RCK's plug-in and power-up safe room, with an ability unlock. It is **not** where RCK joins.
3. **RCK battle control (Grok):** does the player give RCK his commands in battle (this spec's default), or does RCK act on auto?
4. **Which way is "forward" on the ship (Silka)?** The draft puts the bridge at the front, but the chart room is behind it at lower z.
5. **Deck 3 level span (Silka):** L12→L20 on a ~50 m deck. Keep the designed grind lane, or lower the Captain's level check?
6. **ATB mode (Grok):** Active by default (bars fill while menus are open) or Wait (bars pause in menus)? FF7 lets the player choose; which should be the default?
7. **Healing scarcity (Grok):** keep one starting Patch Kit and save points restoring 25% HP, or let the med bay heal pod (Silka's SP-2B, "battle spec to define") fully heal the party for free?
8. **Item names (Grok):** use Silka's flavour names (Liquidity Cell, Drop Vial, Trustline Patch…) in the UI, or the plain battle names (Patch Kit, Focus Cell, Antidote) from the mapping above?
