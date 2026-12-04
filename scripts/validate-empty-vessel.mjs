// Round 28 (Michael, 2026-12-04): the captured Warship is an EMPTY
// starter vessel. The big Sep-6 deck (130690f model, 263099c layout)
// is restored with every enemy stripped; the turn-based RPG interior
// gets built on this shell later. These assertions guard the empty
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
assert.ok(hangar && hangar.width === 14 && hangar.depth === 18, 'the Sep-6 hangar dimensions are the base');

const glb = readFileSync('public/assets/models/boarding_deck.glb');
assert.equal(glb.length, 4046020, 'the big Sep-6 deck model is restored (4,046,020 bytes)');
const manifest = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8'));
const entry = manifest.models.boarding_deck;
assert.equal(entry.bytes, glb.length, 'manifest bytes match the restored deck');
assert.equal(entry.sha256, createHash('sha256').update(glb).digest('hex'), 'manifest sha matches the restored deck');
assert.ok(statSync('public/assets/models/boarding_deck.glb').size === entry.bytes);

const layoutTs = readFileSync('src/game/definitive/BoardingLayout.ts', 'utf8');
assert.ok(/export const VESSEL_EMPTY: boolean = DECK\.every\(room => room\.enemies\.length === 0\)/.test(layoutTs),
  'VESSEL_EMPTY derives from the deck data itself');

const scene = readFileSync('src/game/definitive/BoardingScene.ts', 'utf8');
assert.ok(/if\(VESSEL_EMPTY\)return;/.test(scene), 'an empty vessel spawns nothing — no guards, wardens, captain or relays');
assert.ok(/fleet\?: GLTF\[\]/.test(scene) && /host\.fleet/.test(scene), 'the boarding scene parks the fleet in the hangar');
assert.ok(/fleetSpots/.test(scene), 'fleet parking spots are authored');

const quest = readFileSync('src/game/definitive/BoardingQuest.ts', 'utf8');
assert.ok(/if \(VESSEL_EMPTY\) return null;/.test(quest), 'an empty vessel locks no doors');
assert.ok(/empty vessel\. Walk her decks/.test(quest), 'the objective line tells the truth about the empty ship');

const runtime = readFileSync('src/game/definitive/MeshRuntime.ts', 'utf8');
assert.ok(/FIGHTER_MODELS/.test(runtime) && /fleetIds/.test(runtime) && /fleet,/.test(runtime),
  'the runtime loads the other fighters and hands them to the boarding scene');

console.log('validate-empty-vessel: OK — big Sep-6 deck restored, zero enemies, doors unlocked, fleet parked');
