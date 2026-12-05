// Round 28 (Michael, 2026-12-04): the captured Warship is an EMPTY
// starter vessel — every enemy stripped; the turn-based RPG interior
// gets built on this shell later. Round 30 (same day, Michael's
// playtest verdict): the deck is the GPT-era layout (hangar 16 wide,
// rescue 24) with its matched deck model, and the hangar berths his
// Meshy ships — the XRPL Striker Landed and the cruiser — in place
// of the small game fighters round 28 parked. These assertions
// guard the empty law so combat content cannot creep back in
// silently — when the RPG build is ready to populate her, it
// updates this validator on purpose, in the open.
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

for (const id of ['meshy_striker_landed', 'meshy_cruiser']) {
  const shipEntry = manifest.models[id];
  assert.ok(shipEntry, `manifest carries ${id}`);
  const shipBytes = readFileSync(`public/assets/models/${id}.glb`);
  assert.equal(shipEntry.bytes, shipBytes.length, `manifest bytes match ${id}`);
  assert.equal(shipEntry.sha256, createHash('sha256').update(shipBytes).digest('hex'), `manifest sha matches ${id}`);
  assert.ok(shipEntry.scenes.includes('boarding'), `${id} is a boarding-scene model`);
}

const layoutTs = readFileSync('src/game/definitive/BoardingLayout.ts', 'utf8');
assert.ok(/export const VESSEL_EMPTY: boolean = DECK\.every\(room => room\.enemies\.length === 0\)/.test(layoutTs),
  'VESSEL_EMPTY derives from the deck data itself');

const scene = readFileSync('src/game/definitive/BoardingScene.ts', 'utf8');
assert.ok(/if\(VESSEL_EMPTY\)return;/.test(scene), 'an empty vessel spawns nothing — no guards, wardens, captain or relays');
assert.ok(/hangarShips\?: \{ striker: GLTF; cruiser: GLTF \}/.test(scene) && /host\.hangarShips/.test(scene), 'the boarding scene berths the Meshy ships in the hangar');
assert.ok(/parkShip\(host\.hangarShips\.striker\.scene/.test(scene) && /parkShip\(host\.hangarShips\.cruiser\.scene/.test(scene), 'both Meshy ships get a berth');
assert.ok(!/fleetSpots/.test(scene), 'the small-fighter fleet parking is retired');

const quest = readFileSync('src/game/definitive/BoardingQuest.ts', 'utf8');
assert.ok(/if \(VESSEL_EMPTY\) return null;/.test(quest), 'an empty vessel locks no doors');
assert.ok(/empty vessel\. Walk her decks/.test(quest), 'the objective line tells the truth about the empty ship');

const runtime = readFileSync('src/game/definitive/MeshRuntime.ts', 'utf8');
assert.ok(/'meshy_striker_landed','meshy_cruiser'/.test(runtime) && /hangarShips: \{ striker, cruiser \}/.test(runtime),
  'the runtime loads the Meshy ships and hands them to the boarding scene');
assert.ok(!/fleetIds/.test(runtime), 'the runtime no longer loads the small fleet for the hangar');

console.log('validate-empty-vessel: OK — GPT-era deck, zero enemies, doors unlocked, Meshy ships berthed');
