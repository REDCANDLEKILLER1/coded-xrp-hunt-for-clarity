# Elevator animation spec — deck level (783608c)

**Ask (Michael, 2026-12-09):** "I would like to animate the elevator as well."
**Build read:** `origin/muse/rck-empty-mothership` @ `783608c`. I fetched it again; the branch has not moved. For Remy to implement. Nothing was committed to `muse/*`, `astra/*` or `main`, and nothing on Vercel was touched.
**Date:** 2026-12-09 (CT). Author: Grok (playtest and design).

## 1. How a ride works today

### Code path (file:line at 783608c)
- **Lobby panel.** `BoardingScene.ts:567-578` builds `.boarding-elevator` with the label "ELEVATOR" and three buttons, `DECK 1/2/3`. Each button's aria-label is `Ride the elevator to deck N, <deck name>`, and its click calls `this.rideToDeck(index)`. CSS is in `src/style.css:887-892`: bottom-centre, `min-height:44px` buttons, `touch-action:manipulation`.
- **Panel visibility.** `BoardingScene.ts:865-866`: `elevatorPanel.hidden = vesselRoomId !== ELEVATOR_ROOM_IDS[deckIndex]`, and the button for the current deck is disabled. The elevator rooms are `bridge` / `d2_elevator` / `d3_elevator` (`DeckPlans.ts:20`), all at the shaft (0,40). Each lobby is 10×10 m (z 35..45). Its only door is on the south wall at z=35, leading to the core / ready room (`DeckPlans.ts:52`, `boarding-deck.json` door `core↔bridge`).
- **The ride itself.** `BoardingScene.ts:829-845`, `rideToDeck(deck)`:
  - It returns early if the target is the current deck.
  - `clearWalkthroughInput()` (698-700) drops the drag target and clears keys.
  - `this.deckIndex = deck` happens **synchronously**.
  - The hero is teleported: `hero.position.set(target.x, deck*DECK_LEVEL, target.z-3)` → (0, deck×6, 37), and `hero.rotation.y = Math.PI`.
  - `vesselRoomId` becomes the target lobby. It is added to visited.
  - On return to deck 0, it sets `room='bridge'` and calls `enterPeacefulRoom` (campaign only).
  - The crew is hidden on the upper decks and in the walkthrough.
  - `say("DECK n · <name>")` puts a 4 s message in the hint line (893).
  - `paintWalkthroughHUD()` (847-866) swaps which deck's rooms and doors are visible (`roomGroups`, `doorGroups`, deck-1 dressing).
- **Camera.** Nothing in `rideToDeck` touches the camera. The peaceful follow camera (`BoardingScene.ts:819-821`) eases toward `hero + (0, 5.4·zoom, −8.3·zoom)` with `lerp(…, 1−exp(−dt·8))` every frame. So after the teleport the camera **slides** about 6 m up or down to catch the hero.
- **No tween or fade.** There is no ride state, no timer, no fade overlay, no door motion tied to the ride, and no sound call in `rideToDeck`. The existing door system (`updateWalkthroughDoors`, 734-750) only opens doors when the hero is near them.

### Measured (shortcut `/?review=walkthrough`, desktop, local Vite)
I placed the Sentinel in the deck-1 lobby and triggered the elevator DECK 2 button with a DOM click.

| sample | deck | hero (x,y,z) | camera y |
|---|---|---|---|
| before | 0 | (0, 0, 38) | 6.47 |
| first frame after click (+3.0 s wall, box ~1 fps) | **1** | (0, **6**, 37) | 10.64 |
| +8.3 s | 1 | (0, 6, 37) | 12.40 |
| +13 s … +39 s | 1 | (0, 6, 37) | 12.45 (settled) |

- Frames: `grok/playtest-shots/deck-elevator-ride-00-before-deck1.jpg`, `…-01-first-frame-after-deck2.jpg`, `…-02-camera-settled-deck2.jpg`. Data: `grok/playtest-logs/deck-783608c/elevator-ride-frames.json`.
- What changes in one frame: the HUD goes from "01 · CAPITAL HANGAR" to "DECK 2 · 08 · ELEVATOR LOBBY", the hint shows "DECK 2 · CREW DECK" for 4 s, deck 1 vanishes, deck 2 appears, and the panel highlights DECK 2. The hero is hidden behind the foreground door frame in the before shot, and visible through the doorway afterwards.

