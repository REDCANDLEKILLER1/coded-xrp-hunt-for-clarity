import { assetUrl } from '../core/assetPath';
/**
 * Deck 01 room + door data (Remy, 2026-12-20). Michael's Meshy rooms,
 * used as-is: no built walls (his call) -- room-to-room movement is a
 * fade-to-black doorway transition, one room live at a time.
 *
 * Door anchors are world-space (deck scale x10) computed from the
 * Blender ray-cast measurements (MEASUREMENTS.json) with the hangar's
 * proven mapping worldX = blenderX*10, worldZ = -blenderY*10, then the
 * room's yaw. Generator: coded-assets/deck-01-build/gen_deck_rooms.py.
 * A door with `to: null` is a sealed hatch (a spare Meshy opening that
 * reads as a dark, closed door -- never a transition).
 */
export interface DeckDoor {
  id: string;
  /** Door anchor in room world space (after the room's yaw). */
  x: number;
  z: number;
  /** Destination: [roomId, entryDoorId], 'hangar' for the blast door
   * back down, or null for a sealed hatch. */
  to: readonly [string, string] | 'hangar' | null;
}
export interface DeckRoomDef {
  id: string;
  label: string;
  /** Asset-catalog reference; null while the model does not exist. */
  model: { category: 'models'; id: string } | null;
  floorUrl: string | null;
  yaw: number;
  doors: readonly DeckDoor[];
}

const D = (id: string, x: number, z: number, to: DeckDoor['to']): DeckDoor => ({ id, x, z, to });

export const DECK_ROOMS: Readonly<Record<string, DeckRoomDef>> = {
  checkpoint: {
    id: 'checkpoint', label: 'SECURITY CHECKPOINT', model: {category:'models', id:'deck01_checkpoint_connected'},
    floorUrl: assetUrl('/assets/deck01/checkpoint.floor.json'), yaw: Math.PI,
    doors: [
      D('S', -0.02, 7.81, 'hangar'),
      D('N', -0.02, -7.74, ['atrium', 'S']),
      D('E', 9.47, -3.48, ['crew', 'door']),
      D('W_REPAIR', -9.51, -4.07, ['repair', 'door']),
      D('W_CARGO', -9.51, 3.84, ['cargo', 'door']),
      D('S_SPARE', 5.52, 7.81, null),
    ],
  },
  atrium: {
    id: 'atrium', label: 'SECURITY ATRIUM', model: {category:'models', id:'deck01_atrium_connected'},
    floorUrl: assetUrl('/assets/deck01/atrium.floor.json'), yaw: 0,
    doors: [
      D('S', 0, 6.79, ['checkpoint', 'N']),
      D('N', 0, -6.88, ['junction', 'S']),
    ],
  },
  junction: {
    id: 'junction', label: 'ENGINEERING JUNCTION', model: {category:'models', id:'deck01_junction_connected'},
    floorUrl: assetUrl('/assets/deck01/junction.floor.json'), yaw: 0,
    doors: [
      D('S', -0.06, 7.15, ['atrium', 'N']),
      D('N', 0, -7.15, ['reactor', 'S']),
    ],
  },
  reactor: {
    id: 'reactor', label: 'REACTOR CORRIDOR', model: {category:'models', id:'deck01_reactor_connected'},
    floorUrl: assetUrl('/assets/deck01/reactor.floor.json'), yaw: 0,
    doors: [
      D('S', 0, 9.51, ['junction', 'N']),
      D('N', 0, -9.51, ['ledger', 'S']),
      D('E', 9.51, 0, ['shield', 'door']),
    ],
  },
  ledger: {
    // MODEL MISSING (2026-12-20): the delivered "Ledger" GLB is a
    // duplicate of the Junction. Slot reserved; Michael generates the
    // real one from D01-05 v03. Until then its doors stay sealed.
    id: 'ledger', label: 'LEDGER DEFENSE CORE', model: null,
    floorUrl: null, yaw: 0,
    doors: [
      D('S', 0, 7.15, ['reactor', 'N']),
      D('N', 0, -7.05, ['lobby', 'S']),
    ],
  },
  lobby: {
    id: 'lobby', label: 'ELEVATOR LOBBY', model: {category:'models', id:'deck01_lobby'},
    floorUrl: assetUrl('/assets/deck01/lobby.floor.json'), yaw: 0,
    doors: [
      D('S', 0, 7.11, ['ledger', 'N']),
      // The lift itself: Deck 02's ride, not wired yet.
      D('LIFT', 0, -6.97, null),
    ],
  },
  repair: {
    id: 'repair', label: 'REPAIR BAY', model: {category:'models', id:'deck01_repair'},
    floorUrl: assetUrl('/assets/deck01/repair.floor.json'), yaw: 0,
    doors: [D('door', 9.51, 3.36, ['checkpoint', 'W_REPAIR'])],
  },
  cargo: {
    id: 'cargo', label: 'CARGO HOLD', model: {category:'models', id:'deck01_cargo'},
    floorUrl: assetUrl('/assets/deck01/cargo.floor.json'), yaw: -Math.PI / 2,
    doors: [D('door', 6.54, 3.69, ['checkpoint', 'W_CARGO'])],
  },
  crew: {
    id: 'crew', label: 'CREW ACCESS', model: {category:'models', id:'deck01_crew'},
    floorUrl: assetUrl('/assets/deck01/crew.floor.json'), yaw: 0,
    doors: [D('door', -8.58, 3.67, ['checkpoint', 'E'])],
  },
  shield: {
    id: 'shield', label: 'SHIELD CACHE', model: {category:'models', id:'deck01_shield'},
    floorUrl: assetUrl('/assets/deck01/shield.floor.json'), yaw: 0,
    doors: [D('door', -9.54, 3.15, ['reactor', 'E'])],
  },
};

