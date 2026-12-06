// Round 32 (Michael, 2026-12-05): the captured Warship is a THREE-deck
// vessel — hangar deck, crew deck, bridge deck — joined by one elevator
// shaft at (0,40), with a Zelda-style map page per deck. Built from the
// deck-plan draft he approved that morning
// (docs/deck-plan-draft-2026-12-05.md). These assertions guard the
// structure: three decks, the shaft on every deck, Deck 1's old bridge
// room renamed the elevator lobby, decks stacked DECK_LEVEL apart, the
// floor-pick plane riding at the hero's level, doors sensed only on
// the hero's own deck, and the map claiming XRPMan only on his page.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

const plans = readFileSync('src/game/definitive/DeckPlans.ts', 'utf8');
assert.ok(/export const VESSEL_DECKS: readonly VesselDeck\[\]/.test(plans), 'the vessel publishes her deck plans');
assert.ok(/export const DECK_LEVEL = 6/.test(plans), 'decks stack 6 m apart');
assert.ok(/ELEVATOR_ROOM_IDS: readonly string\[\] = \['bridge', 'd2_elevator', 'd3_elevator'\]/.test(plans),
  'one elevator room per deck, Deck 1 reusing the old bridge room');
assert.ok(/r\.id === 'bridge' \? '08 · ELEVATOR LOBBY'/.test(plans), 'Deck 1 room 08 is the elevator lobby now, not the bridge');
// Deck 2 — the crew deck, from the approved draft.
for (const [id, title] of [['d2_mess', 'MESS HALL'], ['d2_brig', 'THE BRIG'], ['d2_atrium', 'CREW ATRIUM'], ['d2_medbay', 'MED BAY'], ['d2_quarters', 'CREW QUARTERS'], ['d2_armory', 'ARMORY'], ['d2_core', 'RCK CORE'], ['d2_elevator', 'ELEVATOR LOBBY']]) {
  assert.ok(plans.includes(`room('${id}'`) && plans.includes(title), `Deck 2 carries ${title}`);
}
// Deck 3 — the small bridge deck.
for (const [id, title] of [['d3_chart', 'CHART ROOM'], ['d3_bridge', 'THE BRIDGE'], ['d3_ready', 'READY ROOM'], ['d3_elevator', 'ELEVATOR LOBBY']]) {
  assert.ok(plans.includes(`room('${id}'`) && plans.includes(title), `Deck 3 carries ${title}`);
}
assert.ok(/room\('d3_bridge', '02 · THE BRIDGE', 0, 15, 24, 24\)/.test(plans), 'the bridge lives on Deck 3');
assert.ok(/room\('d2_elevator', '08 · ELEVATOR LOBBY', 0, 40, 10, 10\)/.test(plans)
  && /room\('d3_elevator', '04 · ELEVATOR LOBBY', 0, 40, 10, 10\)/.test(plans),
  'the shaft sits at (0,40) on every deck');
assert.ok(/export function vesselRoomAt/.test(plans) && /export function vesselCanCross/.test(plans) && /export function vesselInsideMargin/.test(plans),
  'upper decks resolve rooms, crossings and wall margins against their own data');

const scene = readFileSync('src/game/definitive/BoardingScene.ts', 'utf8');
assert.ok(/private deckIndex = 0/.test(scene) && /private vesselRoomId/.test(scene), 'the scene tracks the hero deck and vessel room');
assert.ok(/this\.buildEmptyWalkthroughRoom\(room,VESSEL_DECKS\[deck\]\.doors,deck\*DECK_LEVEL,false\)/.test(scene),
  'upper-deck shells are built at their deck level with their own doors');
assert.ok(/private buildVesselDoor\(door:VesselDoor,deck:number\)/.test(scene), 'upper decks get sliding doors of their own');
assert.ok(/if\(entry\.deck!==this\.deckIndex\)continue;/.test(scene), 'doors are sensed only on the hero deck');
assert.ok(/entry\.deck===this\.deckIndex/.test(scene), 'door passability is deck-scoped');
assert.ok(/this\.ground\.constant=-this\.deckIndex\*DECK_LEVEL/.test(scene), 'the floor-pick plane rides at the hero deck level');
assert.ok(/private rideToDeck\(deck:number\)/.test(scene), 'the elevator ride exists');
assert.ok(/this\.hero\.position\.set\(target\.x,deck\*DECK_LEVEL,target\.z-3\)/.test(scene), 'the ride lands in the target deck lobby');
assert.ok(/this\.elevatorPanel\.hidden=this\.vesselRoomId!==ELEVATOR_ROOM_IDS\[this\.deckIndex\]/.test(scene),
  'the elevator panel shows only inside a lobby');
assert.ok(/vesselDecks:this\.peaceful\?VESSEL_DECKS:undefined/.test(scene), 'combat boarding never sees the upper decks');
// Michael's visibility rule (2026-12-06): you see ONLY the deck you
// stand on. As shipped, rooms were deck-scoped but door frames were
// not — a Deck 3 frame rendered over Deck 2 read as a door floating
// in the air, and Deck 1 stayed visible looking down over an edge.
assert.ok(/private readonly doorGroups/.test(scene)
  && /this\.doorGroups\.push\(\{deck:0,group:frame\}\)/.test(scene)
  && /this\.doorGroups\.push\(\{deck,group:frame\}\)/.test(scene),
  'every door frame group is registered with its deck — Deck 1 and upper decks alike');
assert.ok(/entry\.group\.visible=entry\.deck===this\.deckIndex/.test(scene),
  'door frames render only on the hero deck — no upstairs door floats over the deck below');
assert.ok(/this\.doorPosts\.visible=this\.deckIndex===0/.test(scene)
  && /this\.berthedShip\.visible=this\.deckIndex===0/.test(scene)
  && /this\.exitField\.visible=this\.deckIndex===0/.test(scene),
  'Deck-1 dressing (door posts, berthed ship, exit field) stays on Deck 1 — no seeing down into the lower deck');

const map = readFileSync('src/game/definitive/WarshipDeckMap.ts', 'utf8');
assert.ok(/boarding-deck-tabs/.test(map), 'the deck map has a tab per deck');
assert.ok(/private refreshPage\(\)/.test(map) && /private hereId\(\)/.test(map), 'the map pages decks and knows where the hero is');
assert.ok(/\(this\.host\.heroDeck\?\.\(\)\?\?0\)===this\.page/.test(map), 'the player marker draws only on the hero deck page');
assert.ok(/DECK 1 · HANGAR DECK MAP/.test(map), 'the first page is Deck 1 in vessel mode');
assert.ok(!/deckMapBounds\(\[\]\)/.test(map), 'map bounds never initialize from an empty deck — deckMapBounds throws on one (round 32 shipped this crash: every boarding load failed)');

const css = readFileSync('src/style.css', 'utf8');
assert.ok(/\.boarding-deck-tabs/.test(css) && /\.boarding-elevator/.test(css), 'tabs and elevator panel are styled');

console.log('validate-three-decks: OK — three decks, one shaft, per-deck maps, deck-scoped doors and movement');