### Verdict on "just a cut"
**Mostly accurate, with one nuance.** The deck swap and the hero teleport are a true cut: they happen inside one synchronous call, with 0 s of ride time and no fade, door or sound. The only motion afterwards is the follow camera easing up or down the 6 m. On a 60 fps device that settle takes roughly 0.4–0.6 s, and on the box's ~1 fps it stretched over several seconds because of the 0.05 s step cap (`SceneController.ts:58`). It reads as a drift after a cut, not as a ride. So Michael's description is right: today it is a cut, followed by a short camera slide.

## 2. Spec: animate the elevator

### 2.1 Idea
Treat **the lobby itself as the elevator car**. Each deck's lobby is the same 10×10 room stacked 6 m apart on the shaft at (0,40). Its only door is the south door at z=35. The ride:
1. closes that lobby door in front of the hero,
2. while the door is shut, swaps which deck is rendered and moves the hero to the target level,
3. plays a short "in motion" beat (a floor-number readout and a hum),
4. opens the door on the new deck.

This respects Michael's rule from 2026-12-06: you never see another deck. The swap happens behind a closed door, so there is no shaft view and no floating door. The rise or drop is **conveyed**, not shown from outside: the readout counts floors, the camera bobs slightly, and a hum plays.

### 2.2 The car and its geometry
- **No new elevator model is needed.** Reuse the lobby room and its south door. The door is already a pair of sliding leaves plus the Meshy blast-door frame (`doorPanels` entry with `door.a/b` = core↔bridge on deck 1; d2_core↔d2_elevator; d3_ready↔d3_elevator). Tag those three door entries as elevator doors: `isElevatorDoor = ELEVATOR_LOBBY_DOORS.has(door)`. Add a small lookup in `DeckPlans.ts`, e.g. `ELEVATOR_DOOR_Z = 35`.
- **Add one small readout.** A 3D plane or a DOM chip above the elevator door, inside the lobby, reading `DECK 1 / 2 / 3` with the current deck lit. During the ride it steps through the floors. A DOM chip in the elevator panel ("ELEVATOR · 1 → 3") is the cheaper option and works on phones.
- **Optional:** a thin ceiling light strip in the lobby that pulses while moving. It costs one emissive material.

### 2.3 Timeline (ride time in **game seconds**, which are capped per frame, see 2.9)
| phase | duration | what happens |
|---|---|---|
| `closing` | 0.6 s | Input locks. The lobby's south door slides shut (leaf openness 1 → 0) even if the hero stands near it. `sfx 'elevatorDoor'`. The panel disables all buttons. |
| `sealed` | 0.15 s | The door is fully shut. **Swap:** `deckIndex = to`, hero y = to×6, same (x,z) inside the car, and the target deck's rooms and doors render while the old deck hides. Snap the camera to the new follow offset, so there is no post-cut slide. |
| `moving` | 1.2 s per deck of distance (1 deck: 1.2 s; 2 decks: 2.0 s) | The readout steps through the floors. Camera micro-bob ±0.04 m at ~2 Hz (skipped for reduced motion). Hum loop plays. |
| `arriving` | 0.2 s | Ding. The readout settles on the target deck. |
| `opening` | 0.6 s | The target lobby's south door slides open. `sfx 'elevatorDoor'`. |
| `done` | — | Input unlocks. The existing `say("DECK n · NAME")` shows. The panel returns to normal. |

**Total:** about 2.75 s for one deck, about 3.55 s for two decks. That is long enough to read as a ride and short enough not to annoy on repeat trips.

### 2.4 Doors
- Reuse `doorPanels[i].openness` and the leaf-shift math in `updateWalkthroughDoors` (734-750). During a ride, override the sensed/target logic for the elevator door only: `target = ride.phase in {closing, sealed, moving, arriving} ? 0 : 1`.
- The door open/close rate stays the existing `dt*2.5`. For a guaranteed 0.6 s, drive it with the ride clock instead: `openness = 1 − phaseProgress` while closing, and `phaseProgress` while opening.
- The south lobby door on the **target** deck must also be closed at the swap, so opening it is visible. Set its `openness = 0` in the `sealed` phase.

### 2.5 Rise or drop, and deck loading/unloading
- The decks are already all built at load, as room groups offset by `deck*DECK_LEVEL` (`BoardingScene.ts:455-463`). "Loading" is just a visibility switch (`paintWalkthroughHUD` 852-864). No asset streaming is involved.
- The swap is one call, `applyDeckVisibility()`, extracted from `paintWalkthroughHUD`, run in `sealed` while the door is closed.
- Keep hero x and z. Only y changes by (to−from)×6. Keep the hero facing south (π), toward the door that will open, so the opening reads as "doors open onto the new deck".

