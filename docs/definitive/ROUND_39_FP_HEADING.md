# Round 39 — FP finger sets a heading, like the 2D view (2026-12-12)

Michael's correction of round 38, in his words: the steering wheel
"just spins around in circles." What he meant: "when you touch the
screen in the middle, it runs straight. If you move your finger to
the left, it goes left a little. Unless you want to move fast to the
left, you would turn left hard. As long as my finger's on the screen,
it should run straight. It's just like the 2D view."

## Change (BoardingScene, FP stick only — supersedes round 38's stick)

- Touch-down records `baseYaw`. The stick's direction from its anchor
  is a compass offset from that yaw: `targetYaw = baseYaw +
  atan2(sx, sz)` — up = straight ahead, a little left = a little left,
  hard left = a hard swing. Deflection magnitude = speed (the same
  3.4 → 7.6 m/s walk/run curve).
- The camera yaw eases onto the heading (rate dt*7) while he runs
  along the current facing — so the path bends gently onto the
  heading, then runs STRAIGHT while the finger holds still. No
  continuous turn rate anywhere in the touch scheme; nothing can
  circle.
- Keyboard FP keeps round 38 (A/D turn, W/S walk, Shift run) —
  desktop testing only. Two-finger look, pinch/wheel zoom,
  double-tap interact, third person: unchanged.
- HUD hint: TOUCH + PUSH: RUN THAT WAY · TWO FINGERS: LOOK · PINCH:
  ZOOM · DOUBLE-TAP: USE.

## Verification (CDP probe, real touch input, local preview)

- Stick engaged on touch; push up-left (offset −0.665 rad): yaw eased
  0 → −0.38 → −0.55 → −0.64, converging on −0.665 and STOPPING there
  (a turn-rate wheel would have kept winding past it).
- Drive read 1.00 throughout; with the finger held still he kept
  running, segment distances 0.76 m then 1.52 m, and the bend between
  the two run segments was 0.106 rad — the tail of the camera ease,
  not a circle. Frame starvation on the test box stretches every
  timed phase (rounds 37/38 caveat); the shape of the motion —
  turn onto the heading, then straight — is what the probe proves.
