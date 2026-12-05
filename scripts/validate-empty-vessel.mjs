// Round 28 (Michael, 2026-12-04): the captured Warship is an EMPTY
// starter vessel — every enemy stripped; the turn-based RPG interior
// gets built on this shell later. Round 30 (same day, Michael's
// playtest verdict): the deck is the GPT-era layout (hangar 16 wide,
// rescue 24) with its matched deck model. Round 31 (2026-12-05,
// Michael: "still not the one"): the hangar itself is the GPT lane's
// CAPITAL HANGAR (74 x 92 m) with sliding doors, Meshy blast-door
// frames, the wing-corrected optimized Striker berthed as his ship,
// and the neutral-idle shoulder repair — ported from
// gpt/warship-capital-hangar-neutral-idle-qa. Round 30's improvised
// two-ship berthing is retired. These assertions guard the empty
// law so combat content cannot creep back in silently — when the
// RPG build is ready to populate her, it updates this validator on
// purpose, in the open.
import assert from 'node:assert';
import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

const layout = JSON.parse(readFileSync('src/game/definitive/boarding-deck.json', 'utf8'));
assert.equal(layout.rooms.length, 8, 'the deck keeps her eight rooms');
for (const room of layout.rooms) {
  assert.deepEqual(room.enemies, [], `room ${room.id} must be empty on the starter vessel`);
}
assert.equal(layout.doors.length, 7, 'her seven doors stay in the data');
const hangar = layout.rooms.find(r => r.id === 'hangar');
assert.ok(hangar && hangar.width === 16 && hangar.depth === 18, 'the GPT-era hangar dimensions are the base (16 wide)');
const rescue = layout.rooms.find(r => r.id === 'rescue');
assert.ok(rescue && rescue.width === 24, 'the GPT-era rescue deck is 24 wide');

const glb = readFileSync('public/assets/models/boarding_deck.glb');
assert.equal(glb.length, 3682900, 'the GPT-era deck model is in place (3,682,900 bytes)');
const manifest = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8'));
const entry = manifest.models.boarding_deck;
assert.equal(entry.bytes, glb.length, 'manifest bytes match the deck');
assert.equal(entry.sha256, createHash('sha256').update(glb).digest('hex'), 'manifest sha matches the deck');
assert.ok(statSync('public/assets/models/boarding_deck.glb').size === entry.bytes);

for (const id of ['xrpl_striker_landed_optimized', 'warship_door_frame_v2']) {
  const shipEntry = manifest.models[id];
  assert.ok(shipEntry, `manifest carries ${id}`);
  const shipBytes = readFileSync(`public/assets/models/${id}.glb`);
  assert.equal(shipEntry.bytes, shipBytes.length, `manifest bytes match ${id}`);
  assert.equal(shipEntry.sha256, createHash('sha256').update(shipBytes).digest('hex'), `manifest sha matches ${id}`);
  assert.ok(shipEntry.scenes.includes('boarding'), `${id} is a boarding-scene model`);
}
for (const id of ['meshy_striker_landed', 'meshy_cruiser']) {
  assert.ok(!manifest.models[id], `round 30's improvised ${id} stays retired`);
}

const capital = readFileSync('src/game/definitive/CapitalHangarPreview.ts', 'utf8');
assert.ok(/width:74,depth:92/.test(capital), 'the capital hangar is 74 x 92 m — the big hangar Michael played');
assert.ok(/CAPITAL_HANGAR/.test(capital) && /REVIEW_DECK/.test(capital), 'the review deck swaps only the hangar');

const layoutTs = readFileSync('src/game/definitive/BoardingLayout.ts', 'utf8');
assert.ok(/export const VESSEL_EMPTY: boolean = DECK\.every\(room => room\.enemies\.length === 0\)/.test(layoutTs),
  'VESSEL_EMPTY derives from the deck data itself');

const scene = readFileSync('src/game/definitive/BoardingScene.ts', 'utf8');
assert.ok(/if\(VESSEL_EMPTY\)return;/.test(scene), 'an empty vessel spawns nothing — no guards, wardens, captain or relays');
assert.ok(/striker\?:GLTF; doorFrame\?:GLTF/.test(scene), 'the boarding scene takes the Striker and the door frame');
assert.ok(/if\(this\.peaceful&&host\.striker\)/.test(scene), 'the Striker berths on the peaceful vessel');
assert.ok(/CAPITAL_HANGAR\.z/.test(scene), 'the fighter anchor moves to the capital hangar heart');
assert.ok(/buildEmptyWalkthroughRoom/.test(scene), 'peaceful rooms render as clean empty shells');
assert.ok(/updateWalkthroughDoors/.test(scene), 'the doors slide on proximity');
assert.ok(/makeNeutralXRPManIdle/.test(scene), 'the neutral-idle shoulder repair is applied');
assert.ok(!/parkShip/.test(scene) && !/hangarShips/.test(scene), 'round 30 improvised berthing is retired');
assert.ok(!/fleetSpots/.test(scene), 'the small-fighter fleet parking is retired');

const quest = readFileSync('src/game/definitive/BoardingQuest.ts', 'utf8');
assert.ok(/if \(VESSEL_EMPTY\) return null;/.test(quest), 'an empty vessel locks no doors');
assert.ok(/empty vessel\. Walk her decks/.test(quest), 'the objective line tells the truth about the empty ship');

const runtime = readFileSync('src/game/definitive/MeshRuntime.ts', 'utf8');
assert.ok(/peaceful\?\['xrpl_striker_landed_optimized'\]:\[\]/.test(runtime) && /warship_door_frame_v2/.test(runtime) && /striker, doorFrame/.test(runtime),
  'the runtime loads the optimized Striker and the door frame for the peaceful vessel');
assert.ok(!/meshy_striker_landed|meshy_cruiser/.test(runtime), 'round 30 models are no longer loaded');
assert.ok(!/fleetIds/.test(runtime), 'the runtime no longer loads the small fleet for the hangar');

console.log('validate-empty-vessel: OK — GPT-era deck, zero enemies, doors unlocked, capital hangar with the Striker berthed');
