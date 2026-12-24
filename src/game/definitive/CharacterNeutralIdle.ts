import {
  AnimationClip,Bone,Object3D,QuaternionKeyframeTrack,VectorKeyframeTrack,
  type KeyframeTrack,
} from 'three';

/**
 * The November 8 Meshy "Idle" was sampled from a walking stride and holds an
 * asymmetric shoulder/arm swing. Use the unchanged skin's neutral rig pose
 * instead: both arms naturally hang at the thighs in the native bind pose.
 *
 * UUID bindings target the *loaded instance* and avoid Mixamo colon/name
 * sanitization differences. This does not alter the source GLB or run clip.
 */
export function makeNeutralXRPManIdle(root:Object3D):AnimationClip {
  const tracks:KeyframeTrack[]=[];
  const frames=[0,1];
  root.traverse(object=>{
    // GLTFLoader nodes can cross Three.js module boundaries in validator bundles.
    if(!(object as Bone).isBone)return;
    const bone=object as Bone;
    const path=bone.uuid;
    const position=bone.position.toArray(),rotation=bone.quaternion.toArray(),scale=bone.scale.toArray();
    tracks.push(new VectorKeyframeTrack(`${path}.position`,frames,[...position,...position]));
    tracks.push(new QuaternionKeyframeTrack(`${path}.quaternion`,frames,[...rotation,...rotation]));
    tracks.push(new VectorKeyframeTrack(`${path}.scale`,frames,[...scale,...scale]));
  });
  if(tracks.length<3*60)throw new Error('Neutral XRPMan idle needs the verified full skeletal rig');
  return new AnimationClip('Idle',1,tracks);
}

const neutralized = new WeakSet<object>();
/** Inject the neutral idle into a loaded hero exactly once. The clip
 * samples the CURRENT bone pose, so it must be baked from the bind
 * pose on first use -- re-baking on a cached hero (Deck 01 preload,
 * 2026-12-21) would freeze whatever stride he was in at the door. */
export function ensureNeutralXRPManIdle(hero: { scene: Object3D; animations: AnimationClip[] }): void {
  if (neutralized.has(hero)) return;
  neutralized.add(hero);
  const neutral = makeNeutralXRPManIdle(hero.scene);
  hero.animations = [...hero.animations.filter(clip => clip.name !== 'Idle'), neutral];
}
