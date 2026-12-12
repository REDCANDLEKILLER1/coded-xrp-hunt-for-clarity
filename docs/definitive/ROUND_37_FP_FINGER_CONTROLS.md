# Round 37 — First-person finger controls (2026-12-11)

Michael's spec (19:02 CT): zoom in further in first person; hold the
finger down and he RUNS; finger left/right goes left/right like third
person; push up/down looks up/down if it works; no attack in FP —
interacting is double-click.

## What shipped (main 8d03f38, via e8312ed + b67f373 + b4655ac)

- **The finger is a stick in FP.** One finger down anchors a stick;
  drag direction = move direction relative to where he looks (forward
  into the screen, sideways strafes). Deflection scales speed from a
  3.4 m/s walk to a 7.6 m/s run at full push. Keyboard keeps working in
  FP: WASD walks where he looks, Shift runs (4.2 / 7.6 m/s).
- **Look:** two-finger drag turns AND tilts (pitch clamped ±~57°);
  right-mouse drag does the same on desktop. TP keeps its scheme.
- **Zoom:** pinch in FP (and the mouse wheel) zooms the view itself —
  camera FOV narrows up to 3x. TP pinch/wheel unchanged (camera range).
- **Double-tap / double-click = interact** in FP (campaign only, same
  guard as the E key). No attack in the walk, as ordered.
- FP hint line on the HUD now reads the FP controls; TP hint unchanged.
- Test-slot HUD readout extended: x/z, fp, pitch, zoom, stick, plus
  drive/dir/walk debug fields.
- **Fix shipped same round:** the FP stick now clears on focus loss
  with the rest of the walkthrough input — a notification mid-drag
  can't leave him running with no finger down.

## Verification (honest)

The test box renders this scene at a crawl in headless swiftshader and
its input/display lag runs several seconds, which made touch filming
unreliable (one CDP touch call never even settled). What is proven on
the live build: FP toggle (screenshot, eye-level hangar), wheel zoom
(dataset 1.00 -> 1.56), the full FP drive pipeline — drive engaged
(1.00), view-relative direction, hero position advancing — via the
keyboard path that shares the stick's code, and stick registration on
touch (stick:true across three runs). The two-finger pitch and the
touch-drag itself are code-reviewed and share the proven drag handler,
but were not isolated on camera in this environment; Michael's phone
is the real test device. Full test suite + tsc + build pass.
