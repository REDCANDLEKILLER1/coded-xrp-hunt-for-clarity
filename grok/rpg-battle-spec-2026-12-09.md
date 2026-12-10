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

## Level 1 roster correction (Michael, 2026-12-09 evening) — SUPERSEDES the L16/L15 scale

Source: Michael's roster note "Enemy roster — Level 1 ship (corrected 2026-12-09)" plus his follow-up corrections the same evening.
- This ship is **Level 1**. The party starts at **level 1** and has a **soft cap of ~level 5** at the Captain.
- Boss level checks: **The Warden ~2–3** (Deck 1, guards the elevator), **Chief Jailer "Lockdown" ~4** (Deck 2, outside the brig; beating him frees Mr Zamn), **The Captain ~5** (Deck 3, on the bridge; the top of this level).
- Roster: **8 regulars + 3 bosses = 11 builds**. Elite variants (recoloured, nastier versions of earlier enemies) fill the per-deck encounter tables, about 14 fights from 11 builds, with no new art.
- Hard, but first-level hard. Grinding a hallway is still legal by design.

**Superseded by this correction:**
- Captain check **L16** (proposed) and the **L15** narrower alternative, in the decisions table below (row 3), §6, §7.1, §9.5 and §16.3/§16.6.
- Jailer check ≈ L12, Warden check ≈ L5, and the draft's levels 1→99 / ~5 / ~12 / ~20.
- The old boss stats (Warden 320/16/9, Jailer 600/27/20, Captain 650/30/26) and the Deck 2 / Deck 3 XP inflation (90–300 XP per enemy).

**Unchanged (Michael's earlier decisions still stand):** Wait-mode turn bars (§4); RCK on AUTO with his limits (§5.1); scarce healing, one starting Liquidity Cell and save points heal 25% (§7.2); Silka's flavour item names (§7.2, §16.1); **Mr Zamn is the Deck 2 brig prisoner, rescued by beating the Chief Jailer** (§17); on-foot progression separate from flight.

Where the rescaled numbers are: §6 (enemies and bosses), §7.1 (XP curve and enemy XP), §9.5 (three-boss sim re-run), §18 (roster, weapon props, animations).

## Michael's decisions 2026-12-09

Michael answered all 8 open questions. These override anything earlier in this spec or in Silka's plan.

| # | Question | Michael's decision | Where it lands in this spec |
|---|---|---|---|
| 1 | Brig prisoner | **Mr Zamn** is the prisoner in the Deck 2 brig. Canon has him rescued on Deck 1, so that rescue beat moves to the D2 brig. | §17 (every code/text spot that changes) |
| 2 | Forward on the ship | **The bridge end is the front of the ship.** | §16.3 note; addendum `grok/deck-rooms-plan-decisions-2026-12-09.md` |
| 3 | Deck 3 level span | **Lower the Captain's level** so Deck 3 is a shorter climb. | §6, §7.1, §9.5: Captain check **L16** (was ~20). **Superseded (Michael's Level 1 roster correction, same evening): Captain ~5, Jailer ~4, Warden ~2–3; party soft cap ~L5.** |
| 4 | D2 RCK Core | **Confirmed:** a safe room where RCK plugs in and unlocks an ability. Not a join point. | §16.5 |
| 5 | RCK in battle | **RCK acts on AUTO.** His AI helps but never beats the fight for the player. | §5.1 (limits), §9.6 (sim) |
| 6 | ATB mode | **Wait mode:** bars pause while a menu is open. | §4 |
| 7 | Healing | **Scarce:** one starting Patch Kit (UI name **Liquidity Cell**); save points heal 25%. | §7.2 |
| 8 | Item names | **UI uses Silka's flavour names** (Liquidity Cell, Drop Vial, …). | §7.2, §16.1 |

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
- Deck 1: Sentry-9 Patrol Drone, Regulator Trooper, Rogue Service Unit. Group size 1–3 (weighted 25% / 55% / 20%).
- Deck 2: The Bailiff, Security Hound, The Auditor (later phase).
- Deck 3: Honor Guard, The Marksman (later phase).
- Elite variants (recoloured, ~1.1× stats) fill out the per-deck tables: about 14 fights from 11 builds (Michael's roster).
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
- **Mode: Wait (Michael, 2026-12-09).** All bars (party, RCK auto, enemies) pause while any command, skill, item or target menu is open, and while the battle-start swirl and boss entrance talk scene play. Bars resume when the menu closes or the chosen action starts. There is no Active option in the slice. Wait mode means the player can take as long as they like to choose; it does not change damage or turn order, so the sims below (which step time continuously) still apply.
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

RCK's control: **AUTO (Michael, 2026-12-09).** The player commands only the pilot; RCK picks his own actions. Rules and limits in 5.1. In the three-boss sim RCK deals about **23–26%** of party damage (§9.6), and with the pilot passive the party wins **0%** of boss fights, so the player decides the outcome.

### 5.1 RCK auto AI (Michael: RCK acts on AUTO)
The player never opens a menu for RCK. When RCK's ATB fills he acts at once (in Wait mode his bar also pauses while the pilot's menu is open).

**Priority each RCK turn:**
1. **Patch Up** (12 HP, 2 Focus) only if: a living ally is below **40% HP**, RCK has ≥ 2 Focus, and his **Patch Up cooldown is 0**. Cooldown: **3 RCK turns** after each Patch Up.
2. **Jam Signal** (2 Focus) on the strongest enemy, at most once per battle, only in boss fights.
3. **Scan** (1 Focus) on the boss at the start of a boss fight, once.
4. Otherwise **Cover Fire** (power 70) on the lowest-HP enemy.

**Limits (so RCK helps but never wins it):**
- **No revives.** RCK cannot use Ledger Restore and has no revive move. If the pilot goes down, RCK cannot bring them back.
- **No items.** RCK never uses the party's items (Liquidity Cell etc.); items are the pilot's command only.
- **Patch Up cooldown** 3 RCK turns and a 12 HP cap (24 HP after the RCK Core upgrade, same cooldown).
- **Damage cap:** Cover Fire stays at power 70, about 60% of the pilot's basic hit.
- **Focus** is shared per character; RCK's auto never spends the pilot's Focus.
- **Down pilot = loss pressure:** if the pilot is down, RCK keeps fighting but cannot heal or revive the pilot, so a downed pilot is only saved by the player's own earlier choices (items, Defend, fleeing random fights).

**Upgrade (RCK Core, §16.5):** one new auto behaviour, e.g. Overclock, still under the same limits.

## 6. Enemies (warship crew) and deck bosses — rescaled to the Level 1 ship (2026-12-09 evening)

Names follow Michael's roster note. Old spec names in brackets. Stats are for the level each deck expects: Deck 1 party L1–2, Deck 2 L3–4, Deck 3 L4–5. Damage formula in section 9.

