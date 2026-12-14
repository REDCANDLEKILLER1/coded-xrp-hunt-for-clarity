# Round 44 — facing arrow on the corner map (2026-12-13)

Michael: "On the little mini map in the corner it should have a
little arrow showing which way you're running, which way you're
facing."

## Change

- Both corner maps (walkthrough and combat paints of the same
  canvas) now draw a green wedge around the white hero dot, tip
  pointing along his facing: first person reads the camera yaw,
  third person / combat reads the hero's own facing. While running,
  facing and running direction are the same thing in both views
  (the FP camera eases onto the run; the hero turns into his run).
- One shared helper (`drawFacingArrow`) takes a canvas-space
  direction, so each map applies its own axis scales first
  (walkthrough: uniform; combat: 2.2 x / 1.8 z).

## Verification (native canvas pixels, measured not eyeballed)

Two mirrored FP runs, map canvas pulled directly via toDataURL:
- Run up-left (dx −0.38, dz +1.03): arrow tip measured at canvas
  offset (−1.0, −4.7) from the dot — up and slightly left. ✓
- The mirrored run up-right reads the mirror image. ✓
(The wedge is small; an enlarged screenshot read ambiguously, so
the verdict rests on the pixel measurement — farthest arrow-green
pixel from the dot gives the tip direction.)
