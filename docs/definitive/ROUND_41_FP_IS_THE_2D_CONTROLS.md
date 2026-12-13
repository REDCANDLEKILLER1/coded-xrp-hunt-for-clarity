# Round 41 — FP is the 2D controls, from inside (2026-12-13)

Michael, on rounds 39/40: "It's basically the same controls as the
2D except you're inside. You get it?" Taken literally this time: the
stick schemes (38 wheel, 39 heading, 40 softened heading) are ALL
deleted. In first person the finger now runs the identical code path
as third person:

- One finger picks a point on the floor through the active camera
  (`pick()`) and he runs to it on the shared target movement; drag
  re-picks, exactly like the top view. Lift the finger, he stops.
- From eye level, a finger near screen center casts a ray over the
  horizon with no floor hit — `pick()` falls back to the ray
  flattened onto the deck, 20 m out: run that way.
- While he runs to a finger target, the view eases to face the run
  (capped 2.2 rad/s) — you're inside him, you look where he goes.
  Two-finger look/pitch, pinch zoom, double-tap interact: unchanged.
  Keys stay a desktop-only extra and yield to any finger target.
- FP chase speed 5.5 m/s (2D walk is 4.2; his round-37 word was that
  holding in FP should run, not walk).

## Verification (CDP probe, real touch, local preview)

- Touch up-left of center: he ran (drive 1.00), total 2.75 m on the
  starved test box, segment headings 0.073 / 0.073 rad — bend 0.000:
  a dead-straight line to the picked point.
- The heading itself was only ~4° left of straight for a finger
  ~70 px left of center — direction is proportional to where the
  finger points, which is the feel he described ("a little left =
  a little left"); no stick ratio math remains to be oversensitive.
- After lift: drive 0.00 / walk false — stopped. (0.82 m of travel
  between the last hold sample and the stopped sample is one starved
  frame of lift-processing lag on the test box; at phone frame rates
  a frame is ~0.09 m.)