| Deck | Enemy (roster) | Type | HP | ATK | DEF | SPD | XP | Behaviour / separate weapon prop (§18) |
|---|---|---|---|---|---|---|---|---|
| 1 | **Sentry-9 Patrol Drone** [Patrol Drone] | Regular | 26 | 7 | 3 | 11 | 5 | Fast, weak; single zap. Prop: stun prod with an energy arc |
| 1 | **Regulator Trooper** | Regular | 40 | 9 | 5 | 8 | 6 | Balanced rifle shot. Prop: energy rifle |
| 1 | **Rogue Service Unit** [Maintenance Bot] | Regular | 56 | 7 | 10 | 5 | 7 | High DEF; repairs an ally 10 HP every 3rd turn. Prop: welding torch (gripper claw is a limb, may stay on the body) |
| 2 | **The Bailiff** [Enforcer] | Regular | 60 | 11 | 8 | 6 | 10 | Slow tank; heavy slam power 140 every 2nd turn. Props: riot shield (left forearm) + shock baton (right hand) |
| 2 | **Security Hound** | Regular | 32 | 11 | 4 | 14 | 8 | Very fast; bites twice at power 60. No prop: jaws and stinger/spike tail are body parts |
| 2 | **The Auditor** [Compliance Caster] | Regular | 34 | 6 | 5 | 9 | 8 | Caster: "Audit" hits the **whole party** and lowers DEF 15% for 2 turns; weak to physical. Props: data/ledger staff + floating ledger book |
| 3 | **Honor Guard** [Elite Bridge Guard] | Regular | 66 | 12 | 9 | 7 | 10 | Melee swordsman, red energy cutlass (prop) |
| 3 | **The Marksman** [Elite Warden-Caster] | Regular | 44 | 12 | 5 | 10 | 9 | Long-range precision shot, aims for one target, higher crit. Prop: precision rifle |

Elite variants: recoloured versions of these regulars with about 1.1× HP/ATK for the per-deck encounter tables (about 14 fights from 11 builds). No new art.

**Three staged bosses (Silka §4.3 positions; stats rescaled with the §9.5 sim re-run on the L1–5 scale):**

| Boss | Room | Guards | Trigger | Level check (Michael) | Boss stats HP / ATK / DEF / SPD | XP | Weapon prop |
|---|---|---|---|---|---|---|---|
| **The Warden** [Ledger Warden] | `core` (D1), guards the elevator | 2: Regulator Trooper + Sentry-9 | 6 m | **~2–3** | **240** / **11** / 6 / 8 | 20 | Shock hammer / maul (separate) |
| **Chief Jailer "Lockdown"** | `d2_brig` (D2), outside the brig; beating him frees Mr Zamn | 3: Bailiff + Security Hound + Auditor | 6 m | **~4** | **200** / **11** / 8 / 10 | 30 | **OPEN** (boards disagree, §18.3) |
| **The Captain** | `d3_bridge` (D3) | 4: 2 Honor Guard + 2 Marksman (**boss-stage guards at 0.65× the regular stats**: Honor Guard 43/8/6, Marksman 29/8/3) | 7 m (Silka) | **~5** | **220** / **11** / 10 / 11 | 40 | **TBD** (the Captain is not on the roster boards) |

- Every boss: heavy hit every 3rd turn (power 130 in the rescaled sim; 140 before).
- Warden: every 3rd turn "Ledger Slam" (heavy hit), single target. At 50% HP: calls one more Sentry-9 once.
- Visible in the room: Warden at (0, 31.5) with guards at (-4.5, 29.5) and (4.5, 29.5) (Silka §4.3). Walking within the **6 m trigger** (Silka; `z ≈ 25`) starts the entrance talk scene (section 10), then the battle.
- BOSS ROOM: no randoms until beaten, then SAFE.
- Group layout: boss on a 0.15 m dais, guards in an arc, about 10 m wide × 5 m deep, standing between the player and the next door (Silka §3.4).
- **Why the Captain's stage guards are scaled down:** on the L1–5 scale, four full-strength Deck 3 regulars plus any Captain won 0% of 300 sims at L4 and L5. Either the stage guards are 0.65× regulars (used above) or the Captain stands with **2** full-strength guards (1 Honor Guard + 1 Marksman); the 2-guard option with Captain 280/13/10 gives L4 3.7%, L5 96.7% (22.8% HP left). Guard count is Silka's layout choice; flag for Michael if the look matters.
- Old numbers (superseded): Warden 320/16/9 check L5, Jailer 600/27/20 check L12, Captain 650/30/26 check L16, Deck 3 elites 1.2× Deck 2.

## 7. XP, levels, stats, items, chests

### 7.1 Stats and level curve (on-foot only)
| | Pilot L1 | per level | RCK L1 | per level |
|---|---|---|---|---|
| HP | 64 | +12 | 52 | +10 |
| ATK | 13 | +2 | 8 | +1.5 |
| DEF | 8 | +2 | 6 | +1.5 |
| SPD | 10 | +0.3 | 9 | +0.3 |

- **XP to next level (rescaled, Level 1 ship)** = `30 + 15 × (L − 1)`: L1→2: **30**, 2→3: **45**, 3→4: **60**, 4→5: **75**. Cumulative to reach: L2 **30**, L3 **75**, L4 **135**, L5 **210**.
- **Level cap for this ship: soft cap ~L5** (Michael). Levels beyond 5 belong to later areas; the old "Levels 1→99" draft scale is superseded.
- Superseded curve: `round(20 × L^1.6)` (L1→2: 20, 2→3: 61, 3→4: 116, 4→5: 184; cumulative L5 381, L12 4,399, L16 9,564) built for boss checks L5 / L12 / L16.
- **Battle spans (roster: about 14 fights from 11 builds across the ship; grinding allowed):**

| Deck | Level span | XP needed | Battles (proposed) | XP per battle needed |
|---|---|---|---|---|
| 1 | L1 → between L2 and L3 (Warden check ~2–3) | 30 to L2, 75 to L3 | ~4–6 | ~9–13 (to land mid-band ~L2.5 = 52 XP) |
| 2 | ~L2.5 → L4 (Jailer check ~4) | ~82 | ~4–5 | ~16–21 |
| 3 | L4 → L5 (Captain check ~5) | 75 | ~3–5 | ~15–25 |

- Enemy XP per deck (rescaled; the old raised values Drone 18 … Elite Bridge Guard 300 are superseded):

| Deck | Enemy XP | Typical group (2 enemies) |
|---|---|---|
| 1 | Sentry-9 5, Regulator Trooper 6, Rogue Service Unit 7 | ~10–13 |
| 2 | Security Hound 8, Auditor 8, Bailiff 10 | ~16–18 |
| 3 | Marksman 9, Honor Guard 10 | ~18–20 |