/** Probed floor heightfield (floor_probe.py): heights in centimetres,
 * -32768 = no floor. Grid axes are the room's PRE-YAW world frame:
 * worldX = blenderX*10, worldZ = -blenderY*10. */
export interface DeckFloorData {
  room: string;
  originX: number;
  originZ: number;
  cell: number;
  nx: number;
  nz: number;
  h: number[];
}

/** Obstacle layer (solid_probe.py, 2026-12-22): cells where
 * structure stands on the deck -- consoles, machinery, crates. The
 * floor probe records deck level UNDER machinery by design, so
 * without this layer he walks through the Checkpoint's two centre
 * terminals (Michael's phone walk). Same grid as the floor. */
export interface DeckSolidData {
  room: string;
  originX: number;
  originZ: number;
  cell: number;
  nx: number;
  nz: number;
  /** Row-major '0'/'1' string, same axes as DeckFloorData.h. */
  s: string;
}

/** Floor lookup for one room, in the room's post-yaw world frame. */
export class DeckFloor {
  constructor(private readonly data: DeckFloorData, private readonly yaw: number, private readonly solid?: DeckSolidData) {}
  /** Structure standing on the deck at a post-yaw world point? */
  solidAt(x: number, z: number): boolean {
    if (!this.solid) return false;
    const c = Math.cos(-this.yaw), s = Math.sin(-this.yaw);
    const lx = x * c + z * s, lz = -x * s + z * c;
    const ix = Math.floor((lx - this.solid.originX) / this.solid.cell);
    const iz = Math.floor((lz - this.solid.originZ) / this.solid.cell);
    if (ix < 0 || iz < 0 || ix >= this.solid.nx || iz >= this.solid.nz) return false;
    return this.solid.s[iz * this.solid.nx + ix] === '1';
  }
  /** Height (m) of the floor under a post-yaw world point, or null. */
  heightAt(x: number, z: number): number | null {
    // Undo the room yaw to reach the probed frame.
    const c = Math.cos(-this.yaw), s = Math.sin(-this.yaw);
    const lx = x * c + z * s, lz = -x * s + z * c;
    const ix = Math.floor((lx - this.data.originX) / this.data.cell);
    const iz = Math.floor((lz - this.data.originZ) / this.data.cell);
    if (ix < 0 || iz < 0 || ix >= this.data.nx || iz >= this.data.nz) return null;
    const v = this.data.h[iz * this.data.nx + ix];
    return v === -32768 ? null : v / 100;
  }
}

