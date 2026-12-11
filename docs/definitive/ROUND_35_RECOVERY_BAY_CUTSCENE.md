# Round 35 — recovery-bay cutscene: the Meshy Behemoth and Starblade fly

Michael's order, 2026-12-10 late night / 2026-12-11 04:58 CT: "do that cut scene". The 2D boss fight now ends in a 3D recovery: the Neon Starblade scout flies up into the ventral bay of the Regulatory Behemoth, the flagship that lives only in this cutscene, never in the 2D game.

## What changed

- **New runtime models** (meshopt + KHR_mesh_quantization + 3 embedded 2K WebP PBR maps each; no Draco, no external textures):
  - `regulatory_behemoth.glb` — the Meshy Regulatory Behemoth, 216 MB / 2,121,036 triangles raw → **7,102,224 bytes, 830,530 triangles / 549,941 vertices**. True Meshy metres: 189.3 wide × 48.7 tall × 191.0 long, bow −Z, ventral bay down.
  - `fighter_neon_starblade.glb` — the Meshy Neon Starblade scout, 122 MB / 1,094,194 triangles raw → **4,145,012 bytes, 357,518 triangles / 259,679 vertices**. Baked nose +Z: 5.92 wide × 1.31 tall × 8.80 long, belly min.y −0.505 (PARKED_HEIGHT). Dark armor, blue canopy, green X centre ring.
  - Simplification was error-capped (0.0001 of extent): max deviation ~19 mm on the Behemoth, ~0.9 mm on the Starblade. Full-geometry masters (13.8 MB / 8.1 MB) are retained in `~/workspace/coded-landing-scratch/` as fallback. Side-by-side full-vs-opt renders: mean pixel diff < 1.1/255, no visible damage at zoom.
  - The old stand-ins stay: `regulatory_warship_open` and `fighter_player` are untouched on disk. The cutscene falls back to the stand-in at runtime if the Behemoth fails to load, instead of stranding the player after the boss fight.
- **Landing fit** (`LandingPlan.ts`): the Behemoth is scaled 0.63 and shifted z −34.3 so her ventral bay sits over the existing dock point (bay mouth centre z +10 m → world z −28); the keel lands at −15.2 m, ~2 m clear of the fighter's top on leg 1. The fighter trajectory is unchanged — the pose was measured, not moved.
- **Ventral bay door** (`LandingScene.ts`): two leaves, each 24 × 1.5 × 60 m of dark hull with a thin red emissive seam, childed to the warship scene in ship-local true metres. Closed at approach start, parting smoothstep 6 → 10 s, fully open before the scout crosses the mouth plane (~t 12). The door is skipped on the legacy fallback ship (its bay is already open).
- **Fighter swap** (`MeshRuntime.showLanding`): the default/player key now flies the Starblade; `xrpl_striker` and `ledger_warden` keep their legacy fighters, because boarding still needs their pilot/canopy nodes. The Meshy ships carry no sockets — no canopy or pilot-exit behavior was invented for them.
- **Opening camera** (`landingPose`): pulled back (72,−52,−132) → (95,−68,−172) with a wider narrow-screen widen, because the Behemoth is wider (119 m vs 81 m) and her stern sits closer to the opening camera. Both fade out by t=10; the docked framing and the fighter trajectory are unchanged.

## Measured numbers

| Check | Result |
|---|---|
| Behemoth bay, outer mouth | ~47 × 59 m around z +10 |
| Behemoth bay, inner shaft | ~24 × 38 m around z +8 |
| Behemoth bay, interior deck floor | y +6.7 m; keel y −24.2 m (loaded) |
| Bay door | 48 × 60 m, plane y −21.5 (ship-local); covers the shaft with 6 m+ margin |
| Behemoth blade-wing symmetry (nearest-mirror-vertex) | median 0.064 m, p90 0.132 m, p99 0.212 m, max 0.509 m at runtime scale |
| Behemoth hull symmetry | median 0.074 m, p99 0.450 m |
| One-sided ventral greeble | ~3.2 × 1.9 × 2.8 m, 2,965 verts (0.05%), starboard-bow; Meshy sculpt noise, **not repaired** |
| Starblade wing symmetry | median 0.005 m, p99 0.052 m, max 0.202 m |
| **Wing verdict** | **PASS — blades mirror, no warp** |

## Verification completed

- `npx tsc --noEmit` clean. Full `npm test` passes (exit 0).
- `scripts/validate-landing.mjs`: opening-shot framing fits the full hull at portrait 390/844 (NDC 0.625 / 0.126) and landscape 844/390 (0.577 / 0.744); **2,916 swept hull-clearance samples** — all three landing fighters swept on both legs against the Behemoth (corridor-filtered 22,717-triangle bay/keel mesh) and against the stand-in, zero intersections; bay-door beats (`bayDoorOpen(0)=0`, `(6)=0`, `(10)=1`, `(18)=1`); atomic docking failure/retry/reload and isolated save.
- `scripts/validate-asset-consumers.mjs`: OK — 181 manifest entries, every one consumed, every reference resolved.
- Browser boot of `?review=landing` (headless Chromium, swiftshader, 800×500 + DETAIL: LOW): the Behemoth renders as a huge red-lit flagship with the closed door slab and red seam visible under the hull; the cutscene UI ("REGULATORY WARSHIP · RECOVERY BAY", BEGIN APPROACH) loads and starts. At t=8 the door leaves are visibly parted and a zoom into the gap shows the Starblade herself — pointed nose, swept wings, blue canopy, green fin — flying in through the mouth. At t=12 the camera is inside the bay among the red-lit deck levels, lift engaged. At t=16.5 the lift platform has risen into the bay at the docked height with the door fully open (`door=1.000`, stage `recovery`, correct text). The docked fighter herself is hidden behind her own lift platform from the low docked camera — pre-existing framing (the lift and the camera end (10,−13,−46) are unchanged from earlier rounds; the old fighter hid the same way), not a defect: the fighter is proven rendering in the scene at t=0 and t=8, and the validator proves her geometry, bounds and sweep.
- Headless note: `SceneController` clamps dt to 0.05 s/frame (pre-existing engine rule), so under swiftshader the 18 s cutscene plays at ~1/15–1/90 real time (the full boot took ~31 min of wall time). The boot was verified at 800×500 + DETAIL: LOW for that reason. On real hardware at 60 fps the clamp never engages and the cutscene plays in real 18 s. This is a verification artifact, not a game bug — the clamp was not touched.

## Known limits

- The Meshy ships are single-mesh, single-material: no per-part materials, no pilot/canopy sockets, no animations. Boarding keeps the legacy fighters for that reason.
- The one-sided ventral greeble is left as Meshy made it; it reads as hull detail at cutscene distance.
- The full-geometry masters live only in scratch (`~/workspace/coded-landing-scratch/`), not in the repo.
- Screenshots: `/tmp/landing-t00-approach-door-closed.png`, `/tmp/landing-t08-door-opening.png`, `/tmp/landing-t12-through-mouth.png`, `/tmp/landing-t165-docked.png` (headless, 800×500, LOW detail).
