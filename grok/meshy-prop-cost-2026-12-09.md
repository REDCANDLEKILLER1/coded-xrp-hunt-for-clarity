# Meshy prop cost for the deck rooms (read-only check, 2026-12-09)

Scope: Silka's prop list in `grok/deck-rooms-plan-2026-12-09.md` line 19: 20 hero props (one per room) + 2 shared kit props (save beacon, lockbox chest). **No generation was run and nothing was spent.** Only read-only calls were made: balance and the task list.

## Balance
`GET /openapi/v1/balance` → **3320 credits** (3000 monthly + 320 permanent).

## Price per textured prop
Sources: pricing https://docs.meshy.ai/api/pricing.md · models/deprecations https://docs.meshy.ai/en/api/v2/models

| Option | Credits | Note |
|---|---|---|
| Image/Text to 3D, `ai_model: meshy-t2.5`, textured 2K/4K (`texture_model: meshy-7`) | **15** | Silka's choice. meshy-7 retires for 3D generation on 2026-12-31 but stays available as a texture model, so this combination keeps working. |
| Same, mesh only (no texture) | 5 | Then retexture +10 (2K/4K) = 15 total; no saving. |
| `meshy-7.5` / `meshy-7.1` / `meshy-6`, textured 2K/4K | 30 | Double the price. |
| 8K textures on meshy-t2.5 | 20 | Not needed for game props. |
| Legacy preview + refine (two steps) | 5 + 10 | Stops working 2027-03-15; no saving vs one-call 15. |
| Remesh (LOD) | 5 | Only if an LOD1 is made in Meshy instead of Blender. |
| Rigging 5 · rig-check 1 · animation 3 per action | — | Not needed for props. Zamn uses the existing rigged model. |

**Per prop: 15 credits.**

## Total
| Group | Props | Credits |
|---|---|---|
| D1 hero props (hangar beacon tower, scanner arch, Clarity Act monument, liquidity coil reactor, capacitor rack, stamp press, ledger core spire, lift control pylon) | 8 | 120 |
| D2 hero props (muster totem, RCK neural monolith, weapon rack, candlestick sculpture, regen pod, bunk stack, holding cell cage, stew galley) | 8 | 120 |
| D3 hero props (engine telegraph, trophy case, Captain's chair on dais, route ledger table) | 4 | 60 |
| Shared kit (save beacon, lockbox chest) | 2 | 30 |
| **All** | **22** | **330** |
| Balance after all | | 2,990 of 3,320 |

Zamn is **not** on this list: Michael has an existing rigged, animated Zamn (see RPG spec §17.3). Supporting props and the decal atlas are authored, not Meshy (Silka §8).

## Recommended first batch
1. **Test one prop first: the save beacon (shared kit), 15 credits.** Check scale, poly count, PBR texture and export in the deck scene before paying for the rest.
2. If it passes: the lockbox chest + the 8 D1 heroes = 9 × 15 = **135**, so **first batch incl. test = 150 credits** (4.5% of balance). Silka's wave order (§626) is the same: shared kit → D1 → D2 → D3.
3. Re-rolls: budget one retry per prop if needed (D1 re-roll would double its cost). Even with every prop re-rolled once, all 22 cost 660, still under 20% of the balance.