- Boss XP (lands after the level check, helps the next deck): Warden 20, Chief Jailer 30, Captain 40.
- Silka's §6.2 battle counts (~8–10 / ~16–22 / ~14–20) belong to the old scale; with the L1–5 scale the per-deck counts shrink to about a third.
- Boss drops (Silka placeholders): Warden → Ledger Shield + Authority Chip; Jailer → Jailer's Clearance Tag (+ frees the prisoner); Captain → Route Ledger.

### 7.2 Items (on-foot inventory, separate from flight `inventory`)
**UI names are Silka's flavour names (Michael, 2026-12-09).** The "internal id" column is only for code.

| UI name (Silka) | Internal id | Effect | Scarcity |
|---|---|---|---|
| **LIQUIDITY CELL** | `patch_kit` | Heal 30 HP, one ally | Start with **1** (Michael). Chests give 1–3. No shop in the slice. |
| **CELL+** | `patch_kit_plus` | Heal 80 HP, one ally | Chests |
| **FULL RESERVE** | `full_restore` | Heal one ally to full | Rare chest; post-boss chest |
| **TRUSTLINE PATCH** | `antidote` | Cure one status | Chests |
| **LEDGER RESTORE** | `reviver` | Revive a downed ally at 25% HP; pilot only, never RCK auto | Rare (med bay chest) |
| **ESCROW CHARGE** | `charge` | Throwable, power 180, single enemy | Chests |
| **DROP VIAL** | `focus_cell` | +2 Focus in battle | Chests |
| *(currency)* | DROPS | On-foot currency only; never flight `credits` | |

On-foot gear in Silka's list (Clawback Gauntlet, No-Ripple Boots, Freeze-Proof Visor, Reserve Plate, Ledger Shield, Elite Plate, Genesis Reserve) is a later phase; it lives in the on-foot inventory only.

Healing is scarce (Michael, 2026-12-09): **one starting Liquidity Cell**, and **save points (Ledger Close Beacons) restore 25% HP**. The med bay pod (SP-2B) does not give a free full heal.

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

**Rescaled regulars, Deck 2 and Deck 3 (adapted `random_attr.py`, 1000 seeds, one starting Liquidity Cell shared across the chain):**

| Deck (party level) | Cells carried | Median party HP % left after fight 1 / 2 / 3 / 4 | Wipes in 1000 chains |
|---|---|---|---|
| D1 (L1) | 1 | 69 / 62.5 / 23 / 1 | 1000 |
| D2 (L3) | 1 | 77 / 60 / 58 / 25 (after 5: 4) | 619 |
| D3 (L4) | 1 | 79 / 58 / 47 / 27 | 1 |

Reading: with the rescaled Deck 2 / Deck 3 regulars (§6) one random fight costs about 20–25% of party HP, and the single Liquidity Cell carries the party through about 3–4 fights before a save point, similar to Deck 1. Chains: D2 bailiff+hound → hound+auditor → bailiff+auditor → hound+hound → bailiff+hound; D3 honor+marksman → marksman+marksman → honor+honor → honor+marksman.

### 9.4 Deck-1 boss: Ledger Warden (320 HP, ATK 16) + Trooper + Drone (500 seeds per row) — SUPERSEDED by the Level 1 scale (§9.5 re-run)
The sim gives the pilot a skill (power 150) every 3rd turn, RCK a 12 HP Patch Up every 3rd turn, 1 Patch Kit, and the boss a power-140 hit every 3rd turn.

| Party level | HP at boss entry | Wins / 500 | Median party HP % left (wins) | p10 |
|---|---|---|---|---|
| 3 | 100% | 0 | — | — |
| 5 | 100% | 397 (79%) | **25%** | 8% |
| 5 | 75% | 89 (18%) | 7.5% | 2% |

**Reading:** at the draft's level check (~5), arriving full gives a hard but winnable fight that ends around a quarter HP. Arriving worn down (75%) mostly loses, and level 3 never wins. That matches "possible but not easy" and makes the safe lobby / save point before the core matter. These numbers come from a simplified AI (focus weakest enemy, heal under 35%). Real play with skills and Scan will shift them; retune after the first playtest.

### 9.5 Three-boss sim on the Level 1 scale (Warden ~2–3, Chief Jailer ~4, Captain ~5), RCK on AUTO, Wait mode — re-run 2026-12-09
Script: `/workspace/pwdeck/rescale/final_rescale.py` (same engine `boss3.py` as the earlier run; copied with its output to `grok/playtest-logs/rpg-spec/rescale-l1-5/`). 500 seeds per cell. Same damage formula (§9.1, no crits in the sim). Pilot: attacks, Pulse Strike (power 150) every 3rd turn, uses the one starting Liquidity Cell (30 HP) when someone is below 35%. RCK auto per §5.1 (Patch Up 12 HP, cooldown 3 RCK turns, only below 40%; otherwise Cover Fire 70). Boss heavy every 3rd turn, power 130. Win = boss down. Party stats per §7.1.

| Boss (guards) | Party level | Win %, full HP at entry | Median party HP % left (wins) | p10 | Win %, 75% HP at entry | Pilot passive | No RCK |
|---|---|---|---|---|---|---|---|
| **Warden** 240/11/6 + Trooper, Sentry-9 | 1 | 1.0% | 5.6 | 2.3 | 0% | 0% | 0% |
| | **2 (low end of ~2–3)** | **87.6%** | **25.2** | 13.4 | 20.6% | 0% | 0% |
| | **3 (high end of ~2–3)** | **100%** | **41.7** | 34.9 | 93.4% | 0% | 12.4% |
| **Chief Jailer** 200/11/8 + Bailiff, Hound, Auditor | 2 | 0% | — | — | 0% | 0% | 0% |
| | 3 | 9.4% | 6.4 | 0.8 | 0% | 0% | 0% |
| | **4 (check)** | **88.0%** | **28.0** | 13.9 | 21.0% | 0% | 0% |
| **Captain** 220/11/10 + 2 Honor Guard, 2 Marksman (stage guards 0.65×) | 3 | 0% | — | — | 0% | 0% | 0% |
| | 4 | 15.4% | 7.3 | 1.5 | 0% | 0% | 0% |
| | **5 (check)** | **93.6%** | **29.6** | 13.1 | 46.2% | 0% | 0.4% |