/** Standable here, on the engine's rule (boot cross, step cap)?
 * The lower bound matters as much as the cap: cells far below the
 * zeroed deck datum are the sub-deck slab showing through probe
 * misses at wall bases and under machinery -- standing there sinks
 * the hero into the plate (Repair Bay, Michael's phone test
 * 2026-12-21). Real deck sits at ~0 in every room. */
export function standable(floor: DeckFloor, x: number, z: number): boolean {
  const ok = (px: number, pz: number) => {
    const h = floor.heightAt(px, pz);
    return h !== null && h >= -0.35 && h <= 0.62 && !floor.solidAt(px, pz);
  };
  return ok(x, z) && ok(x + .3, z) && ok(x - .3, z) && ok(x, z + .3) && ok(x, z - .3);
}

/**
 * The door's FACE point: Meshy walls are thick blocks and the floor
 * plate stops short of them, so the measured anchor (on the wall's
 * outer plane) can sit a metre beyond the last standable floor --
 * the checkpoint's south door has a void slot and a wall band in
 * front of it, and the crew door wears a frame post. Walk inward
 * from the anchor toward the room's heart until the ground is
 * standable; that point is where the player actually meets the door.
 */
export function doorFace(floor: DeckFloor, door: DeckDoor): { x: number; z: number } {
  const len = Math.hypot(door.x, door.z) || 1;
  const ux = -door.x / len, uz = -door.z / len; // toward the heart
  for (let d = 0; d <= 2.5; d += 0.05) {
    const x = door.x + ux * d, z = door.z + uz * d;
    if (standable(floor, x, z)) return { x, z };
  }
  return { x: door.x, z: door.z };
}

/** The transition trigger: a step past the face, toward the door --
 * close enough that standing at the face fires it, far enough that
 * crossing the room never does. */
export function doorTrigger(floor: DeckFloor, door: DeckDoor): { x: number; z: number } {
  const face = doorFace(floor, door);
  const len = Math.hypot(door.x, door.z) || 1;
  return { x: face.x + (door.x / len) * 0.3, z: face.z + (door.z / len) * 0.3 };
}

/** Where the player fades in: just inside the entry door's face,
 * facing the room's heart. Heading uses the walkthrough convention
 * (hero faces atan2(f.x, f.z)); camYaw is HangarScene's camera yaw,
 * which is the NEGATIVE of heading (camera sits opposite the facing:
 * pad spawn heading -PI/2 with yaw PI/2). atan2(-ux, -uz) is heading
 * + PI, not -heading -- that put the camera in front of the hero on
 * north/south doors and the room read backwards (Michael's phone
 * test, 2026-12-21). */
export function entrySpawn(floor: DeckFloor, def: DeckRoomDef, doorId: string): { x: number; z: number; heading: number; camYaw: number } {
  const door = def.doors.find(d => d.id === doorId);
  if (!door) throw new Error(`No door ${doorId} in room ${def.id}`);
  const face = doorFace(floor, door);
  const fx = -door.x, fz = -door.z;
  const len = Math.hypot(fx, fz) || 1;
  const ux = fx / len, uz = fz / len;
  return {
    x: face.x + ux * 1.15,
    z: face.z + uz * 1.15,
    heading: Math.atan2(ux, uz),
    camYaw: Math.atan2(-ux, uz),
  };
}

/**
 * Connected-deck layout (Michael, 2026-12-22: "make all the rooms
 * interconnect... give all the rooms doors that open"). Every Deck 01
 * room placed wall-to-wall in one world frame, door centres aligned,
 * animated panels cut from each host room's own wall flanking the
 * opening (cut_door_panels.py; openings were already real). The
 * Checkpoint keeps its bay-door annex offset; the spine runs north
 * from it, side rooms hang off its flanks. Repair and Cargo overlap
 * each other west of the Checkpoint (their doors sit 7.9 m apart on
 * one wall) -- visibility culling (zone + opening-door neighbour
 * only) keeps that invisible. The Ledger slot stays sealed until
 * Michael's generate lands, so the Lobby is not placed yet.
 */
