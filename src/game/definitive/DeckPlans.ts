import { DECK_DOORS } from './BoardingLayout';
import { REVIEW_DECK } from './CapitalHangarPreview';

/** Round 32 (Michael, 2026-12-05): the captured Warship is a THREE-deck
 * vessel. Deck 1 is the built hangar deck (rounds 28-31, REVIEW_DECK
 * geometry); Decks 2 and 3 are the deck-plan draft he approved the
 * same morning (docs/deck-plan-draft-2026-12-05.md). One elevator
 * shaft at (0,40) serves all three decks — Deck 1's old bridge room
 * is the lobby now; the bridge moved up to Deck 3 where it belongs.
 * These rooms are peaceful-vessel geometry only: they are NOT quest
 * rooms and never touch BoardingQuest. The FF7/8 battle layer, the
 * encounter tables and the staged bosses hang off this data later. */
export interface VesselRoom { id: string; title: string; x: number; z: number; width: number; depth: number }
export interface VesselDoor { a: string; b: string; x: number; z: number; axis: 'x' | 'z'; width: number }
export interface VesselDeck { name: string; rooms: readonly VesselRoom[]; doors: readonly VesselDoor[] }

/** Vertical spacing between deck floors, in metres. */
export const DECK_LEVEL = 6;
/** The elevator room id on each deck, by deck index. */
export const ELEVATOR_ROOM_IDS: readonly string[] = ['bridge', 'd2_elevator', 'd3_elevator'];

const room = (id: string, title: string, x: number, z: number, width: number, depth: number): VesselRoom => ({ id, title, x, z, width, depth });
const door = (a: string, b: string, x: number, z: number, axis: 'x' | 'z'): VesselDoor => ({ a, b, x, z, axis, width: 3.6 });

const deck1Rooms: readonly VesselRoom[] = REVIEW_DECK.map(r => ({
  id: r.id, title: r.id === 'bridge' ? '08 · ELEVATOR LOBBY' : r.title,
  x: r.x, z: r.z, width: r.width, depth: r.depth,
}));
const deck1Doors: readonly VesselDoor[] = DECK_DOORS.map(d => ({ a: d.a, b: d.b, x: d.x, z: d.z, axis: d.axis, width: d.width }));

/** Deck 2 — CREW DECK. Mirrors Deck 1's door graph on the same spine
 * grid (draft, 2026-12-05): mess hall at the south end, the brig on
 * the spine with the Chief Jailer staged outside it (later round),
 * RCK's Core under the elevator. */
const deck2Rooms: readonly VesselRoom[] = [
  room('d2_mess', '01 · MESS HALL', 0, -28, 16, 18),
  room('d2_brig', '02 · THE BRIG', 0, -14, 14, 10),
  room('d2_atrium', '03 · CREW ATRIUM', 0, 0, 24, 18),
  room('d2_medbay', '04 · MED BAY', -18, 0, 14, 12),
  room('d2_quarters', '05 · CREW QUARTERS', 18, 0, 14, 12),
  room('d2_armory', '06 · ARMORY', 0, 14, 18, 10),
  room('d2_core', '07 · RCK CORE', 0, 27, 16, 16),
  room('d2_elevator', '08 · ELEVATOR LOBBY', 0, 40, 10, 10),
];
const deck2Doors: readonly VesselDoor[] = [
  door('d2_mess', 'd2_brig', 0, -19, 'z'),
  door('d2_brig', 'd2_atrium', 0, -9, 'z'),
  door('d2_atrium', 'd2_medbay', -12, 0, 'x'),
  door('d2_atrium', 'd2_quarters', 12, 0, 'x'),
  door('d2_atrium', 'd2_armory', 0, 9, 'z'),
  door('d2_armory', 'd2_core', 0, 19, 'z'),
  door('d2_core', 'd2_elevator', 0, 35, 'z'),
];

/** Deck 3 — BRIDGE DECK. Small on purpose (draft, 2026-12-05): the
 * Captain waits on the bridge (later round); battles cut away to
 * their own scene, so no room up here needs to be arena-sized. Room
 * depths are tiled edge-to-edge along the spine (chart 8 + bridge 24
 * + ready 8) so the deck has no gaps. */
const deck3Rooms: readonly VesselRoom[] = [
  room('d3_chart', '01 · CHART ROOM', 0, -1, 12, 8),
  room('d3_bridge', '02 · THE BRIDGE', 0, 15, 24, 24),
  room('d3_ready', '03 · CAPTAIN’S READY ROOM', 0, 31, 12, 8),
  room('d3_elevator', '04 · ELEVATOR LOBBY', 0, 40, 10, 10),
];
const deck3Doors: readonly VesselDoor[] = [
  door('d3_chart', 'd3_bridge', 0, 3, 'z'),
  door('d3_bridge', 'd3_ready', 0, 27, 'z'),
  door('d3_ready', 'd3_elevator', 0, 35, 'z'),
];

export const VESSEL_DECKS: readonly VesselDeck[] = [
  { name: 'HANGAR DECK', rooms: deck1Rooms, doors: deck1Doors },
  { name: 'CREW DECK', rooms: deck2Rooms, doors: deck2Doors },
  { name: 'BRIDGE DECK', rooms: deck3Rooms, doors: deck3Doors },
];

export function vesselRoomAt(deck: number, x: number, z: number): VesselRoom | undefined {
  return VESSEL_DECKS[deck]?.rooms.find(r => Math.abs(x - r.x) <= r.width / 2 + .001 && Math.abs(z - r.z) <= r.depth / 2 + .001);
}
export function vesselDoorBetween(deck: number, from: string, to: string): VesselDoor | undefined {
  return VESSEL_DECKS[deck]?.doors.find(d => (d.a === from && d.b === to) || (d.a === to && d.b === from));
}
/** Same crossing rule as BoardingLayout.canCross, parameterized by deck. */
export function vesselCanCross(deck: number, from: string, to: string, x: number, z: number, radius = .32): boolean {
  if (from === to) return true;
  const d = vesselDoorBetween(deck, from, to);
  return !!d && Math.abs(d.axis === 'z' ? x - d.x : z - d.z) < d.width / 2 - radius;
}
/** Same wall-margin rule as BoardingLayout.insideWallMargin, parameterized by deck. */
export function vesselInsideMargin(deck: number, room: VesselRoom, x: number, z: number, radius = .32): boolean {
  const inX = Math.abs(x - room.x) < room.width / 2 - radius, inZ = Math.abs(z - room.z) < room.depth / 2 - radius;
  if (inX && inZ) return true;
  return (VESSEL_DECKS[deck]?.doors ?? []).some(d => (d.a === room.id || d.b === room.id) && Math.hypot(x - d.x, z - d.z) < d.width / 2 - radius);
}
