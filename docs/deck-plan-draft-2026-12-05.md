# Warship Deck Plan — DRAFT (2026-12-05)

**Status: APPROVED by Michael 2026-12-05 and BUILT as round 32 (see design doc entry 45). Rooms remain rearrangeable in DeckPlans.ts.**
Source: Michael's design calls, 2026-12-04 → 2026-12-05. Deck 1 is the built reality
(rounds 28–31); Decks 2 and 3 are this draft.

## Design laws (settled, Michael's words)
- **Three decks.** Deck 1 = the hangar deck he landed on. Deck 2 = full size. Deck 3 = smaller.
- **The bridge does NOT live on Deck 1.** At the far end of the hall where the bridge
  sits now (room 08, north tip of the spine, (0,40)) goes an **elevator** up to Deck 2.
  The shaft sits in the same spot on every deck, so you always know where it is.
- **Maps like Zelda.** The deck map gets a page per deck — DECK 1 / 2 / 3 tabs, each floor
  drawn as its own map, rooms lighting up as you visit them (Silka castle method).
- **FF7/8 scene battles** (not Tactics, no grid): walking a room, a fight cuts to a
  separate battle scene; two sides face off with their own moves, turn-based; then
  you're back in the room where you stood. Rooms never need to be arena-sized.
- **Random encounters** while walking; enemy types change as you go up — per-deck tables.
- **Bosses are staged, not random:** the boss visibly stands in his room; the fight
  starts when you walk up to him.
- **Set-piece rooms:** a BRIG holds one of our guys (Mr Zamn or Corn) — free him.
- **Levels 1 → 99, FF-style.** Start at level 1, basic everything. Grinding is a designed
  strategy: pace a hallway, take the random fights, come back taller. Bosses are level
  checks (~5 / ~12 / ~20 on a normal run).

## The elevator
- Shaft room at **(0,40)** on all three decks, 10×10 m. Step in, pick a deck, ride up.
- Deck 1 room 08 stops being the bridge and becomes the **ELEVATOR LOBBY**.
- Build note: elevator = a new room type present on every deck at the same x/z;
  movement/room detection must be deck-aware (rooms on different decks share x/z).

## Deck 1 — HANGAR DECK (built, rounds 28–31)
| # | Room | x | z | w×d | Notes |
|---|------|---|---|-----|-------|
| 01 | CAPITAL HANGAR | 0 | -65 | 74×92 | The big empty hangar; the Striker berthed inside |
| 02 | SECURITY RELAY | 0 | -14 | 14×10 | |
| 03 | SECURITY ATRIUM | 0 | 0 | 24×18 | Central hub; Michael stands here now |
| 04 | ENGINEERING | -18 | 0 | 14×12 | |
| 05 | SHIELD CACHE | 18 | 0 | 14×12 | |
| 06 | COMMAND ACCESS | 0 | 14 | 18×10 | |
| 07 | LEDGER DEFENSE CORE | 0 | 27 | 16×16 | **BOSS: The Ledger Warden stands here, guards the elevator** |
| 08 | ELEVATOR LOBBY | 0 | 40 | 10×10 | Was the bridge — now the lift up |

Encounters: Patrol Drone / Regulator Trooper / Maintenance Bot. Boss level check ~5.

## Deck 2 — CREW DECK (draft; same spine footprint as Deck 1, new rooms)
Mirrors Deck 1's door graph so the ship's spine reads the same from below.

| # | Room | x | z | w×d | Notes |
|---|------|---|---|-----|-------|
| 01 | MESS HALL | 0 | -28 | 16×18 | South end — lounge, crew life |
| 02 | BRIG | 0 | -14 | 14×10 | **Mr Zamn or Corn locked inside — BOSS: The Chief Jailer stands here** |
| 03 | CREW ATRIUM | 0 | 0 | 24×18 | Central hub of the deck |
| 04 | MED BAY | -18 | 0 | 14×12 | |
| 05 | CREW QUARTERS | 18 | 0 | 14×12 | |
| 06 | ARMORY | 0 | 14 | 18×10 | Gear up before the climb |
| 07 | RCK CORE | 0 | 27 | 16×16 | RCK lives here — the ship's computer |
| 08 | ELEVATOR LOBBY | 0 | 40 | 10×10 | Same shaft |

Encounters: Enforcer / Security Hound / Compliance Caster. Boss level check ~12.
Freeing the brig prisoner is the deck's story beat — crew joins you.

## Deck 3 — BRIDGE DECK (draft; small — 24 wide, ~51 deep)
| # | Room | x | z | w×d | Notes |
|---|------|---|---|-----|-------|
| 01 | CHART ROOM | 0 | -2 | 12×8 | Behind the bridge |
| 02 | BRIDGE | 0 | 12 | 24×18 | **BOSS: The Captain stands here, front of the ship** |
| 03 | CAPTAIN'S READY ROOM | 0 | 29 | 12×8 | |
| 04 | ELEVATOR LOBBY | 0 | 40 | 10×10 | Same shaft — you step out here |

Encounters: Elite Bridge Guard / Elite Warden-Caster. Boss level check ~20.

## Enemy roster (11 builds)
8 regular + 3 bosses. Random enemies only exist inside the battle scene, so each needs
just four animations: idle, attack, hurt, fall. Bosses add a room-idle (they stand visible).
Elite recolors of earlier enemies stretch the tables to ~14 fights without new models.
Turnaround sheets: GPT prompt at `docs/gpt-enemy-turnaround-prompt-2026-12-05.md`
(roster board first, full-size per-enemy sheets next, using the board as reference).

## Open for Michael
- Deck 2 room list: swap anything (med bay, quarters, armory, mess hall, RCK core).
- Deck 3: bridge placement, ready room vs observation deck.
- Brig prisoner: Mr Zamn or Corn — his pick.
- Then: build round 32 (three decks + elevator + three-page map).
