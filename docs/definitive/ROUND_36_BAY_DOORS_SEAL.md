# Round 36 — Bay doors seal the hole (Michael, 2026-12-11)

Michael's word after playing Round 35: no platform under the scout. Either
big bay doors that shut the whole section under the Behemoth, or cut the
scene at the fly-in. Built the doors — the fly-in deserved its ending.

## Changes

- **Platform removed.** The recovery-lift platform (and its green strips)
  is gone from `LandingScene`. The Starblade rises on her own power along
  the same measured trajectory; nothing rides under her.
- **Doors close behind her.** `bayDoorOpen` is now two ramps: open 6 -> 10 s
  (as Round 35), hold while the scout crosses the mouth plane (~t 12.7),
  close 14 -> 17.5 s, fully sealed before the 18 s scene end. The two
  leaves (48 x 60 m, ship-local) meet at the centre seam again.
- **Text beats match:** approach -> "The bay doors part. Your fighter rises
  into the ship." -> "Bay doors sealed. XRPMan is aboard."
- Legacy stand-in fallback unchanged (no door fitted to it; it flies the
  same platform-free path).

## Same evening, Michael's second pass (main-chat handoff)

- **Camera stays outside.** It used to drift in through the mouth with
  her. Now it settles below and off the bow quarter and watches the mouth
  the whole way: she flies in, the doors close, and that is it. The pose
  target ends on the bay mouth (0,-12,-28); the camera ends at
  (24,-34,-70), always under the hull, never inside.
- **All writing leaves the screen.** The landing panel (heading, text,
  button) fades out the moment the approach begins and stays out —
  `.landing-ui.is-begun` (opacity 0, no pointer events). A focus-loss
  pause mid-scene resumes with a tap anywhere on the screen, no words.
  Proven live: computed opacity 0 with `is-begun` set while the scene ran.

## Dialogue staging (Michael, 2026-12-11 18:52 CT)

Three separate layers, nothing stacked: the animation, the audio, the
heads.

- **Audio only, during the entry:** XRPMan at t 10.6 (crossing the
  mouth): "Okay, I'm going in. I'm entering the ship." RCK (wingman) at
  t 13.4, as the doors begin to close: "Okay, I'll guard the perimeter."
  Dispatched as `coded:voice-line` events to the existing VoiceDirector
  — the same bus as the boss banter (Harry = XRPMan cockpit radio,
  Hades = RCK CB radio).
- **Heads after the doors:** at t 17.5 (doors sealed) two round portraits
  pop up in the corner — `/assets/avatars/xrpman.jpg` and
  `/assets/avatars/rck.png` — no text, on their own layer
  (`.landing-heads`). Scene length extended 18 -> 21 s so the sealed
  hold with the heads up gets its beat before docking hands over.
- **BLOCKER — the two clips do not exist yet:** generating them via
  `scripts/generate-voice-lines.py` returns ElevenLabs 401. The account
  itself reads fine through the same credential (user endpoint OK), and
  its subscription status reads **past_due** — generation is refused
  until Michael settles the billing. The staging ships anyway: the
  VoiceDirector is a silent no-op on missing lines by design, and the
  moment the clips render (one command, idempotent) they play with no
  further build. Test-slot dataset exposes `heads` and `spoke` (`xr`)
  so the beats are checkable without audio.

## Proof

- `validate-landing` updated: door beats asserted shut -> open -> shut,
  plus a new assertion that at close start (t 14) the fighter's centre is
  metres above the door plane, so the leaves sweep under an empty mouth.
  2,916 swept hull-clearance samples still pass.
- Full `npm test` + `tsc` green; browser boot at `?review=landing`
  re-verified with frames at approach / door opening / through the mouth /
  sealing.
