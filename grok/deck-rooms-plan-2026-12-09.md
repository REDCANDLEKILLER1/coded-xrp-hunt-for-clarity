# CODED: XRP — Part Two, the boarded warship: room-by-room layout, RPG layer and dressing plan

**Date:** 2026-12-09 (CT) · **Author:** Silka (Grok Bot), for Coded Game Grok / Michael Nappier
**Status:** PLAN ONLY. Nothing in the repo was changed, committed or pushed. Read-only against `REDCANDLEKILLER1/coded-xrp-hunt-for-clarity`.

**Sources read (all at the commits named):**
- `muse/rck-empty-mothership @ 783608c` (PR #165): `src/game/definitive/DeckPlans.ts` (95 lines), `BoardingScene.ts` (1257 lines), `BoardingLayout.ts`, `CapitalHangarPreview.ts`, `boarding-deck.json`, `GraphicsQuality.ts`, `MeshRuntime.ts`, `WarshipDeckMap.ts`, `DeckMapGeometry.ts`, `scripts/validate-three-decks.mjs`, `docs/deck-plan-draft-2026-12-05.md`, `docs/definitive/MASTER_PLAN.md`, `Dialogue.ts`.
- `grok/playtest-findings-2026-11-28` : `playtest-findings-2026-11-28.md`, `elevator-animation-spec-2026-12-09.md`, `design-spec-2026-11-29.md`, screenshots `deck-deck2-rck-core-desktop.jpg`, `deck-deck3-captains-ready-room-desktop.jpg`.
- **`grok/rpg-battle-spec-2026-12-09.md` did NOT exist on that branch when I checked (2026-12-09 ~7:45 PM CT).** The RPG layer below therefore uses only the terms already in the deck-plan draft and Michael's relayed decision (random encounters via a hidden step counter, visible staged bosses with guards, menu battle, XP/levels/items, pilot + RCK party). I do **not** design battle mechanics. Every term I had to invent is marked **[TERM?]** so it can be renamed to the battle spec in one pass.

**How to read the room entries.** Coordinates are DeckPlans.ts coordinates (x = east/west, z = along the spine, +z toward the elevator lobby at (0,40)). Deck 2/3 coordinates are the **proposed (Tier 1)** ones from §2.3 unless marked "current". Y is metres above that deck's floor (deck n floor = (n-1)·6 m).

---

## 0. Five-line summary

1. **No room in `DeckPlans.ts` is under 8 m on its short side, and there are no corridors at all.** Rooms abut edge to edge and are joined by 3.6 m door apertures. So "too narrow" is really about *dressed* pass-through rooms (8–10 m deep), a 1 m wing/atrium overlap, and 1.25 m walls under 3.3 m door frames.
2. **Resizes (Decks 2–3 only, Tier 1, data edit):** `d2_brig` 14×10→16×12, `d2_armory` 18×10→18×12, `d3_chart` 12×8→12×10, `d3_ready` 12×8→12×10, plus wings `d2_medbay`/`d2_quarters` moved x ±18→±19 to remove a 1 m overlap. Elevator stays (0,40); decks stay 6 m apart. Optional Tier 2 adds 3.6 × 4 m link corridors.
3. **Hero props:** 20 rooms × exactly one Meshy hero prop (ready-to-paste, ≤800 characters, `meshy-t2.5` + `meshy-7` PBR textures), plus two shared kit props (save beacon, lockbox chest). Theme: Regulator red-candle propaganda (REDCANDLEKILLER as the wanted poster, XRPMan defaced over it), XRPL ledger/trustline/escrow/freeze/clawback motifs, comic-panel decals authored by Michael.
4. **RPG layer:** every room tagged SAFE/ENCOUNTER with danger 1–5 and a suggested walked-metres-per-battle; 7 save points; 3 staged bosses (Ledger Warden / Chief Jailer / Captain) with boss + 2–4 guard floor plans and sightlines; chest and pickup lists; a Level 1→~20 curve across the three decks.
5. **Look:** baked neutral GI/AO lightmaps + a handful of realtime lights, HDR bloom (emissives only), baked AO + optional N8AO on desktop, a "restored/green" second lightmap only on story rooms, and a phone tier at ≤90 draw calls, 1024 textures, no shadows. The existing renderer has **no post-processing**, and every room carries its own `PointLight` (8 per deck) which is the main phone cost today.

---

## 1. What the code actually says (verified) and where it contradicts the brief

| # | Brief / draft said | `783608c` actually has | Impact |
|---|---|---|---|
| C1 | "Corridors about 3 m wide" are too narrow | **There are no corridors.** `DeckPlans.ts` is only rooms + doors. Doors are `width: 3.6` (`DeckPlans.ts:23`), rooms touch edge to edge. | Nothing to flag as a narrow corridor. The 3.6 m door is already wider than 3 m. §2 proposes optional real corridors. |
| C2 | "Rooms feel too narrow" | Smallest short side is **8 m** (`d3_chart`, `d3_ready`); next are 10 m (`d2_brig`, `d2_armory`; Deck 1 `security`, `command`). Nothing is under 8. Many rooms exceed 12 m (hangar, atriums, bridge, mess, core). | The numeric rule is not violated. Narrowness comes from dressing + low walls + camera (§2.1). |
| C3 | Deck 3 "bridge 24×18 at z=12, chart z=-2, ready z=29" (`deck-plan-draft-2026-12-05.md`) | Code: `d3_bridge` **24×24 at z=15**, `d3_chart` (0,-1), `d3_ready` (0,31) (`DeckPlans.ts:61-63`). Findings doc already says 24×24. | The code, not the draft, is authoritative. `validate-three-decks.mjs:44` pins `room('d3_bridge', '02 · THE BRIDGE', 0, 15, 24, 24)`. |
| C4 | Deck 2 "mirrors Deck 1's spine" (`DeckPlans.ts:31`) | It does, with one difference: Deck 1's first room is the 74×92 hangar at (0,-65); Deck 2's first is a 16×18 mess hall at (0,-28). Deck 1's JSON "arrival bay" (16×18 at z=-28) is **overridden** by `CAPITAL_HANGAR` (`CapitalHangarPreview.ts:9-12`). | Any Tier 1 shift on Deck 2 breaks the exact mirror with Deck 1's spine rooms. I judge that acceptable; flagged in §2.3. |
| C5 | Side rooms sit beside the atrium | **Wings overlap the atrium by 1 m.** Atrium is x ±12; `engineering`/`cache` and `d2_medbay`/`d2_quarters` are x ±18, width 14, so their inner faces are at ±11. The wall builder only cuts a doorway where `|door.x − wallX| < .22` (`BoardingScene.ts:94-96`), so the wing's inner wall at ±11 is **not cut**: a solid 1.25 m wall segment stands 1 m inside the atrium directly in the doorway line. (Movement still works because collision is room bounds, not meshes.) | **Found by reading the code and re-running the wall-cut rule in a script; not yet seen on screen.** Check in `/?review=walkthrough` at (±11, 0) on Decks 1 and 2. Fix in §2.3 (Deck 2) and §2.5 (Deck 1). |
| C6 | Walls | `buildEmptyWalkthroughRoom`: wall height **1.25 m** (2.8 m hangar), no ceilings (`BoardingScene.ts:92`). Door frame is scaled 7.2×5×0.8 of a 1×0.655×0.513 GLB = **7.2 m wide, 3.28 m tall** (`:203`). | The frame towers over the walls (see `deck-deck2-rck-core-desktop.jpg`). "Real proportions" needs real wall height + a cutaway rule (§2.4). |
| C7 | Camera | Follow camera sits at `hero + (sin(yaw)·8.3z, 5.4z, −cos(yaw)·8.3z)` with yaw **0** by default and RESET VIEW also sets yaw 0 (`BoardingScene.ts:819-821, 553`). So the camera is always on the **−z** side looking **+z**. | On Deck 1 progress runs +z (away from the camera, boss visible ahead). On **Decks 2 and 3 the player arrives at z=40 and progress runs −z, toward the camera**, so the brig and the bridge would sit behind the near walls and the foreground door frames. §3.5 fixes this with a per-deck default yaw of π. |
| C8 | Brig prisoner "Mr Zamn or Corn" (draft) | `Dialogue.ts:zamn` + `boarding-deck.json crew.rescue [3,-3]` already put **Mr Zamn** with the player in Deck 1's Security Atrium. `MASTER_PLAN.md §11` says Corn is "met physically in Mars relief work" and Mr Zamn "meet aboard the Warship securing survivors". | Either choice contradicts canon. §4.4 recommends a third option (an unnamed crew prisoner who rides with RCK as a cameo) and keeps the slot parametric. **Needs Michael's call.** |
| C9 | Brig boss location | `DeckPlans.ts:33` says the Chief Jailer is staged **outside** the brig; the draft says he **stands in** the brig. | Plan puts him inside the brig between the player and the mess hall (see §4.3). |
| C10 | "RCK fights as a party member" vs "RCK lives in the RCK Core on Deck 2" | RCK is absent from the deck today (`playtest-findings` §"Carry-over"). "RCK" is the wingman/AI (REDCANDLEKILLER). | If he is a two-person party from the start, the Deck 2 core can't be where he *joins*. §4.4 treats the core as his home server + an upgrade beat. **Needs Michael's call.** |
| C11 | `VESSEL_EMPTY` / peaceful mode | Peaceful mode has no enemies, no damage, and upper-deck movement ignores obstacles (`BoardingScene.ts:796`). | Chests, save pedestals and boss stages need real colliders on Decks 2–3 before they are solid. The step counter has to hook the same movement loop. |
| C12 | Lobby naming | Deck 1 elevator room id is still **`bridge`** (title patched to "08 · ELEVATOR LOBBY" only in `DeckPlans.ts:26`); HUD and map still print "08 · WARSHIP BRIDGE" (findings bug 4). | Use id `bridge` in code; call it "Elevator Lobby" in design. |
| C13 | Ceiling/stack | Deck spacing 6 m, slab drawn at y −0.13 (0.25 thick). | Usable ceiling is about 5.4 m after floor/ceiling slabs. Use **4.5 m** clear ceilings so lights/pipes have headroom (§2.4). |

Elevator/lift facts used throughout (from the elevator spec): all three lobbies are 10×10 at (0,40), the **only** door is the south door at z=35, and the lobby doubles as the car.

---

## 2. Proportions

### 2.1 The rule I applied
- **Corridor:** 3.6 m clear (the Meshy blast-door frame's opening is ~3.6 m at scale 7.2; a true 3.0 m corridor would be narrower than its own door. If Michael wants exactly 3.0, scale the door frame x to 6.0, one constant at `BoardingScene.ts:203,508`).
- **Room:** 8–12 m on the short side. Hubs and set pieces (hangar, atriums, core, bridge, mess) may exceed that on their long side.
- **Dressed pass-through room** (doors on opposite walls) needs depth **≥ 12 m**: 3.6 m lane + two 2.5 m prop bands + about 1.7 m margin each side. That is my judgement call, stated so it can be argued with. 8 m rooms leave 0.2 m beyond the door width once props go in.
- **Clear lane:** every dressed room keeps a ≥3.6 m clear path door-to-door and ≥3 m around any chest, save beacon, or stage.
- **Phone portrait check:** at the default camera (FOV 43°, ~10 m to the hero) the visible width in portrait is about 4–5 m. A 3.6 m lane fills most of the screen; keep props out of the lane.

### 2.2 Flags: every room and corridor under the rule

| Deck | Id | Current (w×d @ x,z) | Problem | Proposed (Tier 1) |
|---|---|---|---|---|
| 2 | `d2_brig` | 14×10 @ 0,-14 | 10 m deep pass-through that must also hold a cell block, a boss and 2–4 guards | **16×12** @ 0,-17 |
| 2 | `d2_armory` | 18×10 @ 0,14 | 10 m deep, racks on both long walls | **18×12** @ 0,13 |
| 2 | `d2_medbay` | 14×12 @ -18,0 | 1 m overlap into the atrium, doorway wall not cut (C5) | 14×12 @ **-19**,-2 (size kept) |
| 2 | `d2_quarters` | 14×12 @ 18,0 | same | 14×12 @ **19**,-2 (size kept) |
| 3 | `d3_chart` | 12×8 @ 0,-1 | 8 m deep: dressing leaves a 0.2 m margin | **12×10** @ 0,-4 |
| 3 | `d3_ready` | 12×8 @ 0,31 | same | **12×10** @ 0,30 |
| 1 | `security` | 14×10 @ 0,-14 | 10 m deep pass-through | 14×12 — **defer, see §2.5** |
| 1 | `command` | 18×10 @ 0,14 | 10 m deep pass-through | 18×12 — **defer, see §2.5** |
| 1 | `engineering` / `cache` | 14×12 @ ∓18,0 | 1 m atrium overlap (C5) | x ∓19 — defer, §2.5 |
| all | doors | 3.6 m | fine (≥3.0) | unchanged |
| all | corridors | **none exist** | — | optional Tier 2, §2.6 |

Not flagged (inside the rule or deliberately big): `d2_mess` 16×18, `d2_atrium` 24×18, `d2_core` 16×16, `d3_bridge` 24×24, lobbies 10×10, the 74×92 hangar.

### 2.3 Tier 1 — proposed `DeckPlans.ts` for Decks 2 and 3 (data-only)
Elevator lobby stays (0,40) 10×10. Because the lobby end is pinned, the extra depth is taken from the south end, so every spine room south of the core shifts.

```ts
// Deck 2 — CREW DECK (proposed). z ranges tile edge to edge: -41..-23 | -23..-11 | -11..7 | 7..19 | 19..35 | 35..45
const deck2Rooms = [
  room('d2_mess',     '01 · MESS HALL',     0,  -32, 16, 18),
  room('d2_brig',     '02 · THE BRIG',      0,  -17, 16, 12),   // was 14×10 @ z-14
  room('d2_atrium',   '03 · CREW ATRIUM',   0,   -2, 24, 18),   // was z 0
  room('d2_medbay',   '04 · MED BAY',     -19,   -2, 14, 12),   // was x -18, z 0
  room('d2_quarters', '05 · CREW QUARTERS',19,   -2, 14, 12),   // was x  18, z 0
  room('d2_armory',   '06 · ARMORY',        0,   13, 18, 12),   // was 18×10 @ z14
  room('d2_core',     '07 · RCK CORE',      0,   27, 16, 16),   // unchanged
  room('d2_elevator', '08 · ELEVATOR LOBBY',0,   40, 10, 10),   // unchanged
];
const deck2Doors = [
  door('d2_mess','d2_brig',        0, -23,'z'),
  door('d2_brig','d2_atrium',      0, -11,'z'),
  door('d2_atrium','d2_medbay',  -12,  -2,'x'),
  door('d2_atrium','d2_quarters', 12,  -2,'x'),
  door('d2_atrium','d2_armory',    0,   7,'z'),
  door('d2_armory','d2_core',      0,  19,'z'),
  door('d2_core','d2_elevator',    0,  35,'z'),
];
// Deck 3 — BRIDGE DECK (proposed). z ranges: -9..1 | 1..25 | 25..35 | 35..45
const deck3Rooms = [
  room('d3_chart',    '01 · CHART ROOM',            0,  -4, 12, 10),   // was 12×8 @ z-1
  room('d3_bridge',   '02 · THE BRIDGE',            0,  13, 24, 24),   // was z 15 (size kept)
  room('d3_ready',    '03 · CAPTAIN’S READY ROOM',  0,  30, 12, 10),   // was 12×8 @ z31
  room('d3_elevator', '04 · ELEVATOR LOBBY',        0,  40, 10, 10),
];
const deck3Doors = [
  door('d3_chart','d3_bridge', 0,  1,'z'),
  door('d3_bridge','d3_ready', 0, 25,'z'),
  door('d3_ready','d3_elevator',0, 35,'z'),
];
```
Why the brig is 16 wide: it matches the mess hall (16) so the south wall of the brig and the north wall of the mess line up, and it gives the cell block 4 m of width while leaving 12 m clear for the boss stage (§4.3).

**Tests/files this touches:** `scripts/validate-three-decks.mjs:44` (pins `room('d3_bridge', …, 0, 15, 24, 24)`; update to `0, 13`); `WarshipDeckMap.ts`/`DeckMapGeometry.ts` compute bounds from the data (no hard-coded extents, so no change); the 130×170 minimap in `paintWalkthroughHUD` also derives from the data. `ELEVATOR_ROOM_IDS` and the elevator spec's `ELEVATOR_DOOR_Z = 35` are unchanged.

### 2.4 Wall height, ceilings and the cutaway rule (needed for "real proportions")
- **Walls:** raise from 1.25 m to **4.5 m clear** (floor to ceiling underside). Door frame stays 3.3 m tall + a 1.2 m lintel band. Slab above: 0.5 m (total 5.0 m of the 6.0 m deck pitch, leaving 1.0 m for service plenum under the next floor).
- **Cutaway:** the camera sits 5.4 m up and 8.3 m back, so full-height walls between camera and hero must go. Per wall, set a `uCut` that lerps the wall height from 4.5 m to 1.0 m (or dithers alpha) when `dot(wallNormal, cameraForward) > 0.3`; do it per camera yaw so orbiting works. Doors, hero and the room's floor are never cut. The ceiling slab is not rendered at all in the walkthrough camera (it is a dollhouse).
- **Hangar:** 74×92 keeps its 2.8 m perimeter wall plus a 6 m rear bulkhead; as it sits under Deck 2's mess hall it must clear **5.0 m max** anywhere under the Deck 2 footprint (z −41..−19 on the proposed plan). The Striker is a ~9 m craft and fits.
- **Door frame:** raise the frame mount to `y = 1.65` as now but add a header plane 3.3→4.5 m on the wall so the opening reads as a door in a wall, not a gate in a fence.

### 2.5 Deck 1 (flag only; I recommend deferring)
Deck 1 rooms come from `boarding-deck.json`, which the quest code, the landing plan, the Blender build scripts and combat-era tests also read. Changes there are higher risk than Decks 2–3. If done, keep the same method: pin lobby `bridge` at (0,40); `core` 19..35 (unchanged); `command` 18×12 @ z=13 (7..19); `rescue` 24×18 @ z=-2; `security` 14×12 @ z=-17; hangar door at z=-23, so `CAPITAL_HANGAR.z` becomes −69 (92 deep); wings x ∓19 @ z=-2. Everything else in this document works unchanged on either Deck 1.

### 2.6 Tier 2 (optional): real 3.6 m link corridors
Insert a 3.6 m wide × **4 m** long corridor room wherever two spine rooms currently touch, with a door at each end. It costs +20 m on Deck 2's spine, +12 m on Deck 3's. Sizes of the real rooms are unchanged from Tier 1; only z shifts. Corridor ids: `d2_cor_mb`, `d2_cor_ba`, `d2_cor_aa`, `d2_cor_ac`, `d2_cor_cl`, wings `d2_cor_w`/`d2_cor_e`.

| Deck 2 (Tier 2) | x | z | w×d |
|---|---|---|---|
| d2_mess | 0 | -52 | 16×18 |
| d2_cor_mb (mess↔brig) | 0 | -41 | 3.6×4 |
| d2_brig | 0 | -33 | 16×12 |
| d2_cor_ba (brig↔atrium) | 0 | -25 | 3.6×4 |
| d2_atrium | 0 | -14 | 24×18 |
| d2_cor_w / d2_cor_e | ∓14 | -14 | 4×3.6 |
| d2_medbay / d2_quarters | ∓23 | -14 | 14×12 |
| d2_cor_aa (atrium↔armory) | 0 | -3 | 3.6×4 |
| d2_armory | 0 | 5 | 18×12 |
| d2_cor_ac (armory↔core) | 0 | 13 | 3.6×4 |
| d2_core | 0 | 23 | 16×16 |
| d2_cor_cl (core↔lobby) | 0 | 33 | 3.6×4 |
| d2_elevator | 0 | 40 | 10×10 |

| Deck 3 (Tier 2) | x | z | w×d |
|---|---|---|---|
| d3_chart | 0 | -16 | 12×10 |
| d3_cor_cb | 0 | -9 | 3.6×4 |
| d3_bridge | 0 | 5 | 24×24 |
| d3_cor_br | 0 | 19 | 3.6×4 |
| d3_ready | 0 | 26 | 12×10 |
| d3_cor_rl | 0 | 33 | 3.6×4 |
| d3_elevator | 0 | 40 | 10×10 |

Doors then sit at the corridor ends (e.g. Deck 2: z=35 stays the lobby door; the elevator spec's tagged door is still the one at z=35). Corridors are ENCOUNTER zones at the **lower** of their neighbours' danger, with no encounter inside 2 s of a door (§3). Use Tier 2 only if Michael wants the "ship, not a floor plan" feel; the plan below is written for Tier 1 and is valid for Tier 2 after substituting z.

---

## 3. RPG layer: how the plan tags rooms (terms to be matched to the battle spec)

Michael's decision: on-foot decks are an FF7-style RPG. Hidden step counter random battles, visible staged bosses with guards, menu battle with filling turn bars, XP/levels/items, a two-person party (pilot + RCK), progression separate from flight. This section is **level design only**: where, how often, what is there. Mechanics (turn bars, damage, XP values, enemy stats) belong to `grok/rpg-battle-spec-2026-12-09.md`, which was not yet on the branch when I wrote this.

### 3.1 Tags
- **SAFE:** no encounters, ever (lobbies/elevator car, save points, med bay, RCK core, post-boss reward rooms).
- **ENCOUNTER (danger 1–5):** the hidden step counter runs. Danger sets how often.
- **BOSS ROOM:** staged group is visible; **no random encounters inside until the boss is beaten** (the fight starts when the player walks up, per the draft). After the boss it flips to SAFE.

### 3.2 Danger → suggested step-counter rate [TERM?]
Hero speed is 4.2 m/s (`BoardingScene.ts:795`). I give rates in **metres walked** and seconds so the battle spec can convert to whatever a "step" is. Counter only advances while the hero actually moves; it never advances in SAFE tags.

| Danger | Avg. metres walked per battle | ≈ seconds of walking | Feel |
|---|---|---|---|
| 1 | ~140 m | ~33 s | rare, tutorial pacing |
| 2 | ~100 m | ~24 s | relaxed |
| 3 | ~75 m | ~18 s | steady |
| 4 | ~55 m | ~13 s | tense |
| 5 | ~40 m | ~10 s | grind / "you shouldn't be here yet" |

Suggested guard rails (level design, not mechanics): no battle within the first **15 m** after a save, a battle, a door crossing, or a deck change; a minimum of 15 m between battles even on a bad roll; encounters never trigger while a door is mid-slide or inside an elevator ride.

### 3.3 Save points, chests, pickups (shared kit)
- **Save point = "LEDGER CLOSE BEACON" [TERM?]:** a 1.2 m pedestal that pulses a green ring on every simulated **ledger close** (every ~4 s, the same heartbeat that pulses emissives all over the deck). Standing within 1.5 m = SAFE bubble + interact. Theme: a save is a validated ledger close, the ship's checkpoint. Meshy prompt in §3.6.
- **Chest = "SEIZURE LOCKBOX":** 1.1×0.7×0.7 m, red customs seal that turns green when opened; two meshes (body + lid) so the lid can animate open/close like the Silka chests. Contents below are **placeholders**, named in the game's own voice, to be renamed to the battle spec's item list.
- **Pickup = glint on floor** (no chest): flavour/consumable; ≤2 per room.
- **Placeholder item names:** consumables LIQUIDITY CELL / CELL+ / FULL RESERVE (heal tiers), DROP VIAL (a "drop" is 1/1,000,000 of an XRP, so the resource item), TRUSTLINE PATCH (cure), LEDGER RESTORE (revive), ESCROW CHARGE (offensive throwable). Gear: CLAWBACK GAUNTLET, NO-RIPPLE BOOTS, FREEZE-PROOF VISOR, RESERVE PLATE, LEDGER SHIELD (the quest already names it as the Core's reward), and currency **DROPS**. Key items: AUTHORITY CHIP, JAILER'S CLEARANCE TAG, ROUTE LEDGER.
- **Counts per deck:** D1 8 chests (incl. one that appears after the Warden) + 4 pickups (+1 flavour note) · D2 9 chests + 5 pickups · D3 6 chests + 2 pickups. Boss drops are listed with the boss.

### 3.4 Boss floor-space rule
Boss stage needs **boss footprint 3×3 m + 2–4 guards at 1.5 m each with 1.5 m gaps**, so a staged group is about **10 m wide × 5 m deep**, plus **≥8 m of clear approach in line of sight** from the entry door. All three boss rooms below meet this (§4.3). The group stands **between the player and the next door**, so the fight is unavoidable but visible well before the trigger distance (suggested trigger ~6 m).

### 3.5 Camera and sightlines (the Decks 2–3 problem)
The follow camera is always on the −z side looking +z (C7). Deck 1's progress runs +z, so the Warden is ahead and visible. **On Decks 2 and 3 progress runs −z**, toward the camera, so staged bosses sit behind the near wall and the foreground door frame. Fixes, in order of cost:
1. On `rideToDeck` to deck 2/3 set `walkthroughYaw = Math.PI` (camera on +z looking −z). Make RESET VIEW restore the **per-deck** default yaw, not 0 (`BoardingScene.ts:553`).
2. Cutaway walls (§2.4) so the near wall never hides a boss.
3. Boss stages sit on a 0.15 m dais with a floor-inlaid light strip so the group reads from 10+ m.

### 3.6 Shared kit Meshy prompts (these are not "hero props"; every room still has exactly one hero)
Common request body for **every** prop in this document (Meshy v2 text-to-3D, one-call; docs checked 2026-12-09):
```json
{ "ai_model": "meshy-t2.5", "target_polycount": <N from each entry>, "should_texture": true,
  "texture_model": "meshy-7", "enable_pbr": true, "texture_resolution": "2k",
  "origin_at": "bottom", "auto_size": false, "prompt": "<paste>" }
```
Notes: (a) the API's prompt limit is **800 characters**; every prompt below is under that, including its style suffix. (b) `meshy-t2.5` is a "Smart Topology" model, triangles only, `target_polycount` 100–30000. (c) The docs say preview/refine (`mode`) stops working **2027-03-15** and `meshy-7` as a *generation* model retires **2026-12-31** (it stays as a *texture* model), so use the one-call form above and **do not** put `meshy-7` in `ai_model`. (d) Meshy does not guarantee real-world size: rescale in `gltf-transform`/Blender to the metre size given per prop. (e) Master plan §6: no generated lettering in textures; every text/logo/poster is a separate authored decal (§4.2), so each prompt says "no text".

**Save beacon** (target_polycount 3500, 1.2 m tall × 0.8 m wide):
```
A 1.2 m tall waist-high save pedestal, octagonal gunmetal base, a vertical glass cylinder in the middle with a softly glowing green ring floating inside it, small amber status lights and brass inlay on the base, cable conduits at the foot. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
```
**Lockbox chest** (target_polycount 2800, 1.1 × 0.7 × 0.7 m; ask for lid separate or split in Blender):
```
A 1.1 m wide military lockbox chest, dark steel body with red painted stripes, thick hinges and corner guards, a rectangular red customs seal over the latch, rubber feet, the lid slightly separate from the body so it can open on a back hinge. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
```

---

## 4. World, crew story, motifs, boss stages, open decisions

### 4.1 The crew story (one paragraph the whole plan hangs on)
The warship belonged to the **Directorate's Regulatory Fleet** (master plan: "the Suits", the "Clarity Act", absurd corporate language). Its job was **market correction**: its Compliance Wing flew sorties that "corrected" red candles into existence, seized trustlines, froze districts' liquidity and filed it as *protection*. When XRPMan disabled and boarded her, the crew **abandoned ship mid-shift**; what is left is a lived-in bureaucracy: meals half eaten, tickets still counting up, forms still stamped PENDING. Three beats climb the ship: **Deck 1 the sortie machine** (hangar, checkpoint, ledger core), **Deck 2 the people** (mess, bunks, brig, med bay, armory, and RCK, the ship's computer, that the Fleet had kept in a cage), **Deck 3 the brass** (chart room with the route ledger, a captain who collected candles like trophies). Satire only, fictional, no claim about any real law or agency (master plan §7).

**Faction colour rule (master plan §6):** red `#ff351e` = hostile/corrupted, green `#00ff00` = liquidity/XRPMan/restored systems. Dressing starts **red (captured)**; chosen story rooms flip to **green (restored)** at beats; do not repaint everything at once.

### 4.2 Motif kit and decal/poster atlas (authored, not Meshy)
**Red-candle propaganda (Regulator side):** the red candle is the Fleet's brand: "RED CANDLES KEEP YOU SAFE". **REDCANDLEKILLER** is the bogeyman on the wanted posters, and XRPMan's crew defaces them with green marker. **Michael's comic art:** posters and wall murals use his panel language: inked outlines, halftone, caption boxes, speech bubbles, a bold sound-effect lettering style. **XRPL motifs** (ledger, trustline, escrow, freeze, clawback, tickets, result codes) appear as props, signs and light behaviour. XRPL terms used: trustline (limit gauge between two accounts), ledger close (~3–5 s heartbeat), escrow (time-locked vault), payment channel, AMM pool (two tanks and a token ring), DEX order-book ladders, Tickets (queue numbers), authorized trustline / freeze / clawback, validators and amendment voting, reserves, drops, and real transaction result codes as signage (`tesSUCCESS`, `tecPATH_DRY`, `tecNO_PERMISSION`, `tecUNFUNDED_PAYMENT`, `tecFROZEN`, `tecNO_LINE`, `tefPAST_SEQ`, `tecDST_TAG_NEEDED`). Motifs are decoration, not claims.

**Decal sheet to author (2048² atlas, 16 cells of 512², one material for the whole ship):**
| Cell | Content | Used in |
|---|---|---|
| P01 | WANTED: REDCANDLEKILLER, with a green X marker slash | security, atrium, quarters, ready room |
| P02 | "RED CANDLES KEEP YOU SAFE", candlestick chart falling | hangar, mess, atrium, bridge |
| P03 | "YOUR REQUEST FOR CLARITY IS PENDING REVIEW" | command, security, lobby |
| P04 | "REPORT UNAUTHORIZED TRUSTLINES" comic-strip panel | security, quarters |
| P05 | XRPMan comic cover (hidden pin-up in a bunk) | quarters, mess |
| P06 | "NOW SERVING 4,812" ticket-queue sign | security, brig |
| P07 | "DAYS SINCE LAST UNFROZEN ASSET: 0" counter | engineering, brig |
| P08 | "MIND THE RIPPLE" safety poster (No Ripple flag) | engineering, mess |
| P09 | Crew-of-the-Month portraits (faceless silhouettes) | lobby 2, mess |
| P10 | Seized-districts map with red pins | cache, chart room |
| P11 | Result-code sign set (tec/tef/tes plates) | doors, med bay, brig, core |
| P12 | Comic SFX set: KRAKOOM / CLUNK / STAMP! | armory, command, bridge |
| P13 | Bounty board for named "dangerous clarity agents" | armory, ready room |
| P14 | Genesis account easter egg plaque `rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh` (the XRPL genesis account, verify before shipping) | RCK core |
| P15 | Green restoration tags "RESTORED BY XRPMAN" | all rooms, toggled by state |
| P16 | Blank clean-wipe cell (grime/ledger-number scrolls) | everywhere |

### 4.3 Boss stages (floor plans)
All three bosses stand between the player and the next door, on a 0.15 m dais with a floor strip, guards in an arc. Positions are in DeckPlans coordinates (Tier 1). Boss names and level checks come from the draft: Warden ~5, Jailer ~12, Captain ~20.

| Boss | Room | Boss at | Guards (2–4) at | Entry/trigger | Approach in sight |
|---|---|---|---|---|---|
| **The Ledger Warden** (the Core's guardian, "protective custody" incarnate) | `core` (D1) 16×16 @ 0,27 | (0, 31.5) | G1 (-4.5, 29.5), G2 (4.5, 29.5); **2 guards** | player enters from door (0,19); trigger at z≈25 | ~12 m straight line |
| **The Chief Jailer** (runs the brig; keycard carrier) | `d2_brig` 16×12 @ 0,-17 | (2, -19.5) | G1 (-1.5,-16.5), G2 (5.5,-16.5), G3 (2,-22.5); **3 guards** | from door (0,-11); trigger at z≈-14 | ~8.5 m, visible earlier through the opening door |
| **The Captain** | `d3_bridge` 24×24 @ 0,13 | (0, 6.5) on a 3 m round dais | G1 (-4.5,9.5), G2 (4.5,9.5), G3 (-7.5,6), G4 (7.5,6); **4 guards** | from door (0,25); trigger at z≈14 | ~18 m, whole bridge in view |

**Boss drops (placeholders):** Warden → LEDGER SHIELD (named in the quest) + AUTHORITY CHIP (powers the Deck-1 lift, per findings design read #2). Jailer → JAILER'S CLEARANCE TAG (unlocks the DECK 3 button in the Deck-2 lift panel) and frees the prisoner. Captain → ROUTE LEDGER (master plan: "That ship has the route ledger"; Stone: "Don't destroy it"), then bridge payoff, RCK claims the ship.

### 4.4 Open decisions for Michael (the plan keeps each slot parametric)
1. **Brig prisoner (C8).** Both named options contradict canon. Recommended: an unnamed Fleet-trained **crew medic** who joins as a non-party cameo and opens the med bay's heal pod for free; if Michael insists on Zamn, delete Deck 1's Zamn meeting and re-stage it here; if Corn, move his Mars meeting.
2. **RCK as party member (C10).** Recommended: RCK is in the party from level 1 (voice + hovering drone); the Deck 2 **RCK Core** is his home server and a one-time **upgrade beat** (new abilities), not his join point.
3. **Which way is "forward" on the ship?** The draft says the bridge is at the "front", yet the chart room is "behind" it at lower z while the ready room and lobby are higher z. I did not rely on it: the bridge has panoramic viewports on its **east and west** walls only.
4. **Deck 3 level span.** Boss levels ~12 → ~20 on a ~50 m deck forces grinding. §6 proposes a designed grind lane (a ~45 m serpentine in the north half of the bridge, outside the Captain's trigger radius) with a save point one room away; alternatively lower the Captain's level check.

---

## 5. Decks, rooms, hero props

Every Meshy prompt ends with the same style suffix (already included so it can be pasted as-is). `target_polycount` is for `meshy-t2.5`; ship **LOD0 ≤ the budget given**, and a **LOD1 at ≈ 35%** for the phone tier (§7). "Hero prop" is the single room-defining Meshy set piece; save beacons and lockboxes are shared kit and do not count.

Entry format: **tag · size/position · crew story · hero (prompt) · supporting props · light/material · RPG (saves, chests, pickups, boss)**.

### 5.1 DECK 1 — HANGAR DECK (y = 0) · "the sortie machine" · all current sizes kept

**Deck mood**
- **Palette:** gunmetal `#1b2530`, deep steel `#2b3944`, hazard amber `#e8a13a`, alarm red `#ff351e`, accent green `#00ff00` (restoration only), cold work-white `#c4d9e7` (the existing key light colour).
- **Key / fill:** key = cool top-down floodlight bank (4300–6500 K) in the hangar (the existing `DirectionalLight 0xc4d9e7, 2` stays as the only realtime shadow caster); fill = baked floor bounce; rim = the existing `0x6c91b9` rim at 0.7.
- **Emissives:** amber rotating strobes on gantries, red status strips on doors, one green "restored" accent per story room (hero-driven).
- **Fog:** `FogExp2` `#0a1018`, density **0.010** in the hangar (92 m deep needs aerial perspective), 0.004 in spine rooms.
- **Baked vs realtime:** baked = architecture + all static props + AO; realtime = key (desktop shadow), hero point lights, max 2 faction point lights near the player. Today each room carries its own red `PointLight` (`BoardingScene.ts:399`); replace with baked + emissive (§7).

#### `hangar` · 01 · CAPITAL HANGAR (current: 74×92 @ 0,-65) — ENCOUNTER, danger 2 (grind field)
- **Crew story:** the Compliance Wing's launch deck. Twenty berths (5 columns × 4 rows of 12×18 m, per `CapitalHangarPreview.ts`), nineteen empty because the wing launched to "correct" Ledger City. XRPMan's Striker sits berthed at (0,-65). The pilots' ready-board still lists sorties; someone stencilled a green candle over the wing emblem.
- **Hero prop — RED CANDLE BEACON TOWER** (8.0 m tall, 2.2 m diameter, base 3×3 m; place at (-26,-84), visible from the arrival). target_polycount **14000**.
  ```
  An 8 m tall brutalist launch beacon shaped like an enormous red candle: a thick vertical cylinder of red-lacquered steel with riveted bands, a bolted gantry base with cable conduits, and at the top a glowing amber wick flame housing with a ring of strobe lamps. Slight blast scorching near the base. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting props (7):** 19 empty berth cradles (instanced, 1 mesh); fuel and ordnance carts; tow tractor; wall-mounted sortie ready-board (P02, P12); perimeter gantry pillars (existing: x ±36.35, z -101…-29 every 18 m); overhead crane rail; stacked seizure crates tagged "PROTECTIVE CUSTODY"; a wrecked pilot-locker bank near the south door.
- **Light/material:** wet-look dark ceramic floor (reuse "Deck carbon ceramic" feel), hazard stencils baked into the floor trim, amber strobes pulse on the ledger heartbeat; Striker's liquidity glow stays `toneMapped:false` green so it reads as the only green thing at arrival.
- **RPG:** ENCOUNTER danger 2 across the floor; **15 m grace** around SP-1A. Path from Striker to the door at (0,-19) is only ~46 m, so the open floor (each side 37 m) is the designed early **grind field**. **SAVE SP-1A** at (9,-62) beside the Striker. **Chests:** H-C1 (-33,-47) between gantry pillars → 3 LIQUIDITY CELL; H-C2 (33,-101), far SE corner, hidden behind the last pillar → DROP VIAL ×2. **Pickup:** (0,-30) by the exit door → 1 LIQUIDITY CELL.

#### `security` · 02 · SECURITY RELAY (current: 14×10 @ 0,-14) — ENCOUNTER, danger 1
- **Crew story:** the checkpoint where every arriving person got a queue number and a form. The officers left their coffee, tickets still print.
- **Hero — COMPLIANCE SCANNER ARCH** (3.8 m wide × 3.4 m tall × 1.4 m deep; gate in the south half). target_polycount **9000**.
  ```
  A 3.8 m wide security scanner arch, two thick pylons joined by a heavy lintel, red scanning-fan emitters on the inside faces, a small instrument panel and warning lamp on the lintel, hazard-striped feet, bundled cables running into the floor plate. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (6):** ticket dispenser tower with a "NOW SERVING 4,812" sign (P06); two checkpoint desks; confiscation bins; WANTED: REDCANDLEKILLER board (P01); a coffee cart; a bench row for "pending" visitors with a "PENDING REVIEW" sign (P03).
- **Light/material:** flat cool fluorescent, a red scanner fan as the single moving light; scuffed rubber floor lanes in the trim sheet.
- **RPG:** danger 1. **Chest:** S-C1 (5.5,-16.5) → 2 TRUSTLINE PATCH. **Pickup:** (-5,-12) discarded ticket → flavour only (a note).

#### `rescue` · 03 · SECURITY ATRIUM (current: 24×18 @ 0,0) — ENCOUNTER, danger 2 (hub)
- **Crew story:** the holding hall where detained people waited "for review"; in the campaign this is where Mr Zamn is securing survivors (`crew.rescue [3,-3]`). Hub to the engineering and cache wings.
- **Hero — CLARITY ACT MONUMENT** (4.5 m tall, 3×3 m base; at (0,3)). target_polycount **14000**.
  ```
  A 4.5 m tall brutalist stone and brass monument: a square stepped plinth supporting a huge open ledger book carved from dark stone, a balance scale of brass on top, with relief carvings of falling red candlestick bars on all four faces. Pigeon-grey staining, brass patina, polished steps. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (6):** detainee benches in rows; a water cooler; ceiling banners P02 and P03; a bounty board (P13); a tipped-over chair line; a sign over each wing door ("ENGINEERING", "SHIELD CACHE") with result-code plates (P11).
- **Light/material:** warm-ish down-lights on the monument (the only warm light on Deck 1), cold elsewhere; polished floor reflects the monument (baked planar probe).
- **RPG:** danger 2. Keep a ≥3.6 m clear ring around the monument. **Pickup:** (-9,6) → 1 LIQUIDITY CELL. No chests (its job is to be the hub). Zamn's marker at (3,-3) stays as a talk spot, not a fight.

#### `engineering` · 04 · ENGINEERING (current: 14×12 @ -18,0; proposal §2.5: x -19) — ENCOUNTER, danger 3 (optional)
- **Crew story:** the engineers who kept the ship's liquidity coil running; their half-finished repair log still stuck to the console. The coil is currently red-corrupted.
- **Hero — LIQUIDITY COIL REACTOR** (3.0 m tall × 2.8 m diameter, at (-23,0), the existing collider cylinder is r 1.4). target_polycount **12000**.
  ```
  A 3 m tall industrial reactor coil: a thick central steel cylinder wrapped in thick copper-like coil windings, six vertical glass tubes around it filled with glowing fluid, a heavy ring base with valve wheels and bundled pipes, an access ladder on one side. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (6):** workbench with scattered tools; parts racks; a floor-grating pit edge; "DAYS SINCE LAST UNFROZEN ASSET: 0" counter (P07); "MIND THE RIPPLE" poster (P08); spool cart of cable.
- **Light/material:** the coil is the only light source (red now, green after restoration, driven by `uRestored`), grating floor with emissive-leak.
- **RPG:** danger 3; optional side room with a real reward. **Chest:** E-C1 (-23,4) → 2 ESCROW CHARGE. **Pickup:** (-14,-4) → 1 DROP VIAL.

#### `cache` · 05 · SHIELD CACHE (current: 14×12 @ 18,0; proposal: x 19) — ENCOUNTER, danger 3 (optional)
- **Crew story:** quartermasters' store for **seized** assets: districts' belongings tagged "PROTECTIVE CUSTODY", stacked by district colour, none ever returned.
- **Hero — SHIELD CAPACITOR RACK** (3.2 m tall × 4.0 m wide × 1.2 m deep, at (23,0)). target_polycount **10000**.
  ```
  A 4 m wide, 3.2 m tall industrial rack holding six large cylindrical shield capacitor cells in two rows, each cell with a glowing blue band, heavy bolted frame, bundled power cables and heat sinks on top, a hazard-striped maintenance step in front. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (6):** pallets of seized crates; a cage of confiscated belongings; a weighing scale; a manifest wall with the seized-districts map (P10); a forklift; red customs tape.
- **Light/material:** cold blue capacitor glow as the room's identity (blue is not faction colour, so it does not confuse red/green); matte painted crates.
- **RPG:** danger 3. **Chests:** C-C1 (23.5,-4.5) → RESERVE PLATE (armor); C-C2 (23.5,4.5) → 2 LIQUIDITY CELL+.

#### `command` · 06 · COMMAND ACCESS (current: 18×10 @ 0,14; proposal 18×12 §2.5) — ENCOUNTER, danger 2 (pre-boss approach)
- **Crew story:** the authorization office: nothing moves further up the ship without a stamp. A giant stamp press still has an unfinished form under it.
- **Hero — GIANT PENDING STAMP PRESS** (4.2 m long × 1.6 m deep × 2.2 m tall, centre-north wall (0,17.5)). target_polycount **12000**.
  ```
  A 4 m long heavy industrial rubber-stamp press mounted on a steel desk: a big hydraulic arm holding a wide rubber stamp block above a paper tray, a conveyor tray of paper forms, a red warning light, a heavy counterweight, drawer banks on the desk front. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (6):** rows of filing cabinets; an authorization turnstile (decorative); "PENDING REVIEW" banner (P03) and STAMP! SFX decal (P12); a chair and desk lamp; a security camera cluster; waste bin full of rejected forms.
- **Light/material:** warm desk lamp over the press, the corridor beyond the door at z=19 slightly brighter to pull the eye to the core.
- **RPG:** danger 2, then **SAVE SP-1B** at (7,17), the last save before the Warden (15 m grace circle). **Chest:** CM-C1 (-7.5,17.5) → FREEZE-PROOF VISOR. **Pickup:** (-2,10) → 1 TRUSTLINE PATCH.

#### `core` · 07 · LEDGER DEFENSE CORE (current: 16×16 @ 0,27) — BOSS ROOM, no randoms until the Warden falls, then SAFE
- **Crew story:** the Fleet's "protective custody" engine: it holds every seized trustline in a glass spine and refuses to let any go (dialogue: "Authority transfer denied. Liquidity is under protective custody."). The Warden is its animate fist.
- **Hero — LEDGER CORE SPIRE** (5.0 m tall × 2.4 m diameter on a 5 m round dais, at (0,32.8), where the old terminal sat). target_polycount **18000**.
  ```
  A 5 m tall vertical data spire: a central glass column filled with stacked glowing horizontal ledger plates like pages, wrapped by a slow metallic helix frame, thick bolted base with locking clamps, thin red light rings spaced along the column, heavy cabling into a round dais. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (6):** two relay pylons at (±5,26) (the old quest relays); a floor-inlaid ring around the spire; catwalk stub to the elevator door; a dead console bank; red status lamps along the walls; a banner of the Fleet candle emblem (P02).
- **Light/material:** the spire is a large emissive that lights the boss dais red; on defeat it flips to green and the room becomes the first "restored" room (second lightmap, §7).
- **RPG:** boss stage per §4.3 (Warden at (0,31.5) + 2 guards, 12 m clear sightline). **Drops:** LEDGER SHIELD + AUTHORITY CHIP. **After:** SAFE; **Chest** (appears post-boss, or hidden under the relay): CO-C1 (-6.5,22) → FULL RESERVE.

#### `bridge` · 08 · ELEVATOR LOBBY (current: 10×10 @ 0,40) — SAFE (the elevator car)
- **Crew story:** the Fleet's lift lobby. Powered down until the Warden's chip is used; the first thing the player sees powered up is the lift.
- **Hero — LIFT CONTROL PYLON** (2.4 m tall × 0.9 × 0.6 m; at (3.5,43), beside the existing crew-hub marker). target_polycount **5000**.
  ```
  A 2.4 m tall wall-standing elevator control pylon: a slim steel column with a three-lamp vertical indicator strip at the top (one lit), a tall recessed button panel with three large round buttons, an emergency lever behind a clear guard, and conduit running into the floor. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (5):** a bench (no walk-behind, wall-flush); a blue plant planter (a corn plant, nod to Corn); a "PENDING" sign over the door (P03); a ceiling light strip that pulses while riding (elevator spec §2.2 optional); handrails.
- **Light/material:** lobby is the **car**, so keep it tight, warm, and a different colour temperature from the corridors (tungsten 3000 K).
- **RPG:** **SAFE**. No save here (SP-1B is 20 m away). The red exit-field slab at z=36 should be removed (findings bug S3).

---

### 5.2 DECK 2 — CREW DECK (y = 6) · "the people" · proposed Tier 1 positions

**Deck mood**
- **Palette:** faded institutional tan `#8a7a5c`, linoleum green-grey `#59675c`, med-bay mint `#7fffd0`, tungsten amber `#ffb36b`, brig sodium `#d98a2b`, propaganda red `#c4271a`, steel `#2b3944`, a single hit of restored green per story room.
- **Key / fill:** warm ceiling-panel key (3000 K) baked; fill = coloured bounce from tan walls. One **flicker** channel (a mess-hall tube that sputters) is the only animated light besides the ledger heartbeat.
- **Emissives:** vending/monitor cyan `#53d6ff`, med-bay mint pods, brig amber cell strips, red PENDING lamps, green restoration tags.
- **Fog:** `FogExp2` `#14100c` (warm dust), density **0.008**; thicker (0.014) in the mess and quarters for "lived-in air".
- **Baked vs realtime:** all baked except: hero + faceFill lights, key shadow (desktop), at most 2 room-state lights near the player (e.g. med-bay pod glow, brig cell strip).

#### `d2_elevator` · 08 · ELEVATOR LOBBY (current & proposed: 10×10 @ 0,40) — SAFE
- **Crew story:** where shift workers clocked in; the muster notice board shows "Crew of the Month" faces scratched out.
- **Hero — CREW MUSTER TOTEM** (2.5 m tall × 0.8 m diameter, at (-3.5,43)). target_polycount **6000**.
  ```
  A 2.5 m tall round notice totem: a vertical steel drum with three stacked rotating display bands, a pigeonhole mail grid on one side, a small wall clock on top, a steel base ring with scuffed hazard paint, a lanyard rack. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (5):** time-clock punch machine; wall-flush bench; crew-of-the-month board (P09); a locker pair; an exit sign with `tecNO_PERMISSION` plate (P11). Same lift-pylon mechanics as Deck 1 (`ELEVATOR_ROOM_IDS`).
- **Light/material:** tungsten 3000 K, slightly warmer than Deck 1's lobby so the player feels "deck changed" through colour alone.
- **RPG:** SAFE. The DECK 3 button is **locked** until JAILER'S CLEARANCE TAG (Deck-2 panel text "NO CLEARANCE"); re-uses the panel's disabled state.

#### `d2_core` · 07 · RCK CORE (current & proposed: 16×16 @ 0,27) — SAFE (RCK's sanctum) + SAVE
- **Crew story:** the Fleet kept the ship's computer (RCK) in a glass-fronted rack in a cold room and called it "Compliance Support". Staff left sticky notes ("DO NOT RESTART"). RCK's real name is on the wall in marker where a regulator tried to scratch it out.
- **Hero — RCK NEURAL MONOLITH** (3.4 m tall × 1.2 m wide × 0.9 m deep, at (0,30.5); a floating ring halo above it). target_polycount **16000**.
  ```
  A 3.4 m tall server monolith: a slim black steel tower made of stacked server blades with glowing slits, one blade pulled halfway out trailing cables, a thin floating metal halo ring hovering above the top, a heavy base plinth with cable trenches and warning stripes. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (7):** server blade racks along both side walls; a technician's stool and terminal; a cable trench floor; sticky-note wall (comic panel, P04); the genesis-account plaque easter egg (P14); a loose floor panel; a cage door left open (RCK let out).
- **Light/material:** cold blue-black room lit by blade slits and the monolith's halo; the **red-state lightmap** is mostly dark, **green-state lightmap** (second bake) washes the room when RCK is "restored". This is the key place the restored lightmap earns its memory (§7).
- **RPG:** SAFE. **SAVE SP-2A** at (5.5,23). **Chest:** RC-C1 (-6.5,22) → DROP VIAL ×3 ("RCK's stash"). Story beat: RCK's upgrade event (his home server) per §4.4(2).

#### `d2_armory` · 06 · ARMORY (current 18×10 @ 0,14 → proposed **18×12 @ 0,13**) — ENCOUNTER, danger 3
- **Crew story:** the Fleet's "enforcement" armory. Nothing here is a gun: they armed with **freeze** and **clawback**: lances that lock an account and hooks that pull value back. Gear up here before the climb to Deck 3, which is why it is next to the lift.
- **Hero — FREEZE-AND-CLAWBACK WEAPON RACK** (4.5 m long × 0.7 m deep × 2.4 m tall, along the west wall at (-8.5,13)). target_polycount **14000**.
  ```
  A 4.5 m long wall-mounted weapon rack with six vertical slots, holding three long pale-blue freeze lances with glowing tips and three heavy black grappling clawback hooks on coiled cables, a steel frame with a locked cage grille half open, a small ammunition drawer bank beneath, hazard stripes. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (6):** armor mannequins (empty); a sign-out desk with a cage; a practice dummy; bounty board (P13); comic SFX decals KRAKOOM/CLUNK (P12); an ammo trolley with a "FROZEN" tag (`tecFROZEN`, P11).
- **Light/material:** cold white tubes over the rack, ice-blue lance emissives; the **only** blue-tinted room on the deck so freeze reads at a glance.
- **RPG:** ENCOUNTER danger 3. **Chests:** AR-C1 (7.5,17.5) → CLAWBACK GAUNTLET (weapon); AR-C2 (7.5,8.5) → ESCROW CHARGE ×3. **Pickup:** (-6,8.5) → LIQUIDITY CELL.

#### `d2_atrium` · 03 · CREW ATRIUM (current 24×18 @ 0,0 → proposed 24×18 @ 0,-2) — ENCOUNTER, danger 3 (hub)
- **Crew story:** the crew's town square: a sunken lounge where off-duty officers watched the market on a candlestick-chart wall and cheered the red candles. Someone has jammed green candle blocks into the sculpture.
- **Hero — CANDLESTICK CHART SCULPTURE** (6.0 m wide × 4.0 m tall × 0.6 m deep, hung from the ceiling over the centre at (0,-2), underside at y 3.2). target_polycount **12000**.
  ```
  A large suspended sculpture made of fourteen thick rectangular candlestick blocks with thin vertical wicks, arranged as a falling market chart, mostly glossy red lacquer with three jammed-in green blocks, steel hanging cables and a mounting frame, brass end caps. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (8):** two lounge sofa groups; coffee tables; a drinks vending machine; a sunken-floor step ring (0.15 m); a P02 banner; WANTED poster (P01); wing door signs (MED BAY / QUARTERS); a break-room plant.
- **Light/material:** warm tungsten down-lights; the sculpture throws a faint red bounce (baked) onto the floor, the 3 green blocks add a small green fleck (a story hint).
- **RPG:** ENCOUNTER danger 3 (hub; three exits so it is crossed often). **Pickups:** (-9,4) → LIQUIDITY CELL; (9,-8) → TRUSTLINE PATCH. No chests.

#### `d2_medbay` · 04 · MED BAY (current 14×12 @ -18,0 → proposed 14×12 @ -19,-2) — SAFE + SAVE (heal)
- **Crew story:** the one room the crew kept spotless. The medic left in a rush, but a regen pod is still on standby. Wall chart still shows the *last* patient's "tesSUCCESS".
- **Hero — TRIAGE REGEN POD** (2.6 m long × 1.4 m wide × 1.5 m tall, at (-23.5,-2)). target_polycount **9000**.
  ```
  A medical regeneration pod: a padded bed inside a rounded glass dome canopy, a white enamel base with mint-green glowing trim, an overhead arm with a scanning lamp, tubes and a small instrument tower at the head, rubber wheels locked with brakes. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (6):** curtain track; supply cabinet; an IV stand; wall anatomy chart as comic panel (P05-style); result-code wall plate `tesSUCCESS` (P11); a sink.
- **Light/material:** mint `#7fffd0` bounce, soft and even; the cleanest, brightest room on the deck; a visible visual "safe" language the player learns (mint = rest).
- **RPG:** SAFE; interacting with the pod restores the party (battle spec to define what that means). **SAVE SP-2B** at (-23.5,-6.5). **Chest:** MB-C1 (-24.5,2.8) → LEDGER RESTORE.

#### `d2_quarters` · 05 · CREW QUARTERS (current 14×12 @ 18,0 → proposed 14×12 @ 19,-2) — ENCOUNTER, danger 4 (optional, rewarding)
- **Crew story:** forty off-duty regulators in bunks. Personal footlockers; a pinned XRPMan comic under one pillow (a secret fan); everyone's WANTED poster for REDCANDLEKILLER has doodled moustaches.
- **Hero — TRIPLE BUNK STACK** (2.2 m wide × 2.0 m deep × 2.6 m tall, at (24,-2)). target_polycount **9000**.
  ```
  A triple-decker steel bunk stack: three thin mattresses with rumpled grey blankets, steel ladder at one end, a curtain rail on each bunk, small reading lamps, a footlocker beneath the bottom bunk with a padlock, taped-up pinups on the end panel, scuffed institutional paint. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (8):** two more bunk stacks (instance of hero at lower LOD is allowed here but is **not** a second hero); lockers; a card table with a dropped hand; laundry line; WANTED poster with moustaches (P01); XRPMan comic pin-up (P05); a boot rack; a space heater.
- **Light/material:** dim, warm, many small practical lights (reading lamps), most baked; the room is the dustiest (fog 0.014).
- **RPG:** ENCOUNTER danger 4 (optional room, so higher risk for reward). **Chests:** Q-C1 (24.5,-6.5) → NO-RIPPLE BOOTS; Q-C2 (24.5,2.8) hidden beside the bunk → DROP VIAL ×2. **Pickup:** (14,-6) → LIQUIDITY CELL+.

#### `d2_brig` · 02 · THE BRIG (current 14×10 @ 0,-14 → proposed **16×12 @ 0,-17**) — BOSS ROOM (Chief Jailer), then SAFE
- **Crew story:** the Fleet's lock-up for "unauthorized trustline holders". Cell block on the west side; a ticket sign still counting. The Chief Jailer never left his post.
- **Hero — HOLDING CELL CAGE** (3.2×3.2 m footprint × 3.0 m tall, at (-6,-17), the prisoner's cell). target_polycount **12000**.
  ```
  A freestanding 3 m cube holding cell: steel frame, vertical energy bars glowing amber on three sides, a heavy locking door with a keypad, a bare cot and a bucket inside, hazard stripes at the base, a blinking status lamp above, riveted floor plate. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (7):** two more empty cells (lower-LOD hero instances along the west wall, not a second hero; keep the prisoner's cell the only lit one); the Jailer's desk with a ticket dispenser (P06); an evidence locker; a counter "DAYS SINCE LAST UNFROZEN ASSET: 0" (P07); a camera cluster; a mop bucket; the keycard hook (empty after he's beaten).
- **Light/material:** sodium `#d98a2b` strips, harsh single-source top light on the Jailer's dais; the prisoner's cell is the room's warm point.
- **RPG:** boss stage per §4.3 (Jailer (2,-19.5) + 3 guards, approach from the atrium door (0,-11)). **Prisoner:** the §4.4(1) cameo. **Chest** (post-boss): BR-C1 (6.5,-12.5) → TRUSTLINE PATCH ×3. After the boss: SAFE.

#### `d2_mess` · 01 · MESS HALL (current 16×18 @ 0,-28 → proposed 16×18 @ 0,-32) — SAFE (reachable only after the Jailer) + SAVE
- **Crew story:** where the shift ate. Trays half eaten, a soup pot still warm, a comic strip stuck to the pass. The crew's morale poster says "COMPLIANCE IS A FEELING".
- **Hero — COMPLIANCE STEW GALLEY** (3.2 m wide × 1.4 m deep × 2.0 m tall, along the east wall at (6.5,-33)). target_polycount **11000**.
  ```
  An industrial canteen galley station: a long stainless steel counter with a huge round-bottomed stew cauldron on a gas burner, ladles on a rail, stacked trays at one end, a steel hood with extraction pipe above, a sneeze-guard glass panel along the front, worn red enamel panelling. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (8):** long mess tables with benches (kept ≥3.6 m clear lane); a drink machine; tray return; a wall mural with comic panel (P05); morale poster (P08/P09); a stack of chairs; a spilled tray; a P02 banner over the serving line.
- **Light/material:** warm, cheerful-looking, fluorescent tubes where **one flickers** (shader flicker on one emissive), steam planes (2 cards) over the cauldron.
- **RPG:** SAFE. **SAVE SP-2C** at (-5.5,-37). **Chests:** M-C1 (-6.5,-26) → LIQUIDITY CELL+ ×3; M-C2 (6.5,-38.5) → FULL RESERVE. **Pickup:** (3,-40) → DROP VIAL.

---

### 5.3 DECK 3 — BRIDGE DECK (y = 12) · "the brass" · proposed Tier 1 positions

**Deck mood**
- **Palette:** black glass `#0b0e14`, oxblood leather `#4a1219`, brass `#c9a14a`, deep red `#8b1a1a`, starlight blue `#3a5fff` (through the viewports), holo cyan `#53d6ff`, restoration green `#00ff00`.
- **Key / fill:** key = cool starlight rim from the east/west viewports (8000 K); fill = warm brass desk lamps (2700 K). The only deck where the key colour is *outside* the ship.
- **Emissives:** holo-chart cyan, bridge console strips, candle-trophy red, restoration green.
- **Fog:** `FogExp2` `#05070d`, density **0.003** (almost clear: this deck is for grandeur).
- **Baked vs realtime:** baked lightmaps everywhere; realtime limited to the hero lights and one shadow-casting key. The two big viewports use an animated star/planet card (no realtime lights).

#### `d3_elevator` · 04 · ELEVATOR LOBBY (current & proposed: 10×10 @ 0,40) — SAFE + SAVE
- **Crew story:** executive lift lobby: carpet, brass, a ship's telegraph for show.
- **Hero — BRASS ENGINE TELEGRAPH** (1.6 m tall, 0.9 m dome diameter, at (3.5,43)). target_polycount **6000**.
  ```
  A 1.6 m tall ship's engine order telegraph: a polished brass dome with a large dial and a long lever handle on a heavy cast-iron pedestal with decorative scrollwork, bolted to a small wooden plinth, ornamental brass bands, slight patina. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (5):** red carpet runner (trim sheet); gilded handrail; a framed starfield painting; a coat stand; a door sign with `tecNO_PERMISSION` P11 plate.
- **Light/material:** warm 2700 K sconces, carpet absorbs bounce; brass reads gold under bloom.
- **RPG:** SAFE. **SAVE SP-3A** at (-3.5,43) — the last save before the boss (the lift is the retreat).

#### `d3_ready` · 03 · CAPTAIN'S READY ROOM (current 12×8 @ 0,31 → proposed **12×10 @ 0,30**) — ENCOUNTER, danger 4
- **Crew story:** the Captain's private office/dressing room. Trophies of seized districts, a bed he never sleeps in, a desk with a forged ledger page. He collected the *wicks* of the candles his wing "corrected".
- **Hero — CANDLE TROPHY CASE** (2.6 m long × 0.9 m deep × 2.4 m tall, along the east wall at (5.2,30)). target_polycount **9000**.
  ```
  A tall glass-fronted trophy cabinet 2.6 m long with five shelves holding rows of burnt red candle stubs on small brass plinths, a few glowing faintly, lit by tiny spotlights from above, dark polished wood frame with brass trim, a locked drawer base. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (7):** a heavy desk with a green banker's lamp; leather chair; a wall of framed commendations (P13); a seized-districts map (P10); a bar cart; a bed nook behind a screen; a rolled red carpet.
- **Light/material:** warm lamp pool, dark wood, oxblood leather; the trophy case is the only red emissive.
- **RPG:** ENCOUNTER danger 4 (the last quiet-looking room is not quiet). **Chests:** R-C1 (-5,26.5) → ESCROW CHARGE ×3; R-C2 (-5,33.5) → FULL RESERVE ×2. **Pickup:** (2,28) → DROP VIAL.

#### `d3_bridge` · 02 · THE BRIDGE (current & proposed 24×24; z 15 → **13**) — ENCOUNTER, danger 5 until the Captain, then SAFE
- **Crew story:** the Directorate's glass-and-leather throne room. Rows of consoles still show "pending"; the chair is angled to the viewports so the Captain could watch candles fall. A banner of the Fleet candle hangs behind the dais.
- **Hero — CAPTAIN'S COMMAND CHAIR ON DAIS** (3.4 m wide × 3.0 m deep × 2.4 m tall incl. 0.5 m dais, at (0,6.5), the Captain stands/sits beside it). target_polycount **16000**.
  ```
  A grand commander's chair on a raised round dais: tall black leather high-backed seat with red stitching and brass studs, wide armrests with embedded control panels and small holo emitters, a tiered three-step dais with brass edging and inlaid red ring light, thick cables hidden under the steps. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (8):** two console arcs (helm, tactical) flanking the central aisle (kept ≥3.6 m clear); the south wall bounty board (P13); a holo chart pit with a 1.0 m rail at (0,18) (non-sight-blocking, east–west width 6 m); east and west panoramic **viewport walls** (see §4.4 item 3); a candle-banner (P02); comic SFX decal STAMP! (P12); a coat stand; a captain's log lectern.
- **Light/material:** star-blue rim from both viewports, brass lamps along consoles; the boss dais is lit by its inlaid red ring only (a baked emissive), so the Captain silhouettes against the viewport glow.
- **RPG:** ENCOUNTER danger 5 until the Captain falls (outside his **7 m trigger radius**). **Designed grind lane:** the north half of the bridge (z 14–24, x ±12) runs a ~45 m east–west serpentine between the console arcs at 3.6 m; one round trip is about one battle at danger 5. Boss per §4.3 (Captain (0,6.5) + 4 guards; ~18 m line of sight from the door (0,25)). **Chests:** B-C1 (-10.5,7) → ELITE PLATE; B-C2 (10.5,21) → DROP VIAL ×3; B-C3 (-11,22) hidden behind the west console → FULL RESERVE ×2. **Pickup:** (-2,12) → LIQUIDITY CELL+.

#### `d3_chart` · 01 · CHART ROOM (current 12×8 @ 0,-1 → proposed **12×10 @ 0,-4**) — SAFE (reachable only through the Captain) + SAVE
- **Crew story:** the navigator's room, behind the bridge, holding the **Route Ledger**, the whole reason this ship was worth capturing (master plan: "That ship has the route ledger"). The Fleet's seized-route pins cover the map.
- **Hero — ROUTE LEDGER TABLE** (3.2 m diameter × 1.0 m tall, at (0,-4.5)). target_polycount **10000**.
  ```
  A large round chart table 3.2 m across: a dark steel drum base with brass trim, a glass top inset with a glowing cyan holographic star-route map rising a few centimetres above it, a ring of small red route pins around the edge, a built-in ledger-book recess on one side with a heavy brass clasp, bolted floor flange. Grounded cinematic sci-fi, hard-surface, worn painted metal, PBR, single object, clean silhouette, no text, no logos, no characters, no ground plane.
  ```
- **Supporting (6):** pinned seized-districts map (P10); a navigator's stool; a plotter arm; a star-globe; a filing drawer wall; a coffee cup left on the table.
- **Light/material:** holo cyan underlight on the table, otherwise dark; the room lights **green** when the ledger is claimed (restored lightmap).
- **RPG:** SAFE. **SAVE SP-3B** at (4.5,-7.5). **Chest:** C-C1 (-4.8,-7.8) → GENESIS RESERVE (best accessory, placeholder). Story beat: the Captain's drop ROUTE LEDGER is placed on the table; standing on the bridge or here triggers the payoff (findings design read #6).

---

## 6. Zone table, progression and difficulty curve

### 6.1 Every room and corridor at a glance
Tags: **S** = SAFE · **E1–E5** = ENCOUNTER danger · **B** = boss room (no randoms; flips to S after) · **SP** = save point. Corridors only exist in Tier 2 and take the lower neighbouring danger.

| Deck | Room id | Size (Tier 1) | Tag | Rate (m/battle) | SP | Chests | Pickups |
|---|---|---|---|---|---|---|---|
| 1 | `hangar` | 74×92 @ 0,-65 | E2 | ~100 | **SP-1A** (9,-62) | 2 | 1 |
| 1 | `security` | 14×10 @ 0,-14 | E1 | ~140 | – | 1 | (note) |
| 1 | `rescue` | 24×18 @ 0,0 | E2 | ~100 | – | 0 | 1 |
| 1 | `engineering` | 14×12 @ -18,0 | E3 | ~75 | – | 1 | 1 |
| 1 | `cache` | 14×12 @ 18,0 | E3 | ~75 | – | 2 | 0 |
| 1 | `command` | 18×10 @ 0,14 | E2 | ~100 | **SP-1B** (7,17) | 1 | 1 |
| 1 | `core` | 16×16 @ 0,27 | **B** → S | – | – | 1 (post-boss) | 0 |
| 1 | `bridge` (lobby) | 10×10 @ 0,40 | S | – | – | 0 | 0 |
| 2 | `d2_elevator` | 10×10 @ 0,40 | S | – | – | 0 | 0 |
| 2 | `d2_core` | 16×16 @ 0,27 | S | – | **SP-2A** (5.5,23) | 1 | 0 |
| 2 | `d2_armory` | 18×12 @ 0,13 | E3 | ~75 | – | 2 | 1 |
| 2 | `d2_atrium` | 24×18 @ 0,-2 | E3 | ~75 | – | 0 | 2 |
| 2 | `d2_medbay` | 14×12 @ -19,-2 | S | – | **SP-2B** (-23.5,-6.5) | 1 | 0 |
| 2 | `d2_quarters` | 14×12 @ 19,-2 | E4 | ~55 | – | 2 | 1 |
| 2 | `d2_brig` | 16×12 @ 0,-17 | **B** → S | – | – | 1 (post-boss) | 0 |
| 2 | `d2_mess` | 16×18 @ 0,-32 | S | – | **SP-2C** (-5.5,-37) | 2 | 1 |
| 3 | `d3_elevator` | 10×10 @ 0,40 | S | – | **SP-3A** (-3.5,43) | 0 | 0 |
| 3 | `d3_ready` | 12×10 @ 0,30 | E4 | ~55 | – | 2 | 1 |
| 3 | `d3_bridge` | 24×24 @ 0,13 | E5 until boss, **B**, then S | ~40 | – | 3 | 1 |
| 3 | `d3_chart` | 12×10 @ 0,-4 | S | – | **SP-3B** (4.5,-7.5) | 1 | 0 |

**Seven save points:** SP-1A, SP-1B, SP-2A, SP-2B, SP-2C, SP-3A, SP-3B. Every boss has a save within two rooms before it (SP-1B one room before the Warden; SP-2B one door off the atrium before the Jailer; SP-3A in the lobby two rooms before the Captain), and the lobby loop is the retreat/heal path.

### 6.2 Deck-by-deck route and difficulty curve

| | **Deck 1 — Hangar** | **Deck 2 — Crew** | **Deck 3 — Bridge** |
|---|---|---|---|
| **Arrive** | Striker in the hangar, party level **1** | Elevator lobby, party ≈ **5–6** | Elevator lobby, party ≈ **12–13** |
| **Route** | Hangar → security → atrium → command → core (Warden) → lobby. Side rooms: engineering, cache | Lobby → RCK core → armory → atrium → brig (Jailer) → mess. Side: med bay, quarters | Lobby → ready room → bridge (Captain) → chart room |
| **Boss / level check** (draft) | Ledger Warden ≈ **L5** | Chief Jailer ≈ **L12** | Captain ≈ **L20** |
| **Danger band** | E1–E3 | E3–E4 | E4–E5 |
| **Enemy tables** (draft names, battle spec owns them) | Patrol Drone / Regulator Trooper / Maintenance Bot | Enforcer / Security Hound / Compliance Caster | Elite Bridge Guard / Elite Warden-Caster |
| **Critical-path walk to the boss** | ~90 m, about **1** random battle at these rates | ~50 m out (RCK core, armory, atrium), about **0.4** battles; **0.4 more** on the way back | ~25 m, about **0.5** battle |
| **Grind lane (designed, see §6.3)** | The open hangar floor, ~6,800 m² at E2 | Armory ↔ atrium axis, ~30 m round trip at E3, bookended by SP-2A/2B | Bridge north half, ~45 m serpentine at E5, one room from SP-3A |
| **Suggested total battles to reach the boss on level** | ~8–10 (from L1) | ~16–22 (L5→L12) | ~14–20 (L12→L20) |
| **Reward spike** | LEDGER SHIELD, AUTHORITY CHIP, first Reserve Plate | CLEARANCE TAG, crew cameo, mess hall reward room | ROUTE LEDGER, bridge payoff |

Notes on the curve:
- **The critical path alone does not level the party.** On every deck it yields about one battle. This is intentional (the draft: "Grinding is a designed strategy: pace a hallway, take the random fights, come back taller"), but it means XP per battle must be tuned so that ~8–10 / ~16–22 / ~14–20 battles land on the boss level checks. That tuning belongs to the battle spec; I only fix the fight counts and where the grinding happens.
- **Deck 3's span is the stress point.** L12→L20 on a deck whose total walk is ~50 m needs the north-half serpentine and the lobby save/return loop; if that feels like a treadmill, lower the Captain's check rather than shrink the deck.
- **Optional rooms pay more and bite harder:** engineering/cache (E3 on Deck 1), quarters (E4 on Deck 2) carry the better gear and the secret chests.
- **Difficulty is also visual:** each deck's mood escalates (cold industrial → lived-in warm → brass and starlight) so the player *sees* they are climbing.
- **Two-person party in rooms:** no room has a width choke below 3.6 m, so two followers (pilot + RCK) fit through every doorway.

### 6.3 Grind lanes and heal loops (so grinding is designed, not accidental)
1. **D1 hangar:** the hangar is the biggest ENCOUNTER area in the game and sits 46 m from SP-1A; the 15 m grace circle keeps the first steps calm.
2. **D2:** from SP-2A (RCK core, SAFE) the armory → atrium axis is a 30 m round trip at E3; the med bay (SAFE + SP-2B) is one door off the atrium for a heal; quarters (E4) is the optional "hard grind".
3. **D3:** SP-3A is in the lobby, the ready room (E4) and the bridge north half (E5) are the lane; the player can always retreat to the lift.

---

## 7. Rendering: the Unity/Unreal-level look in the browser, plus a phone tier

### 7.1 Where the renderer is today (verified in `783608c`)
- three.js **0.185.1**, one `WebGLRenderer` (`MeshRuntime.ts:38`), `ACESFilmicToneMapping` exposure 1.05, `PCFSoftShadowMap` (the console warns it is deprecated).
- **No post-processing at all** (no composer, no bloom, no AO).
- Environment: a generated `RoomEnvironment` PMREM, `scene.environmentIntensity = .35`.
- Quality: `GraphicsQuality 'full' | 'low'` only. `low` = pixel ratio 1 and shadows off; `full` = ratio ≤1.75 and shadows on (`GraphicsQuality.ts`). A toggle button exists (key `coded-definitive-graphics-quality`).
- Lights: per room one red `PointLight` (`BoardingScene.ts:399`) = **8 on Deck 1, 8 on Deck 2, 4 on Deck 3** (only the current deck is visible), plus hero `liquidityLight`, hero `faceFill`, one shadow-casting key, a rim and an ambient. That is 11+ lights evaluated per fragment in three.js's forward renderer, the biggest phone cost today.
- Materials: walls/floor art are `MeshBasicMaterial` with `toneMapped:false`; floors are a 256² procedural canvas tile on a `MeshStandardMaterial`; a **shared** `box` geometry is scaled for every wall/prop (good for instancing, no real shapes).
- Assets: GLB with **meshopt** already in the loader (`ModelAssets.ts`, `EXT_meshopt_compression`, no Draco); **no KTX2 loader**.

### 7.2 PBR texture set
- **Architecture on 3 trim sheets** (floor, wall panel, trim/detail), tiling 2048² at ~256 px/m: BaseColor (sRGB), Normal (OpenGL +Y, linear), **ORM** packed (R=AO, G=roughness, B=metalness, the glTF layout), Emissive (sRGB, mostly black). One material per trim sheet per deck, ≤6 materials per deck.
- **Hero props:** 2048² Meshy textures (`texture_resolution: "2k"`, `enable_pbr: true` gives metallic/roughness/normal; the `emission` map is not returned by `meshy-7`, so paint emissive in a pass: mask the glow regions by colour in Blender/Substance or author a simple emissive mask). Target ~512 px/m near the camera.
- **Decal atlas:** the P01–P16 sheet (§4.2) 2048², unlit-alpha decals, one material for the whole ship.
- **Floor:** replace the procedural canvas floor with the PBR floor trim: dark ceramic (existing identity), plus lane scuffs and hazard inlays in the atlas rather than in the geometry.
- Compress with **`gltf-transform`**: `dedup → weld → simplify (LOD1) → meshopt → uastc/etc1s KTX2` (add `KTX2Loader` next to the existing meshopt decoder; ETC1S for albedo on phone, UASTC for normals).

### 7.3 Lighting: baked first, realtime second
- **Bake in Blender Cycles** (the repo already builds the deck from Blender scripts: `scripts/build-boarding-deck.py`). Every room mesh gets a **second UV channel** (`uv1`, lightmap pack, 4 px margin, no overlap). Bake: diffuse indirect + AO + sun/area-light shadows with **neutral-white** lights into an RGBM/RGBE lightmap per deck.
- **Do not bake faction colour into the neutral map.** Colour comes from emissive materials + one or two realtime tinted lights near the player. That keeps one lightmap per deck.
- **Restored/green second lightmap** only for story rooms (D1 core, D2 RCK core, D3 chart room, the three lobbies): bake the same room with green emitters and cross-fade the two maps with a uniform (`uRestored`, one `onBeforeCompile` patch on `MeshStandardMaterial` that mixes two lightmaps). Cost: five extra 1024²–2048² maps total.
- **Ledger heartbeat:** one global uniform `uLedger` pulses ~every 4 s (the real XRPL ledger-close rhythm, a reasonable "3–5 s"); strobes, save beacons, hero glows and screen tickers multiply their emissive by it. Free in cost, large in feel.
- **Reflection probes:** replace the single studio `RoomEnvironment` with one baked cube probe per room (256² desktop, **one per deck** at 64² phone), applied via `material.envMap` per room; `environmentIntensity` ~0.6 from the 0.35 today.
- **Lightmap resolution:** Deck 2 has roughly 1,800 m² of floor and ~2,200 m² of wall at 4.5 m height, so a **2048² map is about 30 texels per metre** (soft GI + contact AO) and **1024² about 16** (phone). The hangar's floor is ~6,800 m², so it gets its own 2048² floor-only map (~25 texels/m) and the spine rooms share another.
- **Realtime shadows:** only the key light on desktop (1024² → 2048² if budget allows, shadow window ±14 m follows the hero; today the window is fixed around the origin: `BoardingScene.ts:207`), receivers only the hero and dynamic props. Static props use baked AO + the lightmap.

### 7.4 AO, bloom, tone mapping
- **AO:** baked AO (in the lightmap and ORM) everywhere; desktop adds one half-resolution screen-space pass for hero contact (N8AO from the `postprocessing` family, or `GTAOPass` from `three/addons`). Phone: none.
- **Bloom (desktop):** render to a **HalfFloat HDR target**, only emissive materials with intensity **> 1** exceed the **luminance threshold 1.0** and bloom. Suggested start: strength 0.55, radius 0.6, mip-chain blur at half resolution. Emissive intensities: status lights 2–3, hero glows 4–6, strobes 8–10, never on diffuse surfaces. Convert the existing `MeshBasicMaterial{toneMapped:false}` glows (red/green) to emissive standard materials; otherwise they bloom as pure white.
- **Tone mapping:** the master plan demands *"keep green/red emission from clipping to white or hiding the hull"* and ACES desaturates bright saturated colours. Try **`NeutralToneMapping`** (Khronos PBR Neutral) first, with **`AgXToneMapping`** as the A/B; exposure 1.0 from today's 1.05. Do the final tone map in the composer's output pass (`OutputPass`) when post is on; the renderer's own tone mapping stays for the phone tier with no composer.
- **AA:** SMAA or FXAA in the composer on desktop, none on phone (DPR 1.0–1.25).
- **Check before adopting a post library:** confirm the installed `postprocessing` release supports three r185; the fallback is three's own `EffectComposer + UnrealBloomPass + GTAOPass + OutputPass`.

### 7.5 Tiers with concrete budgets (extend `GraphicsQuality` from two to three: `full`, `mid`, `low`; default by `(pointer:coarse)` and an adaptive frame-time check)

| | **DESKTOP / full** | **MID (tablet, weak laptop)** | **PHONE / low** |
|---|---|---|---|
| Target | 60 fps @ ≤1.75 DPR | 45–60 fps @ 1.25 DPR | **30 fps** (45 where possible) @ 1.0 DPR |
| Draw calls (visible deck) | **≤ 250** | ≤ 140 | **≤ 90** |
| Visible triangles | ≤ 1.0 M | ≤ 500 k | **≤ 250 k** |
| Hero prop LOD0 / LOD1 (tris) | 6–18 k / – | ≤ 8 k | LOD1 ≤ **35%** (2–6 k) |
| Texture sizes | arch 2048, hero 2048, props 1024, decals 2048 | 1024 / 1024 / 512 / 1024 | **1024 / 1024 / 512 / 1024** hero capped 1024 |
| Texture memory | ≤ 384 MB | ≤ 192 MB | **≤ 96 MB** (KTX2 ETC1S/ASTC) |
| Lightmaps | 2048² per deck (+2 restored) | 1024² | **1024²**, restored maps only on 2 rooms |
| Reflection probes | 1 per room, 256² | 1 per deck, 128² | 1 per deck, 64² |
| Realtime lights | 1 shadow key + hero (liquidity, faceFill) + ≤2 state lights | 1 key (no shadow) + hero + 1 | **hero liquidity only + 1 ambient/hemi**; faceFill off |
| Shadows | 1 map, 2048², PCFSoft or VSM | 1024² | **none** (blob decal under hero and bosses) |
| AO | baked + half-res SSAO/GTAO | baked | baked only |
| Bloom | HDR, mip-chain half-res | single-pass quarter-res | off; **emissive halo sprites** (additive quads) on beacons/strobes |
| Fog | `FogExp2` | `FogExp2` | `FogExp2` (cheap) |
| Post chain | bloom + AO + SMAA + OutputPass | bloom + OutputPass | **none** (renderer tone mapping) |
| Dithered cutaway walls | yes | yes | yes (one `discard` in the wall material, no extra pass) |

Phone-specific rules: instance the berth cradles and bunk stacks; merge static props per room into **one mesh per material**; room groups not on the current deck are already hidden (`paintWalkthroughHUD`) — also cull the rooms behind closed doors beyond one hop; cap particles/steam cards at 8; keep any `MeshStandardMaterial` count ≤ 14 on screen; no per-frame allocations in the wall-cutaway (a uniform array, not new vectors).

---

## 8. Implementation notes, order of work, and what I did not do

**Suggested order (Remy / Coded Game Grok):**
1. **Geometry (data only):** apply Tier 1 to `DeckPlans.ts` + update `validate-three-decks.mjs:44`; fix the wing/atrium overlap (Deck 2 now, Deck 1 JSON later).
2. **Camera:** per-deck default yaw π on Decks 2–3; wall height 4.5 m + dithered cutaway (§2.4, §3.5).
3. **Collision for props:** upper decks currently ignore obstacles (`BoardingScene.ts:796`); add colliders before chests, beacons and boss stages are solid.
4. **RPG scaffolding:** zone tags + hidden step counter in the walk loop (`updateWalkthrough`, same place `walkthroughTarget` moves the hero), SAFE bubble at SPs, boss stages as data (`{ bossId, guards[], dais, triggerRadius }` per room), chest/pickup list per room.
5. **Art in waves:** shared kit (beacon, lockbox, decal sheet) → Deck 1 heroes → Deck 2 → Deck 3 (twenty `meshy-t2.5` one-call tasks).
6. **Rendering:** lightmap pipeline first (biggest win for phone and desktop), then HDR bloom + tone-mapping A/B, then the third quality tier.
7. **Replace per-room `PointLight`s** with baked + emissive (largest single phone win).

**Open items needing a human decision:** §4.4 (brig prisoner, RCK's join point, forward direction, Deck 3 span). Also: the Genesis-account plaque (P14) should be verified before shipping; XRPL result codes listed are standard but should be spot-checked against current rippled docs.

**Not done / not verified:** I did not run the game or see walls and doors on screen, so C5 (wing/atrium wall) and C7 (camera yaw) are code-reading findings. I did not read the RPG battle spec (not present yet). Meshy parameter names and retirement dates are from `docs.meshy.ai/en/api/text-to-3d` fetched 2026-12-09; re-check before scripting. Hero prop sizes are design targets, not Meshy guarantees.
