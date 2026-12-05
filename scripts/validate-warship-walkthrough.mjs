// Round 29: the Nov-9 free-roam stack (PRs #145-#147) ported onto
// the round-28 empty deck. Two doors into the same peaceful ship:
//   - ?review=walkthrough — isolated, never writes the quest;
//   - the campaign itself — while the vessel is empty (VESSEL_EMPTY),
//     boarding runs the same peaceful mode on the player's real
//     save, with enterPeacefulRoom as the ONLY quest-writing path.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const scene = readFileSync('src/game/definitive/BoardingScene.ts', 'utf8');
const runtime = readFileSync('src/game/definitive/MeshRuntime.ts', 'utf8');
const main = readFileSync('src/main.ts', 'utf8');
const map = readFileSync('src/game/definitive/WarshipDeckMap.ts', 'utf8');
const layout = JSON.parse(readFileSync('src/game/definitive/boarding-deck.json', 'utf8'));
const ids = layout.rooms.map(r => r.id);
assert.equal(ids.length, 8);
assert.equal(layout.doors.length, 7);
const seen = new Set(['hangar']);
let changed = true;
while (changed) {
  changed = false;
  for (const door of layout.doors) {
    if (seen.has(door.a) && !seen.has(door.b)) { seen.add(door.b); changed = true; }
    if (seen.has(door.b) && !seen.has(door.a)) { seen.add(door.a); changed = true; }
  }
}
assert.equal(seen.size, 8, 'all canonical rooms physically connected');
assert.match(main, /params\.get\('review'\) === 'walkthrough'/, 'isolated explicit walkthrough review route');
assert.match(main, /meshRuntime\.showBoarding\(definitiveSave, true\)/, 'review route only enables isolated mode');
assert.match(runtime, /if\(walkthrough&&!save\.testSlot\)throw new Error/, 'walkthrough requires an isolated save');
assert.match(runtime, /if\(!walkthrough&&!quest\.begin\(/, 'no quest begin in walkthrough');
assert.match(runtime, /walkthrough, entryRoom/, 'walkthrough explicitly passed into boarding scene');
assert.match(runtime, /const peaceful = walkthrough\|\|VESSEL_EMPTY/, 'the runtime derives peaceful from the walkthrough flag or the empty vessel');
assert.match(runtime, /peaceful \? 'xrpman_sentinel_nov08' : 'xrpman'/, 'the peaceful ship wears the Nov-08 Sentinel');
assert.match(scene, /this\.peaceful=this\.walkthrough\|\|VESSEL_EMPTY/, 'peaceful = isolated walkthrough OR the empty vessel');
assert.match(scene, /if\(!this\.walkthrough\)this\.spawnRoom\(this\.room\)/, 'no initial enemies in walkthrough');
assert.match(scene, /if\(this\.peaceful\)\{this\.updateWalkthrough\(dt\);return;\}/, 'peaceful mode bypasses the combat simulation');
assert.match(scene, /if\(this\.peaceful\)\{this\.paintWalkthroughHUD\(\);return;\}/, 'peaceful mode does not use the combat HUD');
assert.match(scene, /if\(this\.peaceful\)\{this\.bindWalkthroughInput\(\);return;\}/, 'no virtual-stick combat input in peaceful mode');
assert.match(scene, /this\.play\(walking\?'Running':'Idle'\)/, 'the Sentinel runs or idles — no grasshopper jump in peaceful mode');
assert.match(scene, /this\.updateWalkthroughDoors\(dt\)/, 'the peaceful ship animates her sliding doors');
assert.match(scene, /!this\.doorIsPassable\(this\.vesselRoomId,room\.id\)/, 'a crossing waits for its door to slide open');
assert.match(scene, /from '\.\/CapitalHangarPreview'/, 'the capital hangar geometry rides along');
assert.match(runtime, /warship_door_frame_v2/, 'the runtime stages the Meshy blast-door frame');
assert.match(scene, /this\.hero\.scale\.setScalar\(1\.9304\/1\.70\)/, 'Sentinel scaled to CODED actor framing');
assert.match(map, /if\(this\.host\.walkthrough\)return 'discovered'/, 'map previews all sectors in the isolated walkthrough');
// The isolated walkthrough's update must never mutate gameplay.
const block = scene.slice(scene.indexOf('  private updateWalkthrough('), scene.indexOf('  private paintWalkthroughHUD('));
for (const prohibited of ['this.enemy(', 'this.updateEnemies(', 'this.updateBolts(', 'this.host.quest.enter(', 'this.host.quest.complete(', 'this.host.quest.clear(', 'this.host.quest.defeatCore(', 'save.update(', 'save.claim(']) {
  assert.ok(!block.includes(prohibited), 'no gameplay mutation inside updateWalkthrough: ' + prohibited);
}
// Campaign peaceful writes flow through enterPeacefulRoom alone.
assert.match(scene, /private enterPeacefulRoom\(room:BoardingRoom\):void\{\s+const q=this\.host\.quest;\s+q\.enter\(room\);/, 'campaign room entry is the single peaceful quest path');
assert.match(scene, /if\(room==='core'\)q\.defeatCore\(\);else q\.clear\(room\);/, 'arriving clears the room — no fight gates the terminals');
assert.match(scene, /if\(!this\.walkthrough\)this\.enterPeacefulRoom\(this\.room\)/, 'room changes route through the peaceful entry hook');
console.log('warship-walkthrough: 8 rooms connected, peaceful port verified — isolated walkthrough writes nothing, campaign writes only via room entry');
