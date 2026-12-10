# Decisions addendum to Silka's deck-rooms plan (Michael, 2026-12-09)

Companion to `grok/deck-rooms-plan-2026-12-09.md`. **Silka's plan is unchanged** (copied as-is). This file lists only where Michael's 2026-12-09 decisions override it. Line numbers refer to her plan file. The battle-side detail is in `grok/rpg-battle-spec-2026-12-09.md` (§5.1, §6, §7, §9.5–9.6, §17).

| # | Her plan says | Michael decided | Where her plan is affected |
|---|---|---|---|
| 1 | **Brig prisoner:** C8 (line 36) and §4.4(1) (line 257) recommend an unnamed Fleet-trained crew medic. The atrium room notes "Zamn's marker at (3,-3) stays as a talk spot" (line 307). The brig room says "**Prisoner:** the §4.4(1) cameo" (line 438). | **Mr Zamn is the Deck 2 brig prisoner.** The Deck 1 rescue beat moves to the D2 brig. | C8 and §4.4(1): resolved = Zamn. Atrium (line 307): Deck 1 keeps the monument and pickup but loses the Zamn meeting; the hidden detention route can stay as a secret reward (Arc Scattergun). Brig (line 438): prisoner = Zamn in the lit HOLDING CELL CAGE at (-6,-17); cell opens after the Chief Jailer falls; brig then SAFE. Med bay "free heal pod" idea tied to her medic recommendation: not used; save points heal 25% and healing stays scarce. Code/text spots: RPG spec §17.2. |
| 2 | **Forward direction:** §4.4(3) (line 259) leaves it open because the draft puts the bridge at the "front" while the chart room is behind it at lower z. | **The bridge end is the front of the ship.** | §4.4(3): resolved. Room labels like "behind the bridge" mean toward the stern (the lift/lobby end). No geometry change needed. |
| 3 | **Deck 3 span:** §4.4(4) (line 260) says boss checks ~12 → ~20 on a ~50 m deck forces grinding, and offers a grind lane or lowering the Captain's check. §6.3 (line 554+) designs grind lanes. | **Lower the Captain's level** so Deck 3 is a shorter climb. | §4.4(4): resolved = lower the Captain. RPG spec proposes **Captain check L16** (sim: 99.8% win at L16, 88% at L15); D3 span L12 → L16 over ~8–10 battles. The D3 grind lane becomes optional, not needed for the critical path. |

Other decisions that touch her plan (no conflict, recorded for Remy):
- **D2 RCK Core:** confirmed SAFE room where RCK plugs in and unlocks an ability (her plan already marks it safe).
- **Item names in UI:** her flavour names (Liquidity Cell, Drop Vial, Trustline Patch, etc.) are the UI names.
- **Healing:** one starting Liquidity Cell; save points heal 25%.
- **Zamn's 3D model:** use an earlier rigged, animated Zamn from Michael's Meshy account, not the newest one (its shield is wrongly attached). None was found through the read-only API; see RPG spec §17.3.

Still open: which earlier Zamn model to use (Michael to confirm from a share link or task id, or confirm the repo `public/assets/models/mr_zamn.glb`); final Captain level (L16 proposed, L15 narrower).

**Superseded (Michael's Level 1 roster correction, 2026-12-09 evening):** row 3's Captain check L16 is replaced by **Captain ~5**, with the Warden ~2–3 and the Chief Jailer ~4 (party L1 → soft cap ~L5). The Zamn model is resolved: the clean shield-free Zamn from Michael's Meshy account, with the shield as a separate prop. See RPG spec top correction, §18, §19.
