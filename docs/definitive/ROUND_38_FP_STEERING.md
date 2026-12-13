# Round 38 — First person steers, never strafes (2026-12-12)

Michael, playing on the ship: in first person, holding the finger and
going left/right must TURN him — "if you go left he actually turns
left, not strafes."

## Change (BoardingScene.updateWalkthrough, FP branch only)

- The one-finger stick is now a steering wheel + throttle:
  - left/right deflection = turn rate (max 2.3 rad/s, same sign
    convention as the two-finger drag look: deflect right, yaw falls);
  - up deflection = forward throttle (push far = run, same
    3.4 → 7.6 m/s curve), down = back up at 55% speed;
  - deadzone 0.18 per axis, so a pure-up push doesn't drift-turn.
- Keyboard FP matches: A/D (and arrows) turn, W/S walk, Shift runs.
- While turning in place the hidden hero's facing eases to the camera
  yaw, so toggling back to third person never snaps him around.
- Strafe is gone from FP entirely. Third person untouched (tap-target
  lead). Two-finger look (yaw + pitch), pinch/wheel zoom, double-tap
  interact: unchanged.
- HUD hint now reads: HOLD FINGER: PUSH UP = RUN · LEFT / RIGHT =
  TURN · TWO FINGERS: LOOK · DOUBLE-TAP: USE.
- Test slot gained a `yaw` readout for probes.

## Verification (CDP probe, local preview build)

- FP toggled on at the walkthrough spawn (1.70, −62.50).
- ArrowLeft held: yaw 0 → 0.11 with position EXACTLY unchanged
  (moved 0.00 m) — he turned and did not slide. That is the fix.
- W held next: he advanced 0.21 m along the new facing.
- Magnitudes are small because the test box renders this scene at a
  crawl under swiftshader (same documented limit as round 37: frame
  starvation shrinks every timed hold). Direction and the
  no-translation-while-turning property are what the probe can prove;
  turn feel/speed are Michael's phone call, and the rate is one
  constant (2.3) if he wants it quicker or slower.