### 2.6 Camera
- **During the ride:** stay in the normal third-person follow, behind the hero, inside the car. The foreground door frame already sits between the camera and the lobby. With the elevator door **closed**, that frame fills with the closed leaves, which sells "inside the car".
- **At the swap:** set the camera directly to the follow target (`camera.position.copy(focus + offset)`) instead of lerping, so the 6 m level change is hidden behind the closed door.
- **Micro-bob** during `moving`: `camera.position.y += 0.04·sin(2π·2·t)`. Off for reduced motion.
- Two-finger orbit and pinch are ignored during the ride (input lock).

### 2.7 Hero and RCK
- The hero stands in the car at (0, deck×6, 37), idle animation, facing the door. No movement input is applied.
- **RCK** is not present on the deck today (the shortcut shows no wingman, and the crew is hidden on the upper decks). Plan for later: if a companion (RCK or Mr Zamn) is following, put him beside the hero inside the car, offset (+1.2, 0, −0.8), and move him with the same y change in `sealed`. Today that is Mr Zamn on deck 1 in the campaign only (`updatePeacefulCrew`, 712-727).
- RCK voice hook: an optional line at `arriving`, e.g. "Deck three. Bridge deck." Use the existing `coded:voice-*` events. Out of scope until RCK lines exist for the deck.

### 2.8 Sound hooks
`Sfx.ts` has `'pulse' | 'deny' | …`. Add three small voices: `elevatorDoor` (slide hiss), `elevatorHum` (loop while `moving`), `elevatorDing` (arrival). Until new assets exist, map them to `pulse` at low gain for the door and ding, and skip the hum. Call `sfx.play(...)` at the phase entries.

### 2.9 Input lock, phone tap target, reduced motion, low fps
- **Input lock:** while a ride is active, `updateWalkthrough` skips movement, floor-drag steering, pinch and orbit. Also ignore DECK MAP (button and KeyM) and other elevator buttons. The STAR MAP exit stays available.
- **Phone tap target:** keep the existing panel (`style.css:890`, min-height 44 px). During a ride show it disabled, with the readout chip "ELEVATOR · 1 → 3".
- **Reduced motion** (`prefers-reduced-motion: reduce`, already used in `style.css:569`): keep the door close and open, but shorten `moving` to 0.4 s and drop the camera bob. Never skip the swap-behind-door, because that is what hides the deck change.
- **Low fps / step cap:** `SceneController.ts:58` caps dt at 0.05 s, so at low fps game time runs slower than wall time. The ride must advance on the **same capped dt** as the rest of the scene so it stays in sync with the doors. Add a **wall-clock watchdog**: if a ride lasts more than 12 s of wall time, jump to `done`. Optionally, in a later round, raise the cap for this scene only. That is a separate decision.

### 2.10 Cancel and soft-lock guard
- There is no player cancel. A ride is short and not cancellable, which avoids half-swapped decks.
- **Guard:** the deck swap happens exactly once, in `sealed`. `done` always restores input, re-enables the panel, and re-applies the target deck visibility. On `dispose`, scene change or STAR MAP, call `finishRide()` to land on the target deck.
- If the tab is hidden (`bindFocusPolicy`, 624), pause the ride clock together with the scene. Do not abort mid-swap.
- Invariant to assert: after `done`, `deckIndex === to`, `hero.y === to*6`, the hero is inside the target lobby, and the elevator door is open.

### 2.11 Test hooks
- Test-slot dataset on `.boarding-ui` (next to the existing ones at 1226+): `data-elevator-phase` (`idle|closing|sealed|moving|arriving|opening|done`), `data-elevator-from`, `data-elevator-to`, `data-elevator-progress` (0..1), `data-deck`.
- Put the pure timing in a new file, `src/game/definitive/ElevatorRide.ts`, with no three.js dependency:
  `advanceRide(state, dt, opts:{reducedMotion}) → {state, events[]}`, where events are `swap`, `doorClose`, `doorOpen`, `ding`, `humStart`, `humStop`.
