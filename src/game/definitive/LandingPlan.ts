import { Vector3 } from 'three';
import deck from './boarding-deck.json';
import type { CampaignSave, SaveResult } from './CampaignSave';

export const FIGHTER_MODELS = {player:'fighter_player',xrpl_striker:'fighter_xrpl_striker',ledger_warden:'fighter_ledger_warden'} as const;
export function fighterModel(key:string):string {return FIGHTER_MODELS[key as keyof typeof FIGHTER_MODELS]??FIGHTER_MODELS.player;}

/** Round 35 recovery-bay cutscene (Meshy ships, Michael 2026-12-11 "do that cut scene").
 * The Behemoth is true Meshy metres (189.3 x 48.7 x 191.0, bow -Z, ventral
 * bay); the landing pose was measured for the 120 m stand-in, so the flagship
 * is scaled to match and shifted so its ventral bay sits over the dock point
 * (bay mouth centre z +10 m -> world z -28). The Starblade flies ONLY here:
 * the default (player) key swaps to her; the other selections keep their
 * legacy fighters, because boarding still needs their pilot/canopy nodes. */
export const BEHEMOTH_SCALE = 0.63;
export const BEHEMOTH_OFFSET_Z = -34.3;
export const LANDING_WARSHIP = 'regulatory_behemoth';
export const LANDING_FIGHTERS = {player:'fighter_neon_starblade',xrpl_striker:'fighter_xrpl_striker',ledger_warden:'fighter_ledger_warden'} as const;
export function landingFighterModel(key:string):string {return LANDING_FIGHTERS[key as keyof typeof LANDING_FIGHTERS]??LANDING_FIGHTERS.player;}
/** Ventral bay door, ship-local true metres (the door is a child of the
 * scaled warship scene, so these are pre-scale). Outer mouth 48 x 60 around
 * centre z +10, door plane y -21.5 (rim keel -20..-24). Opens elapsed 6 -> 10,
 * fully open before the scout crosses the mouth plane (~t 12.7); the scout
 * flies in on her own power (Round 36: no recovery platform under her —
 * Michael 2026-12-11), and the doors close 14 -> 17.5 behind her, sealing
 * the whole hole before the scene ends. */
export const BAY_DOOR = {centerZ:10,width:48,length:60,y:-21.5,openStart:6,openEnd:10,closeStart:14,closeEnd:17.5} as const;
export function bayDoorOpen(seconds:number):number {
  const ramp=(a:number,b:number)=>{const t=Math.max(0,Math.min(1,(seconds-a)/(b-a)));return t*t*(3-2*t);};
  if(seconds<BAY_DOOR.closeStart)return ramp(BAY_DOOR.openStart,BAY_DOOR.openEnd);
  return 1-ramp(BAY_DOOR.closeStart,BAY_DOOR.closeEnd);
}
/** 18 s of flight + a 3 s sealed hold: the doors finish closing at 17.5,
 * the two heads pop up over the sealed bay, then docking hands over to
 * boarding (Round 36 dialogue staging, Michael 2026-12-11). */
export const LANDING_DURATION=21;
export const PARKED_HEIGHT=.505;
export function dockFighter(save:CampaignSave):SaveResult {
  return save.update(draft=>{
    if(draft.warshipOwned)return false;
    if(!draft.quests.includes('boarding.landed'))draft.quests.push('boarding.landed');
    draft.location={mode:'boarding',world:'ledger_prime',checkpoint:'boarding.hangar'};
    if(!draft.visitedRooms.includes('boarding.hangar'))draft.visitedRooms.push('boarding.hangar');
  });
}
const smooth=(t:number):number=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};

/** One measured trajectory is shared by the cinematic and shell-clearance test. */
export function landingPose(seconds:number,aspect=1):{fighter:Vector3;camera:Vector3;target:Vector3;lift:number;stage:'approach'|'recovery'|'docked'} {
  const approach=smooth(seconds/10),lift=smooth((seconds-10)/7);
  const fighter=new Vector3(0,-18+(deck.frame.floorInShip+PARKED_HEIGHT+18)*lift,-90+62*approach);
  // Round 35: the Behemoth is wider (119 m vs 81 m) and her stern sits closer
  // to the opening camera, so the opening shot pulls back further and the
  // narrow-screen widen grows; both fade out by t=10, so the docked framing
  // and the fighter trajectory are unchanged.
  // Round 36 (Michael 2026-12-11): the camera never goes in the vessel with
  // her — it settles below and off the bow quarter, aimed at the bay mouth:
  // she flies in, the doors close, and that is it.
  const camera=new Vector3(95,-68,-172).lerp(new Vector3(24,-34,-70),smooth(seconds/13));
  const target=new Vector3(0,-2,-16).lerp(new Vector3(0,-12,-28),smooth(seconds/8));
  const widen=Math.max(1,Math.min(2.6,1.45/Math.max(.25,aspect)));
  camera.sub(target).multiplyScalar(1+(widen-1)*(1-smooth(seconds/10))).add(target);
  return {fighter,camera,target,lift,stage:seconds<10?'approach':seconds<17?'recovery':'docked'};
}
