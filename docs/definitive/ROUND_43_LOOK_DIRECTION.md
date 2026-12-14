# Round 43 — two-finger look un-inverted in first person (2026-12-13)

Michael, first play of the round-42 ceilings: "I love it. The only
thing is when you hold both fingers on the screen and you look right
it looks left — it's inverted. Everything else is right."

## Change

The two-finger drag (and the desktop right-drag look) shared the
orbit sign from third person: drag right rotated the yaw the way an
orbit camera wants, which inside his head is backwards. In first
person the sign is now flipped — the head turns WITH the fingers:
drag right = look right, drag left = look left. Third person's
orbit direction is untouched (he never flagged it), and pitch is
unchanged (drag up already looked up — that's how he found the
ceiling question in the first place).

## Verification (CDP probe, real two-finger touch)

- Drag right in steps: yaw 0 → +1.08 (view turned right).
- Drag left back past the start: yaw → −1.08 (view turned left).
Symmetric, correct sign both ways.