- New validator `scripts/validate-elevator-ride.mjs`, wired into `npm test`:
  - phase order and durations (2.75 s / 3.55 s ± 1 frame),
  - the `swap` event fires exactly once, inside `sealed`,
  - reduced motion shortens `moving` to 0.4 s,
  - the watchdog ends a ride,
  - `rideToDeck` starts a ride instead of teleporting (source check),
  - the dataset hooks exist.

### 2.12 Pseudocode
```ts
// ElevatorRide.ts (pure)
type Phase = 'idle'|'closing'|'sealed'|'moving'|'arriving'|'opening'|'done';
const T = { closing: .6, sealed: .15, movingPerDeck: 1.2, movingTwoDecks: 2.0, arriving: .2, opening: .6 };
export function startRide(from:number, to:number): RideState { ... phase:'closing' ... }
export function advanceRide(s:RideState, dt:number, o:{reducedMotion:boolean}) {
  s.t += dt; const events = [];
  const moving = o.reducedMotion ? .4 : (Math.abs(s.to-s.from)===2 ? T.movingTwoDecks : T.movingPerDeck);
  while (s.t >= durationOf(s.phase, moving) && s.phase !== 'done') {
    s.t -= durationOf(s.phase, moving); s.phase = next(s.phase);
    if (s.phase === 'sealed') events.push('swap');        // exactly once
    if (s.phase === 'arriving') events.push('ding');
    if (s.phase === 'opening') events.push('doorOpen');
  }
  return { state: s, events };
}

// BoardingScene.ts
private rideToDeck(deck:number) {
  if (this.ride || deck === this.deckIndex || deck out of range) return;
  this.clearWalkthroughInput();
  this.ride = startRide(this.deckIndex, deck);
  sfx.play('elevatorDoor');
}
// in updateWalkthrough(dt), before movement:
if (this.ride) {
  const { state, events } = advanceRide(this.ride, dt, { reducedMotion: this.reducedMotion });
  this.ride = state;
  for (const e of events) {
    if (e === 'swap') {                       // behind closed door
      this.deckIndex = state.to;
      this.hero.position.set(0, state.to*DECK_LEVEL, 37); this.hero.rotation.y = Math.PI;
      this.vesselRoomId = ELEVATOR_ROOM_IDS[state.to]; this.vesselVisited.add(`${state.to}:${this.vesselRoomId}`);
      if (state.to === 0) { this.room = 'bridge'; if (!this.walkthrough) this.enterPeacefulRoom('bridge'); }
      this.applyDeckVisibility();
      this.snapCameraToFollow();
      this.closeElevatorDoor(state.to);
    }
    ...
  }
  this.driveElevatorDoor(state);              // openness from phase progress
  this.paintElevatorReadout(state);
  if (state.phase === 'done' || wallClock(this.ride) > 12) this.finishRide();
  this.paintWalkthroughHUD(); return;          // input locked
}
private finishRide() { this.ride = null; this.openElevatorDoor(this.deckIndex); this.say(`DECK ${this.deckIndex+1} · ${...}`); this.paintWalkthroughHUD(); }
```

### 2.13 Touched files (for Remy)
- **New:** `src/game/definitive/ElevatorRide.ts` (pure state machine and timings).
- `src/game/definitive/BoardingScene.ts`: `rideToDeck` starts a ride (829-845). Tick it in `updateWalkthrough` (772+). The elevator-door override in `updateWalkthroughDoors` (734-750). Extract `applyDeckVisibility()` from `paintWalkthroughHUD` (847-866). `snapCameraToFollow()` next to the follow camera (819-821). Dataset hooks (1226+). Panel disabled state (865-866).
- `src/game/definitive/DeckPlans.ts`: `ELEVATOR_DOOR` lookup (which door is each lobby's south door).
- `src/style.css`: the readout chip in `.boarding-elevator`, and a reduced-motion rule.
- `src/game/audio/Sfx.ts`: optional `elevatorDoor` / `elevatorDing` / `elevatorHum` voices, falling back to `pulse`.
- **New:** `scripts/validate-elevator-ride.mjs`, added to the `npm test` script in `package.json`.

### 2.14 Acceptance (Michael)
1. Stand in any lobby and tap DECK n. The south door closes in front of you, there is a short hum with the floor readout stepping, a ding, and the door opens on the new deck.
2. You never see the other deck or a floating door during the ride.
3. The ride takes about 2.75 s (one deck) or 3.55 s (two decks) at 60 fps, and never hangs. The watchdog ends it.
4. You cannot move, drag, pinch or open the deck map mid-ride.
5. Reduced motion keeps the doors but shortens the ride.