**Reading:**
- **Level checks hold on the new scale.** Each boss is a wall one level below its check (Warden L1 1%, Jailer L3 9.4%, Captain L4 15.4%) and hard-but-winnable at the check when the party arrives full: Warden L2 87.6% ending around a quarter HP, Jailer L4 88% / 28% left, Captain L5 93.6% / 29.6% left.
- **Warden band ~2–3:** at L2 it is the narrow fight (87.6%, 25% left; arriving at 75% HP mostly loses, 20.6%). At L3 it is comfortable (100%, 42% left). So the Warden rewards a little grinding on Deck 1 but does not need it.
- **Arriving hurt matters:** at 75% HP at entry the Jailer drops to 21% wins and the Captain to 46%, so the save point before each boss (25% heal) matters, as under the scarce-healing rule.
- **RCK auto:** pilot passive wins 0% on every boss at every level; no-RCK wins at most 12.4% (Warden L3). RCK's damage share is 22–24%. The outcome still follows the pilot's play.
- Caveat: the Auditor's whole-party "Audit" is modelled as a single-target hit in the sim, so the Jailer fight with his Auditor guard is probably a little harder than shown.
- **Superseded:** the earlier §9.5 table below (Warden L5, Jailer L12, Captain L16/L15) and §9.4 (Warden 320/16) are kept for the record only.

### 9.5-old Three-boss sim on the old scale (Warden L5, Jailer L12, Captain L16/L15) — SUPERSEDED
Script: `/workspace/pwdeck/sims2/boss3.py` + `final2.py` (copied to `grok/playtest-logs/rpg-spec/`). 500 seeds per cell. Same damage formula (§9.1, no crits in the sim). Pilot: attacks, uses Pulse Strike (power 150) every 3rd turn, uses the one starting Liquidity Cell (30 HP) when someone is below 35%. RCK auto per §5.1 (Patch Up 12 HP, cooldown 3 RCK turns, only below 40%; otherwise Cover Fire 70). Win = boss down. Party stats scale per §7.1.

| Boss (guards) | Party level | Win %, full HP at entry | Median party HP % left (wins) | Win %, 75% HP at entry | Pilot passive (does nothing) | No RCK in party |
|---|---|---|---|---|---|---|
| **Warden** 320/16/9 + Trooper, Drone | 3 | 1.6% | 4.8 | 0% | 0% | 0% |
| | 4 | 94.0% | 22.3 | 24.6% | 0% | 0% |
| | **5 (check)** | **100%** | **42.0** | 96.8% | 0% | 15.8% |
| | 6 | 100% | 50.2 | 100% | 0% | 87.4% |
| **Jailer** 600/27/20 + Enforcer, Hound, Caster | 10 | 0% | — | 0% | 0% | 0% |
| | 11 | 55.6% | 9.8 | 0% | 0% | 0% |
| | **12 (check)** | **98.4%** | **21.4** | 19.0% | 0% | 0% |
| | 13 | 100% | 31.5 | 82.4% | 0% | 5.6% |
| **Captain** 650/30/26 + 4 elites (1.2× D2 stats) | 13 | 0% | — | 0% | 0% | 0% |
| | 14 | 7.2% | 3.4 | 0% | 0% | 0% |
| | 15 | 88.0% | 13.3 | 1.2% | 0% | 0% |
| | **16 (new check)** | **99.8%** | **24.2** | 30.4% | 0% | 0% |

**Reading:**
- **Level checks hold:** each boss is a wall one level below its check (Warden L3 1.6%, Jailer L10 0%, Captain L14 7.2%) and winnable at the check when the party arrives at full HP. Arriving at 75% HP mostly loses for the Jailer (19%) and Captain (30%), so saving and healing before a boss matters.
- **Warden at L5 is easier in this sim** (100%, 42% left) than in the earlier §9.4 table (79%, 25%). Differences: this sim ends the fight when the boss falls, counts no crits, and RCK patches only below 40% with a cooldown. Treat §9.4 as the harsher reading; playtest decides.
- **Captain L16 vs L15:** L16 gives 99.8% / 24% left; L15 gives 88% / 13% left. L16 is the proposed lowered check; L15 is the narrower option if Michael wants Deck 3 tighter.
- **Jailer re-tune:** the first-pass Jailer (900/34) won 0% at L12; 600/27 gives the narrow curve above.

