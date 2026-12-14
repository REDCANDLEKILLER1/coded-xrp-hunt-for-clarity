# Round 42 — full-height walls and ceilings (2026-12-13)

Michael, after round 41 landed: looking around in first person,
"the walls are just a little bit short and we need ceilings... when
you're in a room you can see the ceiling."

Measured: the empty-vessel walls stood 1.25 m (hangar 2.8 m) — below
the 1.68 m first-person eye line, so he saw clean over them, and no
room had a ceiling at all.

## Change (buildEmptyWalkthroughRoom)

- Walls now run 5.4 m — the full usable deck height (deck pitch 6 m)
  in every room, hangar included.
- Door cuts get lintels: wall continues over each doorway above a
  2.6 m door head instead of the opening slotting to the wall top.
- Every room gets a ceiling at 5.4 m: the floor's steel-plate
  texture, darker, on a plane facing DOWN only (FrontSide) — visible
  from inside, invisible from the top-down view, which is unchanged.
- Ceiling material carries a tuned emissive through the same panel
  texture (0xbfccd4 × 1.35): the room lights sit below the ceiling
  line, and the first two test shots proved a plain material reads
  as a black void. The final shot shows panels, seams and bolts
  reading clearly overhead.

## Verification (screenshots, inspected before shipping)

- FP looking up: paneled steel ceiling fills the view, seams and
  corner bolts legible.
- FP level: ceiling band meets the far wall over the doorway.
- TP: hero and the scout fully visible from above — the ceiling
  does not hide the room (single-sided plane working as designed).