export const DECK_LAYOUT: Readonly<Record<string, { x: number; z: number }>> = {
  checkpoint: { x: 4.9, z: -32 },
  atrium: { x: 4.88, z: -46.53 },
  junction: { x: 4.94, z: -60.56 },
  reactor: { x: 4.94, z: -77.22 },
  shield: { x: 23.99, z: -80.37 },
  crew: { x: 22.95, z: -39.15 },
  repair: { x: -14.12, z: -39.43 },
  cargo: { x: -11.11, z: -31.85 },
};

export interface DeckConnection {
  id: string;
  /** Rooms either side of the doorway. */
  rooms: readonly [string, string];
  /** Doorway centre, world frame. */
  cx: number;
  cz: number;
  /** Slide axis of the panels in world frame. */
  axis: 'x' | 'z';
  /** Room whose GLB carries the panel pair. */
  host: string;
  panelA: string;
  panelB: string;
  /** Panel A's closed offset in host-model units (b is the negation);
   * open = zero offset, panels home over their own wall flank. */
  slideLocal: { x: number; z: number };
  /** Animated hatch with no room beyond yet (spare door, Ledger
   * slot): panels part on approach, tunnel stays solid. */
  sealed?: boolean;
}

/** Panel slide: 1.7 m toward centre to close. Checkpoint yaw is PI,
 * so its local offset negates the world slide; spine hosts yaw 0.
 * Panel a sits on the negative side of the axis in world frame. */
export const DECK_DOORS: readonly DeckConnection[] = [
  { id: 'checkpoint-n', rooms: ['checkpoint', 'atrium'], cx: 4.88, cz: -39.74, axis: 'x', host: 'checkpoint', panelA: 'door_N_a', panelB: 'door_N_b', slideLocal: { x: -0.17, z: 0 } },
  { id: 'atrium-n', rooms: ['atrium', 'junction'], cx: 4.88, cz: -53.41, axis: 'x', host: 'atrium', panelA: 'door_N_a', panelB: 'door_N_b', slideLocal: { x: 0.17, z: 0 } },
  { id: 'junction-n', rooms: ['junction', 'reactor'], cx: 4.94, cz: -67.71, axis: 'x', host: 'junction', panelA: 'door_N_a', panelB: 'door_N_b', slideLocal: { x: 0.17, z: 0 } },
  { id: 'reactor-e', rooms: ['reactor', 'shield'], cx: 14.45, cz: -77.22, axis: 'z', host: 'reactor', panelA: 'door_E_a', panelB: 'door_E_b', slideLocal: { x: 0, z: 0.17 } },
  { id: 'checkpoint-e', rooms: ['checkpoint', 'crew'], cx: 14.37, cz: -35.48, axis: 'z', host: 'checkpoint', panelA: 'door_E_a', panelB: 'door_E_b', slideLocal: { x: 0, z: -0.17 } },
  { id: 'checkpoint-w-repair', rooms: ['checkpoint', 'repair'], cx: -4.61, cz: -36.07, axis: 'z', host: 'checkpoint', panelA: 'door_W_REPAIR_a', panelB: 'door_W_REPAIR_b', slideLocal: { x: 0, z: -0.17 } },
  { id: 'checkpoint-w-cargo', rooms: ['checkpoint', 'cargo'], cx: -4.61, cz: -28.16, axis: 'z', host: 'checkpoint', panelA: 'door_W_CARGO_a', panelB: 'door_W_CARGO_b', slideLocal: { x: 0, z: -0.17 } },
  // Sealed animated hatches (Michael, 2026-12-22: doors open and
  // close on every room): the Checkpoint's spare south door and the
  // Reactor's north door to the empty Ledger slot.
  { id: 'checkpoint-s-spare', rooms: ['checkpoint', 'checkpoint'], cx: 10.42, cz: -24.19, axis: 'x', host: 'checkpoint', panelA: 'door_S_SPARE_a', panelB: 'door_S_SPARE_b', slideLocal: { x: -0.17, z: 0 }, sealed: true },
  { id: 'reactor-n-ledger', rooms: ['reactor', 'reactor'], cx: 4.94, cz: -86.73, axis: 'x', host: 'reactor', panelA: 'door_N_a', panelB: 'door_N_b', slideLocal: { x: 0.17, z: 0 }, sealed: true },
];