### 9.6 Does the player decide the outcome with RCK on auto?
- **Pilot passive** (pilot takes no action; RCK auto keeps acting): **0% wins on all three bosses at every level tested.** RCK alone never wins a boss fight.
- **No RCK** (pilot alone): Warden L5 15.8%, Jailer L12 0%, Captain L16 0%. **On the Level 1 scale (§9.5 re-run):** pilot passive 0% on all three bosses; no RCK: Warden L3 12.4%, Jailer L4 0%, Captain L5 0.4%. Same conclusion. RCK's help matters, but it is not the deciding factor except as support.
- **RCK damage share:** 23–26% of party damage across the three bosses (lower than the ~35% deck-1 estimate in §9.2 because bosses have high DEF and RCK's Cover Fire is power 70).
- Conclusion: with the §5.1 limits (no revives, no items, Patch Up on a 3-turn cooldown, damage cap), RCK helps but the outcome follows the pilot's play.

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
| LIQUIDITY CELL | Liquidity Cell (heal 30); internal id `patch_kit` | UI name = Silka's name (Michael) |
| CELL+ | Cell+ (heal 80); `patch_kit_plus` | |
| FULL RESERVE | Full Reserve (full HP); `full_restore` | |
| TRUSTLINE PATCH | Trustline Patch (cure status); `antidote` | |
| LEDGER RESTORE | Ledger Restore (revive at 25%); `reviver`; pilot only | |
| ESCROW CHARGE | Escrow Charge (throwable, power 180); `charge` | |
| DROP VIAL | Drop Vial (+2 Focus); `focus_cell` | Silka calls it "the resource item"; Focus is the on-foot battle resource. |
| DROPS | On-foot currency | Separate from flight `credits`. |
| "filling turn bars" | **ATB bars** | |
| "hidden step counter" | **Encounter step counter** (`EncounterSystem`) | |
| Staged group / "boss + 2–4 guards" | **Boss stage** | Entrance talk scene at trigger 6 m (Captain 7 m). |

Michael decided (2026-12-09) that the UI uses Silka's flavour names.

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
Silka: arrive D1 at L1, D2 at ≈5–6, D3 at ≈12–13; boss checks ≈5 / ≈12 / ≈20. With the XP values in 7.1 the expected battles are within her counts. **Resolved (Michael, 2026-12-09): lower the Captain's level.** Captain check **L16**, so Deck 3 is L12→L16 (~8–10 battles, §7.1). **Superseded the same evening by Michael's Level 1 roster correction:** this ship is Level 1, party L1 → soft cap ~L5; boss checks Warden ~2–3, Chief Jailer ~4, Captain ~5 (see the correction at the top, §6, §7.1, §9.5). Also decided: **the bridge end is the front of the ship**, so on Deck 3 progress runs toward the bridge (lower z) and the chart room is behind it.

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
- **Confirmed (Michael, 2026-12-09):** the Deck 2 **RCK Core** (`d2_core`, SAFE + save point SP-2A) is RCK's **plug-in and power-up safe room**. RCK docks there once and unlocks an ability; it is not a join point. Design sketch:
  - Trigger: first visit to `d2_core`, INTERACT at the core terminal (existing `interact()` path, `BoardingScene.ts:904`).
  - Unlock: one new RCK auto behaviour, e.g. **Overclock** (RCK's next two support moves cost 0 Focus) or an upgraded **Patch Up** (12 → 24 HP). Keep it support-leaning so RCK still never wins fights alone.
  - Recorded in the on-foot save (`rckUpgrades: string[]`), never in the flight save.
  - Afterwards the room stays SAFE + save point.

### 16.6 Open questions for Michael
All 8 questions from the last round are answered (see "Michael's decisions 2026-12-09" at the top). Still to confirm:
1. **Zamn model — RESOLVED:** clean shield-free Zamn with 12 animations downloaded from Michael's Meshy account (§19.1). Earlier text: Michael says a rigged, animated Zamn exists in his Meshy account, and that the newest Zamn (shield wrongly attached) must not be used. The Meshy API task list available to this key (99 tasks, oldest 2026-10-26; rigging and animation lists empty) has **no Zamn task**, so no candidates or thumbnails could be listed. Michael needs to point to the model (share link or task id), or confirm using the repo's `public/assets/models/mr_zamn.glb` (clips Hit, Idle, Interact, Run, Walk).
2. **Captain level number — RESOLVED:** Michael's roster correction sets the Captain at **~5** (Jailer ~4, Warden ~2–3). The L16 / L15 proposal is superseded.
3. **Chief Jailer weapon:** open; boards show energy chain & gauntlet, restraint hammer, shock gauntlets (§18.3).
4. **Captain weapon** and **which trench-coat sheet is the Captain** (both Captain candidates, provisional); **Warden** possibly not yet modeled. Reconcile against the Meshy library inventory (§18).

## 17. Brig plan: Mr Zamn is the Deck 2 prisoner (Michael, 2026-12-09)

### 17.1 The moved beat
- **Today (canon in code, `783608c`):** Mr Zamn is found on **Deck 1** in the Security Atrium (`rescue`), behind a hidden "detention route" wall seam. Finding the seam sets `boarding.hidden_route`; talking to him completes `rescue_junction`, which sets `crew.zamn_introduced`; he then follows the hero as a companion on Deck 1. The recruit flag `recruits: 'mr_zamn'` is added later, at `bridge_secured`.
- **New:** the Zamn rescue moves to the **Deck 2 brig** (`d2_brig`). Zamn sits in the lit holding cell (Silka's hero prop HOLDING CELL CAGE at (-6,-17)). The Chief Jailer + 3 guards stand between the entrance and the cell. After the Jailer falls the brig turns SAFE, the cell opens, and the rescue beat plays.
- **Zamn is not a party member** in the RPG (party = pilot + RCK). He is a rescued cameo. Whether he then follows as a non-party companion (as on Deck 1 today) is Remy's call; the spec assumes he stays in the brig / walks to the Deck 2 lobby.

### 17.2 Code and text spots that change (all @ `783608c`)
| # | File:line | Today | Change for the D2 brig |
|---|---|---|---|
| 1 | `BoardingQuest.ts:16` | Objective `rescue_junction`: "Break the Security Atrium team, restore scanner power, expose the detention route, and find Mr Zamn." | Remove "and find Mr Zamn"; new D2 objective "Defeat the Chief Jailer and free Mr Zamn from the brig." |
| 2 | `BoardingQuest.ts:79` | `rescue_junction` requires `boarding.rescue` cleared + `boarding.hidden_route` + `boarding.engineering_power` | Drop the Zamn link: `rescue_junction` no longer means "found Zamn". Add a D2 flag `onfoot.zamn_freed` in the **on-foot save** (§8), not `DefinitiveSave`, unless the campaign needs it (see #5). |
| 3 | `BoardingQuest.ts:87` | `rescue_junction` adds `crew.zamn_introduced` | Move `crew.zamn_introduced` to the brig rescue beat. |
| 4 | `BoardingQuest.ts:104-108` | `findHiddenRoute()` sets `boarding.hidden_route`, weapon upgrade to 3 | Keep the secret and the Arc Scattergun reward, but its text must stop pointing to Zamn (#8). |
| 5 | `BoardingQuest.ts:97`, `SpaceProgress.ts:29`, `MarsRelief.ts:76` | `recruits: 'mr_zamn'` added at `bridge_secured` / space / Mars fixtures | Check whether later chapters read `recruits: mr_zamn`. If the brig comes before `bridge_secured` in the new flow, keep the recruit grant where later content expects it, or grant it at the brig rescue. Don't double-add (it already guards with `includes`). |
| 6 | `BoardingScene.ts:912-914` | Crew INTERACT lines: "MR ZAMN · Clear this junction. Then I can move with you." / Zamn conversation / "On your shoulder…" | Deck 1 loses these. In the brig: cell line before the boss, rescue conversation after. |
| 7 | `BoardingScene.ts:913` | `conversation(BOARDING_DIALOGUE.zamn,'rescue_junction')` | Point to a new brig scene `BOARDING_DIALOGUE.zamn_brig`; keep `story.earth.zamn` id if saves record it, or add a new id and accept old saves keep the old receipt. |
| 8 | `BoardingScene.ts:921` | Rescue-room terminal: "The detention passage is open. Find Mr Zamn behind it." | "The detention passage is open." (no Zamn). |
| 9 | `BoardingScene.ts:909` | "SECRET FOUND · Detention route open. ARC SCATTERGUN acquired." | Keep (reward), no Zamn mention needed. |
| 10 | `BoardingScene.ts:1063` | Before rescue, Zamn placed at `[9,6]` once `boarding.hidden_route`, visible in `rescue` | Don't place Zamn on Deck 1. Place him in the D2 brig cell; the deck-scoped visibility (`:842`, crew hidden when `deck!==0`) must allow the brig Zamn on Deck 2. |
| 11 | `BoardingScene.ts:1071` | Hidden panel visible until `boarding.hidden_route` | Keep as secret wall; no Zamn behind it. |
| 12 | `BoardingScene.ts:714-722`, `1075-1090` | Zamn follows and fires as companion after rescue | Decide: stays in brig, or follows as non-party companion across decks (upper decks ignore obstacles, `:796`). |
| 13 | `Dialogue.ts:47-51` | `zamn` scene: "You opened the bay? Good. Help me get these people through it." / "You came for the crew?" / "Somebody had to. The doors decided they were company property." / "Let's change the policy." | Rewrite for a cell: e.g. ZAMN "Took you long enough. They logged me as seized property." Keep the id if reused. |
| 14 | `BoardingQuest.ts:213`, `:217`, `:231` | Review fixtures remove/add `mr_zamn` | Update fixtures if `rescue_junction` semantics change. |
| 15 | `scripts/validate-boarding-quest.mjs:81, 88-101, 113` | Asserts hidden route + engineering power gate `rescue_junction`; Zamn dialogue receipt; recruits `['mr_zamn']` | Update assertions for the moved beat; add a brig rescue test. |
| 16 | Silka `grok/deck-rooms-plan-2026-12-09.md` C8 (line 36), §4.4(1) (257), atrium "Zamn's marker" (307), brig "Prisoner" (438) | Recommends unnamed medic | Superseded by Michael: Zamn. See addendum. |

Save note: existing campaign saves that already have `crew.zamn_introduced` from Deck 1 must not re-trigger the brig rescue as a new story beat; treat `crew.zamn_introduced` as "already met" and play a shorter brig line.

### 17.3 Zamn model
- Michael: a rigged and animated Zamn exists in his Meshy account; **do not use the newest Zamn**, whose shield is wrongly attached to the body; pick the best earlier rigged/animated version.
- **Checked read-only (2026-12-09):** `GET /openapi/v2/tasks` (all types, 99 tasks, oldest 2026-10-26), `?type=rig`, `?type=animate`, `?type=rig-check`, `GET /openapi/v1/rigging`, `GET /openapi/v1/animations`. **No task mentions Zamn**, and the rigging/animation lists are empty. Task asset URLs have expired (thumbnails return 403). So no Zamn candidates or thumbnails could be saved to `/workspace/pwdeck/zamn-candidates/`.
- Repo model: `public/assets/models/mr_zamn.glb` (3 versions in git history: 26aacab 2026-09-06, 6268b28 2026-09-07, 358c806 2026-09-13). Clips: `Hit`, `Idle`, `Interact` (all three); `Run`, `Walk` added in 358c806. No node or material is named "shield" in any version, though `docs/definitive/MASTER_PLAN.md:207` describes his costume as "TruFi blue heavy armor, shield and gauntlets".
- **Need from Michael:** a share link or task id for the earlier Zamn, or confirmation to use the repo GLB.

**Zamn candidates checked (read-only, 2026-12-09 evening CT).** No Meshy API list endpoint returns a task named Zamn: the full task list (`/openapi/v2/tasks`, 99 tasks, 2026-10-26 → 2026-11-16) has four "Sci-Fi Armored Soldier" 3D tasks and nothing else character-like; the rigging (`/openapi/v1/rigging`) and animation (`/openapi/v1/animations`) lists are empty. Models made only in the Meshy web app, or whose assets have expired (Meshy expires task assets after ~3 days; these expired 2026-11-11), are not reachable by the API.

| # | Source | Id | Created (CT) | Shield? | Rigged | Animations | Formats | Note |
|---|---|---|---|---|---|---|---|---|
| A1 | Meshy API, image-to-3d | `c12d4a94-306b-4b60-b3a6-c9d5256a782a` | 2026-11-08 15:01 | Unknown | No rig output | None listed | GLB (2,095,516 faces) | Name "Sci-Fi Armored Soldier"; thumbnail and model URLs return 403 (expired) |
| A2 | Meshy API, image-to-3d | `6bdb6c61-9c53-5616-887c-706963e3dd6e` | 2026-11-08 15:03 | Unknown | No rig output | None listed | GLB (2,095,516 faces) | Same name; expired |
| A3 | Meshy API, multi-image-to-3d | `89a8409e-3f7a-40b3-a6ab-a3ef0bdd7a5d` | 2026-11-08 15:24 | Unknown | No rig output | None listed | GLB (1,528,050 faces) | Same name; expired |
| A4 | Meshy API, multi-image-to-3d | `5298e25c-e691-5462-b8e5-a555c0240c01` | 2026-11-08 15:26 | Unknown | No rig output | None listed | GLB (1,528,050 faces) | Newest "armored soldier" in the API; expired |
| R1 | Repo `public/assets/models/mr_zamn.glb` @ git `26aacab` | blob `4cd4eb3` | 2026-09-06 17:07 | **Yes, held upright in front of the chest** | Yes (163-joint skin) | Hit, Idle, Interact | GLB, 43,654 tris | **Best earlier version: shield sits properly on the arm** |
| R2 | Repo `mr_zamn.glb` @ git `6268b28` | blob `7c79e60` | 2026-09-07 02:55 | Yes, dropped low and tilted in front of the thigh | Yes | Hit, Idle, Interact | GLB, 43,654 tris | Shield placement looks wrong |
| R3 | Repo `mr_zamn.glb` @ git `358c806` (current on `783608c`) | blob `dd57c78` | 2026-09-13 14:32 | Yes, same low tilted placement as R2 | Yes | Hit, Idle, Interact, Run, Walk | GLB, 43,654 tris | **Newest repo version: excluded per Michael** |

- **Resolved (2026-12-09 evening):** the clean Mr Zamn downloaded from Michael's Meshy account, `/workspace/pwdeck/zamn-meshy/mr_zamn_clean_12anim.glb` (single mesh, shield-free, 12 animations), replaces the pick below (§19.1). The shield is a separate prop (§19.2).
- ~~Pick:~~ **Superseded earlier pick:** R1 (`26aacab`) if Michael means the repo model. Trade-off: it has no Walk/Run clips, so leaving the cell would need the Walk/Run clips retargeted from R3 (same 163-joint rig, so likely straightforward) or a slide. If Michael means models in his Meshy web app that the API doesn't list, he needs to send a share link or task id.
- Preview images rendered locally from the repo GLBs (three.js, Idle pose), not Meshy thumbnails: `/workspace/pwdeck/zamn-candidates/repo_zamn_versions_sheet.png` (3 versions × front/side/back), plus the single views `repo_<commit>_<date>_<view>_Idle.png` in the same folder. No Meshy thumbnail could be saved (all 403).

### 17.4 Animation use in the brig (clean Zamn, 12 clips — §19.1)
Clip mapping for the clean model (suggested): the clean file has **no Idle clip**, so a standing idle needs a short loop (e.g. hold or slow a few frames of `Casual_Walk`, or a new idle clip, which in Meshy costs credits and needs Michael's OK). Interact → `Big_Wave_Hello`, Walk → `Walking` / `Casual_Walk`, Hit → `Hit_Reaction`. Original table kept below.

| Beat | Animation | Notes |
|---|---|---|
| Before the boss, Zamn in the cell | **Idle** (loop), seated or standing variant if the rig has one | Behind the cell bars; the cell is the only lit one (Silka). |
| Player approaches / boss entrance | Idle, turn toward the party if the rig allows | Boss aside plays first (talk-scene order). |
| Jailer defeated | **Interact** as "grabs the bars / reaches out" | Cell door opens (lockbox-style lid logic, or a door slide). |
| Rescue conversation | Idle with small gesture (Interact) | Talk scene, voice + face. |
| Leaving the cell | **Walk** | Out of the cell to the brig centre. |
| Hit reaction (if the Jailer strikes the cell) | **Hit** | Optional. |

## 18. Enemy roster: boards, weapon props, animations (Michael, 2026-12-09)

**Sources:** Michael's roster note "Enemy roster — Level 1 ship (corrected 2026-12-09)" and his three "Level 1 Enemy Roster — Part 1 (10 of 11)" boards, copied to this branch:
- [roster-board-1.png](playtest-shots/enemy-sheets/roster-board-1.png): weapon callouts include "Shock Hammer" (Warden) and "Energy Chain & Gauntlet" (Chief Jailer). Sprites labelled 32×48.
- [roster-board-2.png](playtest-shots/enemy-sheets/roster-board-2.png): "Shock Maul" (Warden) and "Restraint Hammer" (Chief Jailer).
- [roster-board-3.png](playtest-shots/enemy-sheets/roster-board-3.png): numbered 01–10; "Shock Maul" (Warden) and "Shock Gauntlets" (Chief Jailer).

All three boards show **10 enemies**. **The Captain (11th) is not on the boards.**

**Source of truth for which enemies exist is Michael's Meshy library, not the sheets** (Michael, 2026-12-09: one of the trench-coat sheets is a duplicate). **This roster table will be reconciled against the Meshy library inventory** once it has been checked.

**Pending images:** the 11 individual character turnaround sheets Michael sent earlier are **not on the box** (the attachments folder never received them). They still need to be added to `grok/playtest-shots/enemy-sheets/` (planned names `captain.png`, `warden.png`, `marksman.png`, `honor-guard.png`, `auditor.png`, `security-hound.png`, `bailiff.png`, `chief-jailer.png`, `rogue-service-unit.png`, `regulator-trooper.png`, `sentry-9.png`) once his uploads land. The enemies are referenced by name below.

### 18.1 Roster table

| # | Deck | Enemy | Type | Level check | Separate weapon / shield prop | On-body parts (not props) | Board label(s) |
|---|---|---|---|---|---|---|---|
| 01 | 1 Hangar | **Sentry-9 Patrol Drone** | Regular | — | **Stun prod with an energy arc** | — | "Stun Prod (Energy Arc)" / "Stun Prod" |
| 02 | 1 Hangar | **Regulator Trooper** | Regular | — | **Energy rifle** | — | "Regulator Rifle" / "Energy Rifle" |
| 03 | 1 Hangar | **Rogue Service Unit** | Regular | — | **Welding torch** | Gripper claw (a limb, may stay on the body) | "Welding Torch" / "Welder Torch" |
| 04 | 1 Hangar | **The Warden** — armored heavy, guards the elevator | **Boss** | **~2–3** | **Shock hammer / maul** | — | "Shock Hammer" (board 1), "Shock Maul" (boards 2, 3) |
| 05 | 2 Crew | **The Bailiff** (2.4 m riot plate) | Regular | — | **Riot shield** (left forearm) + **shock baton** (right hand) | — | "Riot Shield & Baton" |
| 06 | 2 Crew | **Security Hound** | Regular | — | none | Stinger / spike tail and jaws are part of the body | "Bite / Stinger Tail" / "Spike Tail" / "Stinger Tail" |
| 07 | 2 Crew | **The Auditor** (caster, hits the whole party) | Regular | — | **Data / ledger staff** + **floating ledger book** | — | "Data Staff (Energy)" / "Ledger Staff" / "Data Staff + Ledger (Caster)" |
| 08 | 2 Crew | **Chief Jailer "Lockdown"** — outside the brig; beating him frees Mr Zamn | **Boss** | **~4** | **OPEN**: board 1 energy chain & gauntlet; board 2 restraint hammer; board 3 shock gauntlets | Keys and chains on the costume are on-body | see §18.3 |
| 09 | 3 Bridge | **Honor Guard** | Regular | — | **Energy cutlass** (red) | — | "Energy Cutlass" |
| 10 | 3 Bridge | **The Marksman** | Regular | — | **Precision rifle** (long) | — | "Precision Rifle" |
| 11 | 3 Bridge | **The Captain** — on the bridge | **Boss** | **~5** | **TBD** (not on the boards; ask Michael) | — | — |

**Trench-coat sheets (PROVISIONAL):** the two trench-coat turnaround sheets (upload prefixes `321ee1e0…` clean-faced, red chest core; `2e13d4b2…` scarred) are both **Captain candidates, provisional until the Meshy library check is done**. Michael says one of them is a duplicate. The earlier mapping of the scarred trench-coat man to **the Warden is removed**: on all three boards the Warden is the **armored heavy**, not a trench-coat man. Whether the Warden's 3D model exists in Meshy is part of the same check (possibly not yet modeled).

### 18.2 Bailiff shield
On **board 3 (730ca8b4)** the Bailiff's riot shield is **drawn in his turnaround views** (front and side), i.e. fused into the character art. Use **boards 1 and 2** as the Bailiff's 3D source, where the shield is shown only in the separate weapon callout. The riot shield is its own prop either way (§19).

### 18.3 Open: Chief Jailer weapon
The three boards disagree:
| Board | Chief Jailer weapon |
|---|---|
| roster-board-1 | **Energy chain & gauntlet** |
| roster-board-2 | **Restraint hammer** |
| roster-board-3 | **Shock gauntlets** |
**Ask Michael which one.** All three would be separate props (§19).

### 18.4 Sampled enemy palette (from the roster boards)
| Role | Hex | Note |
|---|---|---|
| Main red (median) | **#A41615** | |
| Glow core | **#F43429** | emissive accents, weapon energy |
| Shadow red | **#7C0000** | |
| True crimson (reference only) | #DC143C | **not** the enemy red |

The enemy red sits at hue ≈ 0° (≈0.5°, pure warm red, a hair toward orange). Crimson sits at hue ≈ 348° (toward pink), so it is not a match. Use #A41615 / #F43429 / #7C0000 for enemy emissives and trims. Green stays the heroes' colour.

### 18.5 Animation sets
The boards show **16-bit sprite rows: Idle, Walk, Attack, Hurt, Fall** for every enemy. For the 3D battle scene:

| Enemy | 3D animation set needed | Suggested fighting style (matched to weapon) |
|---|---|---|
| Sentry-9 Patrol Drone | idle (hover), walk (hover drift), attack, hurt, fall | Hovers; darts in to jab with the stun prod, small arc flash on hit; fast and weak |
| Regulator Trooper | idle, walk, attack, hurt, fall | Rifleman: aims and fires from mid range, short burst |
| Rogue Service Unit | idle, walk, attack, hurt, fall | Lunges with the welding torch (flame jab / sweep); gripper claw grab as a secondary; repairs allies |
| **The Warden** (boss) | idle, walk, attack, hurt, fall, **room-stand loop** | Heavy two-handed overhead and side swings with the shock hammer/maul; ground slam (the every-3rd-turn heavy hit) |
| The Bailiff | idle, walk, attack, hurt, fall | Shield-and-baton riot fighter: raises the riot shield to guard, baton shock strike; slow tank |
| Security Hound | idle, walk, attack, hurt, fall | Quadruped pounce and bite, tail sting; very fast, two quick hits |
| The Auditor | idle, walk, attack (cast), hurt, fall | Caster: raises the staff, floating ledger opens and pulses; "Audit" wave hits the whole party |
| **Chief Jailer "Lockdown"** (boss) | idle, walk, attack, hurt, fall, **room-stand loop** | Depends on the weapon choice: chain swing / grab (energy chain), heavy hammer blow (restraint hammer), or close-range gauntlet punches with shock (shock gauntlets) |
| Honor Guard | idle, walk, attack, hurt, fall | Ceremonial duellist: cutlass slashes and lunges |
| The Marksman | idle, walk, attack (aim + fire), hurt, fall | Kneeling or standing sniper; long aimed shot, one target |
| **The Captain** (boss) | idle, walk, attack, hurt, fall, **room-stand loop** | Weapon TBD; style to match once Michael picks it |

Bosses also need a standing-in-their-room loop on the deck (visible boss with guards), separate from the battle idle.

## 19. Asset rule: weapons and shields are separate from characters (Michael, 2026-12-09)

Michael: "You can't attach shields, you have to do weapons separate from the characters."

**Rule:**
1. **Characters never have shields or weapons baked into the mesh.** This applies to generation (Meshy prompts / image inputs must show the character empty-handed, or with the weapon removed from the reference) and to any model picked from the library.
2. **Every weapon and shield is its own GLB**, attached **at runtime** to a hand or forearm bone. The clean Zamn rig uses Mixamo-style names: `mixamorig:LeftHand`, `mixamorig:RightHand`, `mixamorig:LeftForeArm`, `mixamorig:RightForeArm` (Three.js `GLTFLoader` strips the colon → `mixamorigLeftHand`).
3. Each prop has a **per-prop attach offset** (bone, position, quaternion, scale) in an attach table / JSON, fitted in bone-local space of the original glTF joint (not Blender bone matrices).
4. On-body costume details that are part of the body (Security Hound's stinger tail and jaws, the Rogue Service Unit's gripper claw, the Jailer's costume keys/chains) are not props.
5. Props can be swapped without touching the character: e.g. a disarmed or upgraded version.

### 19.1 Mr Zamn: clean model
- **Use:** `/workspace/pwdeck/zamn-meshy/mr_zamn_clean_12anim.glb` (41 MB, **not committed**; box-local reference only). Downloaded from Michael's Meshy account in the browser, 0 credits.
- Checked: **single mesh** (`output_unwrapped`, 10,360 tris), one skin, **24 joints** including `mixamorig:LeftForeArm`, `mixamorig:LeftHand`, `mixamorig:RightForeArm`, `mixamorig:RightHand`. **Shield-free**: empty fists and belt gear only.
- **12 animations:** `Running`, `Walking`, `Big_Wave_Hello`, `Block3`, `Burpee_Exercise`, `Casual_Walk`, `Dead`, `Gun_Hold_Left_Turn`, `Hit_Reaction`, `Run_and_Shoot`, `Run_to_Walk_Transition`, `Standard_Forward_Charge_inplace`.
- **Replaces** the earlier pick of repo `public/assets/models/mr_zamn.glb` @ `26aacab` (§17.3): all repo versions (26aacab, 6268b28, 358c806) have the shield fused.

### 19.2 Shield prop: done (Blender pipeline)
- **Shield GLB:** `/workspace/blender-props/exports/zamn_shield.glb` (1.6 MB, 7,288 tris, validator clean), made headless in Blender 4.2 with CC0 textures; attach data `/workspace/blender-props/exports/zamn_shield_attach.json`; pipeline notes `/workspace/blender-props/PIPELINE-NOTES.md`. **Reference only, not committed.**
- Shield local frame: origin = grip-bar centre (fist), face normal +Z, logo-up +Y = forearm axis. Ø 0.751 m.
- Mount: bone **`mixamorigLeftForeArm`**, position **(-4.2865, 30.3849, -1.8103)**, quaternion (x, y, z, w) **(0, -0.83336, 0, 0.55273)**, **scale 100** (the Zamn `Armature` node has scale 0.01, so bone units are cm). Alternative on `mixamorigLeftHand`: pos (-5.6374, 5.263, 3.3417), quat (0.20742, -0.6255, -0.06328, 0.74948), scale 100 (wrist bend tilts it).

### 19.3 Per-prop attach offset table
| Prop | Owner | Bone | Position (bone-local) | Quaternion xyzw | Scale | Status |
|---|---|---|---|---|---|---|
| Zamn shield (`zamn_shield.glb`) | Mr Zamn (brig prisoner, §17) | `mixamorigLeftForeArm` | (-4.2865, 30.3849, -1.8103) | (0, -0.83336, 0, 0.55273) | 100 | Done (Blender) |
| Stun prod | Sentry-9 | right-side weapon mount / hand | TBD | TBD | TBD | Not built |
| Energy rifle | Regulator Trooper | two-hand: `RightHand` (+ left-hand IK) | TBD | TBD | TBD | Not built |
| Welding torch | Rogue Service Unit | right arm | TBD | TBD | TBD | Not built |
| Shock hammer / maul | The Warden | two-hand: `RightHand` | TBD | TBD | TBD | Not built |
| Riot shield | The Bailiff | `LeftForeArm` (same mount as Zamn's shield, refit) | TBD | TBD | TBD | Not built |
| Shock baton | The Bailiff | `RightHand` | TBD | TBD | TBD | Not built |
| Data / ledger staff | The Auditor | `RightHand` | TBD | TBD | TBD | Not built |
| Floating ledger book | The Auditor | floats beside the staff (anchor on chest/staff, not a hand bone) | TBD | TBD | TBD | Not built |
| Jailer weapon (OPEN: chain & gauntlet / restraint hammer / shock gauntlets) | Chief Jailer | TBD | TBD | TBD | TBD | Waiting on Michael |
| Energy cutlass | Honor Guard | `RightHand` | TBD | TBD | TBD | Not built |
| Precision rifle | The Marksman | two-hand: `RightHand` | TBD | TBD | TBD | Not built |
| Captain weapon | The Captain | TBD | TBD | TBD | TBD | TBD |

Each enemy model must be checked for the same bone naming; offsets are per character because bone scale and hand size differ.

### 19.4 Open questions
1. **Chief Jailer weapon:** energy chain & gauntlet, restraint hammer, or shock gauntlets? (§18.3)
2. **Captain weapon:** TBD, and which trench-coat sheet is the Captain (both provisional until the Meshy library check).
3. **Warden:** confirm his 3D model exists in the Meshy library (possibly not yet modeled).
4. Captain's boss-stage guards: 4 guards at 0.65× stats, or 2 full-strength guards (§6).
