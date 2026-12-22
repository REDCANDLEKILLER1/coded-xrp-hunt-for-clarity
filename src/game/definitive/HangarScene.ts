import {AmbientLight,AnimationMixer,Box3,Color,DirectionalLight,DoubleSide,Fog,Group,HemisphereLight,Mesh,MeshStandardMaterial,Object3D,PerspectiveCamera,Plane,PointLight,Raycaster,Scene,Vector2,Vector3,type Texture,type WebGLRenderer} from 'three';
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js';
import type {CampaignSave} from './CampaignSave';
import type {ManagedScene} from './SceneController';
import {disposeObject} from './ModelAssets';
import {bindSurfaceButton} from './SurfaceInput';
import {bindFocusPolicy} from './FocusPolicy';
import {ensureNeutralXRPManIdle} from './CharacterNeutralIdle';
import {floorCellAt,floorHeightAt,HANGAR_SCALE,HANGAR_ROOM_Z} from './HangarFloor';
import {DeckFloor,entrySpawn,standable,DECK_ROOMS,DECK_LAYOUT,DECK_DOORS,type DeckFloorData,type DeckSolidData,type DeckConnection} from './DeckRooms';
import './surface.css';
interface Host{renderer:WebGLRenderer;environment:Texture;root:HTMLElement;save:CampaignSave;room:GLTF;fighter:GLTF;hero:GLTF;
  /** Entry: pad spawn, blast-door spawn, or 'roomId:doorId' for any
   * connected Deck 01 room door. */
  entry?:string;
  /** The whole connected Deck 01 (Michael, 2026-12-22: all rooms
   * interconnect, doors that open), borrowed from the preload cache.
   * A room whose load failed is absent -- its doors stay shut. */
  deck?:Record<string,{room:GLTF;floor:DeckFloorData;solid?:DeckSolidData}>;
  /** True when room+fighter+hero come from the preload cache: dispose
   * detaches instead of destroying (2026-12-21). */
  borrowed?:boolean}
/** Bay doors, measured 2026-12-21: door seam x=4.9 (runway centre),
 * door face z=-23.7, panels slide +-1.5 m. The Checkpoint sits beyond
 * at DECK_LAYOUT.checkpoint (4.9,-32), south wall inside the hangar's
 * north wall mass, cut doorway aligned with the door slot. */
const BAY={seamX:4.9,faceZ:-23.7,slide:1.5,openRadius:7};
const EYE=1.68;
/**
 * The set is Michael's Meshy image-to-3D hangar (2026-12-19): an open-top
 * diorama 1.81 x 1.90 x 0.66 model units, placed at x20 -- a ~36 x 38 m
 * deck, ~12.4 m walls, no roof. Model->world: x -> x*20, Blender +Y
 * (blast-door end) -> -Z, floor heights from the probed heightfield in
 * HangarFloor.ts. The room origin sits at z = HANGAR_ROOM_Z so the
 * walkable deck centres on the world origin.
 */
/** The hero pad, measured off the probed floor: centre, top, radius. */
const PAD={x:.8,z:5.8,top:.6,r:5.6};
/** Loose safety ellipse only -- the real wall is the probed floor
 * mask (HangarFloor.floorCellAt): where the set has floor, he can
 * walk, right up to every wall. The ellipse just catches mask leaks. */
const WALK={minX:-26,maxX:36,minZ:-90,maxZ:16};
/**
 * Shared anchor contract. Gameplay and the landing cinematic read
 * positions from HERE, never from local constants, so the two can
 * never drift apart.
 */
export const HANGAR_ANCHORS={
  arrivalEntry:{x:0,y:0,z:12.5},
  arrivalClear:{x:0,y:2.5,z:10},
  approach:{x:0,y:9,z:0},
  heroPad:{x:PAD.x,y:PAD.top,z:PAD.z},
  parkedFighter:{x:PAD.x,y:PAD.top,z:PAD.z},
  playerSpawn:{x:5.4,y:PAD.top,z:6.3},
  playerCamera:{x:13.5,y:2.6,z:6.3},
  exitRoute:{x:0,y:.6,z:-6},
  booth:{x:-14,y:5,z:-1},
} as const;
/** Spawn on the pad beside the landed fighter, a few metres clear of
 * her starboard side, facing her and the room. */
const SPAWN={x:5.4,z:6.3,yaw:Math.PI/2};
const HERO_RADIUS=.5;
/** Can he stand at (x, z)? The probed floor decides: a cross of
 * samples at boot radius must all sit on real floor cells. This is
 * what lets him walk the whole deck -- down off the pad, across the
 * bays, right up to the walls and the blast door -- while the wall
 * mass, the booth and the rim void stay solid. (First build used a
 * hand-drawn ellipse + guessed boxes and fenced half the room off;
 * Michael's phone test caught it, 2026-12-19.) */
function hangarWalkable(x:number,z:number):boolean{
  return floorCellAt(x,z)!==null&&floorCellAt(x+.3,z)!==null&&floorCellAt(x-.3,z)!==null&&floorCellAt(x,z+.3)!==null&&floorCellAt(x,z-.3)!==null;
}
/** The hero model faces local +Z; -PI/2 turns him to face -X, at the ship.
 * (Camera yaw PI/2 faces -X too -- the two conventions differ by sign.) */
const SPAWN_HEADING=-Math.PI/2;
const ALLEGIANCE_EMISSIVE={red:new Color(1,.05,.01),green:new Color(0,1,0)};
const PAD_GLOW={red:0xffb0a6,green:0xa8ffc0};
/** Third-person orbit defaults: BoardingScene's walkthrough camera sits
 * 8.3 m out and 5.4 m up at zoom 1; the spherical form below reproduces
 * that framing and adds the independent vertical orbit GPT required
 * (HGR-CTRL-01) so the camera can rise to near-overhead. */
const TP_PITCH_DEFAULT=Math.atan2(5.4,8.3),TP_PITCH_MIN=.1,TP_PITCH_MAX=1.35,TP_RADIUS=Math.hypot(8.3,5.4);
/**
 * The ventral hangar set as the game's opening scene (Michael, 2026-12-19):
 * his Meshy image-to-3D hangar -- one model that IS the whole playing
 * field -- the Neon Starblade landed on the hero pad, and the player on
 * foot beside her. Foundation only -- no quests, combat or campaign
 * writes; GPT's landing cinematic (CINE-01..06) builds on this. (This
 * set replaced the Blender-built room the same day, on Michael's order:
 * "rip it all out, a whole new hangar, a whole new way.")
 *
 * Controls are BoardingScene's peaceful walkthrough system, ported
 * direct (HGR-CTRL-01, the joint audit of Michael's phone test): floor-
 * target touch movement with the Round 41 horizon fallback, WASD/arrows,
 * pinch/wheel zoom, two-finger orbit -- plus GPT's two corrections:
 * independent TP vertical orbit (near-overhead) and intuitive FP pinch
 * direction. One XRPMan, one consistent control system. The earlier
 * homemade SurfaceInput stick + drag-look fought itself on touch and is
 * gone. BoardingScene itself is untouched; a shared WalkthroughController
 * extraction follows in its own PR after Michael accepts this feel.
 */
export class HangarScene implements ManagedScene{
  private readonly scene=new Scene();private readonly camera=new PerspectiveCamera(46,1,.1,1200);
  private readonly ui=document.createElement('section');private readonly status=document.createElement('p');private readonly hint=document.createElement('p');
  private readonly allegianceButton=document.createElement('button');private readonly viewButton=document.createElement('button');private readonly resetButton=document.createElement('button');
  private readonly lifetime=new AbortController();private readonly hero:Group;private readonly mixer:AnimationMixer;
  private readonly allegianceMats:MeshStandardMaterial[]=[];private readonly padGlow=new PointLight(0xbfd9ff,700,42,1.8);
  private readonly ship:Group;
  private hangarGroup:Object3D|null=null;
  /** The landed fighter's measured plan footprint (the only solid on
   * the open deck -- everything else is the floor mask's business). */
  private shipBox:{minX:number;maxX:number;minZ:number;maxZ:number}|null=null;
  /** Corner route around the fighter, when the straight walk crosses her. */
  private route:Vector3[]=[];
  private readonly ray=new Raycaster();private readonly ground=new Plane(new Vector3(0,1,0),0);
  private active=false;private paused=false;private allegiance:'red'|'green'='red';private firstPerson=false;
  private yaw=SPAWN.yaw;private fpPitch=0;private tpPitch=TP_PITCH_DEFAULT;private tpZoom=1;private fpZoom=1;private age=0;private hudClock=0;private clip='';
  /** Entry point + blast-door latch for the Deck 01 handoff (2026-12-20):
   * arriving from the deck spawns at the blast door, facing the pad. */
  private readonly spawnAt:{x:number;z:number;yaw:number;heading:number};
  /** Bay door panels (cut from the hangar mesh) + open amount 0..1. */
  private bayLeft:Object3D|null=null;private bayRight:Object3D|null=null;
  private bayAmount=0;private lastZone='';
  /** Connected Deck 01 rooms + animated doors (2026-12-22). Zone is
   * the room he is in ('hangar' or a deck room id); it drives status,
   * camera fit and visibility culling. */
  private readonly deckRooms=new Map<string,{group:Object3D;floor:DeckFloor;x:number;z:number}>();
  private readonly deckDoors:{def:DeckConnection;a:Object3D|null;b:Object3D|null;amount:number}[]=[];
  private zone='hangar';
  private readonly keys=new Set<string>();private target:Vector3|null=null;
  private readonly touches=new Map<number,Vector2>();private movePointer:number|null=null;private cameraPointer:number|null=null;private pinch:number|null=null;private pinchMid:Vector2|null=null;
  /** See-through bubble uniforms (Michael, 2026-12-22: buildings
   * always in the way, camera can't see through walls). Room/hangar
   * materials discard fragments inside a tunnel between camera and
   * hero, so walls and machinery never hide him in third person. */
  private readonly bubble={uHeroPos:{value:new Vector3()},uCamPos:{value:new Vector3()},uBubble:{value:1}};
  private lastOrbitAt=-10;
  /** Drag-to-back-up (Michael, 2026-12-22: no way to run backwards,
   * especially first person): single-finger drag down backs him up,
   * drag up pushes forward, sideways turns (FP) -- no buttons. */
  private dragStart:Vector2|null=null;private dragMove=0;
  constructor(private readonly host:Host){
    for(const [id,entry] of Object.entries(host.deck??{})){
      const at=DECK_LAYOUT[id];if(!at)continue;
      this.deckRooms.set(id,{group:entry.room.scene,floor:new DeckFloor(entry.floor,DECK_ROOMS[id].yaw,entry.solid),x:at.x,z:at.z});
    }
    this.spawnAt=this.resolveSpawn(host.entry);
    this.yaw=this.spawnAt.yaw;
    this.hero=host.hero.scene;this.mixer=new AnimationMixer(this.hero);
    // Same hero, same scale BoardingScene uses: native Meshy 1.70 m
    // brought to the Sentinel's canonical 1.9304 m.
    this.hero.scale.setScalar(1.9304/1.70);
    // Round 31 neutral-idle repair, ported (audit F1): the Nov-08 stock
    // "Idle" was sampled from a walking stride and holds an asymmetric
    // shoulder swing -- the warped shoulder Michael caught on his phone.
    // Swap in the rig's own neutral bind pose as Idle, in memory only;
    // the GLB is untouched. BoardingScene has done exactly this since
    // Round 31; the hangar's first build missed the port.
    ensureNeutralXRPManIdle(host.hero);
    this.scene.background=new Color(0x04060a);this.scene.fog=new Fog(0x04060a,70,230);
    this.scene.environment=host.environment;this.scene.environmentIntensity=.35;
    // Movie-set lighting for the Meshy set: her texture is baked dark
    // (89% near-black, measured) with the reds in the albedo, so the
    // scene lights stay LOW and warm and let the set read the way she
    // does in Meshy's viewer -- the bright walkthrough recipe for the
    // old room washed her to chalk (Michael, 2026-12-19). No shadow
    // maps: they remain the difference between playable and a slideshow
    // on a phone.
    this.scene.add(new HemisphereLight(0xdfeaff,0x2a332a,.55),new AmbientLight(0x404850,.22));
    const key=new DirectionalLight(0xfff2e0,1.15);key.position.set(24,36,44);
    const fill=new DirectionalLight(0xbfd0ff,.3);fill.position.set(-20,16,-30);
    this.padGlow.position.set(PAD.x,3.2,PAD.z);
    this.scene.add(key,fill,this.padGlow);
    // The set herself: x20, deck mode at y=0, walkable centre on the
    // origin. One merged mesh, one material -- the old room's named
    // ALLEGIANCE materials do not exist here, so the allegiance flip
    // drives the pad glow and the HUD only (the traverse stays a no-op
    // guard in case a future export names materials again).
    const room=host.room.scene;room.scale.setScalar(HANGAR_SCALE);room.position.set(0,5.8,HANGAR_ROOM_Z);this.scene.add(room);this.hangarGroup=room;
    // Bay door panels, cut from this same mesh (hangar_connected):
    // real geometry, real texture, sliding apart on approach. Their
    // material is cloned DoubleSide -- a cut shell seen from the
    // Checkpoint side must not vanish to backface culling.
    room.traverse(o=>{
      if(o.name!=='bay_door_left'&&o.name!=='bay_door_right')return;
      if(o instanceof Mesh){
        const mat=(Array.isArray(o.material)?o.material[0]:o.material) as MeshStandardMaterial;
        const clone=mat.clone();clone.side=DoubleSide;o.material=clone;
      }
      if(o.name==='bay_door_left')this.bayLeft=o;else this.bayRight=o;
    });
    // The whole connected Deck 01, wall-to-wall beyond the bay doors
    // (Michael, 2026-12-22): every room placed, every doorway's panel
    // pair found in its host GLB, closed over the opening. Panels get
    // the bay-door treatment -- cloned DoubleSide material, a cut
    // shell seen from the far side must not vanish.
    for(const [id,rec] of this.deckRooms){
      rec.group.scale.setScalar(10);rec.group.rotation.y=DECK_ROOMS[id].yaw;
      rec.group.position.set(rec.x,0,rec.z);
      this.scene.add(rec.group);
    }
    for(const def of DECK_DOORS){
      const hostRec=this.deckRooms.get(def.host);
      let a:Object3D|null=null,b:Object3D|null=null;
      hostRec?.group.traverse(o=>{
        if(o.name!==def.panelA&&o.name!==def.panelB)return;
        if(o instanceof Mesh){
          const mat=(Array.isArray(o.material)?o.material[0]:o.material) as MeshStandardMaterial;
          const clone=mat.clone();clone.side=DoubleSide;o.material=clone;
        }
        if(o.name===def.panelA)a=o;else b=o;
      });
      this.deckDoors.push({def,a,b,amount:0});
      this.poseDoor(this.deckDoors[this.deckDoors.length-1]);
    }
    room.traverse(o=>{if(o instanceof Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof MeshStandardMaterial&&(m.name==='ALLEGIANCE'||m.name==='AllegGlowLow')&&!this.allegianceMats.includes(m))this.allegianceMats.push(m);});
    // Land the Starblade on the hero pad (Michael's order): measure her,
    // scale the longest axis to 11 m so she sits inside the pad's rim,
    // bow to -Z (the blast door), belly resting on the pad top. Landed
    // means landed -- no hover bob.
    this.ship=new Group();this.ship.add(host.fighter.scene);
    const raw=new Box3().setFromObject(this.ship).getSize(new Vector3());
    this.ship.scale.setScalar(11/Math.max(raw.x,raw.y,raw.z));this.ship.rotation.y=Math.PI;this.ship.updateMatrixWorld(true);
    const parked=new Box3().setFromObject(this.ship);const centre=parked.getCenter(new Vector3());
    this.ship.position.x+=HANGAR_ANCHORS.parkedFighter.x-centre.x;this.ship.position.z+=HANGAR_ANCHORS.parkedFighter.z-centre.z;this.ship.position.y+=HANGAR_ANCHORS.parkedFighter.y-parked.min.y;
    this.scene.add(this.ship);
    // Her collision is her MEASURED footprint, shrunk a touch so he can
    // hug her flank -- never a hand-guessed box.
    const fit=new Box3().setFromObject(this.ship),fc=fit.getCenter(new Vector3());
    const hx=(fit.max.x-fit.min.x)/2*.94,hz=(fit.max.z-fit.min.z)/2*.94;
    this.shipBox={minX:fc.x-hx,maxX:fc.x+hx,minZ:fc.z-hz,maxZ:fc.z+hz};
    this.hero.position.set(this.spawnAt.x,this.floorY(this.spawnAt.x,this.spawnAt.z),this.spawnAt.z);this.hero.rotation.y=this.spawnAt.heading;this.hero.visible=true;this.scene.add(this.hero);
    this.ui.className='surface-ui hangar-ui';this.buildUI();
    bindFocusPolicy(this.lifetime.signal,()=>this.clearInput(),this.pause);
    this.patchBubbleMaterials();this.bindInput();this.applyAllegiance();this.applyVisibility();this.updateCamera(0,true);this.paint();
  }
  /** Clone + patch every set material with the see-through bubble.
   * Borrowed cache materials are cloned once (userData guard), so
   * re-entering the scene never double-patches. */
  private patchBubbleMaterials():void{
    const roots:Object3D[]=[];
    if(this.hangarGroup)roots.push(this.hangarGroup);
    roots.push(this.ship);
    for(const rec of this.deckRooms.values())roots.push(rec.group);
    for(const root of roots)root.traverse(o=>{
      if(!(o instanceof Mesh))return;
      const mats=Array.isArray(o.material)?o.material:[o.material];
      const patched=mats.map(m=>{
        if(!(m instanceof MeshStandardMaterial))return m;
        if(m.userData.bubblePatched)return m;
        const clone=m.clone();clone.userData.bubblePatched=true;
        const ai=this.allegianceMats.indexOf(m);if(ai>=0)this.allegianceMats[ai]=clone;
        clone.onBeforeCompile=shader=>{
          shader.uniforms.uHeroPos=this.bubble.uHeroPos;
          shader.uniforms.uCamPos=this.bubble.uCamPos;
          shader.uniforms.uBubble=this.bubble.uBubble;
          shader.vertexShader=shader.vertexShader
            .replace('#include <common>','#include <common>\nvarying vec3 vBubbleWorld;')
            .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvBubbleWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
          shader.fragmentShader=shader.fragmentShader
            .replace('#include <common>','#include <common>\nvarying vec3 vBubbleWorld;uniform vec3 uHeroPos;uniform vec3 uCamPos;uniform float uBubble;')
            .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
              if(uBubble>0.5){
                vec3 ba=uHeroPos-uCamPos;vec3 pa=vBubbleWorld-uCamPos;
                float heroDist=length(ba);
                if(length(pa)<heroDist-0.4){
                  float t=clamp(dot(pa,ba)/max(dot(ba,ba),0.001),0.0,1.0);
                  if(length(pa-ba*t)<1.35)discard;
                }
              }`);
        };
        return clone;
      });
      o.material=Array.isArray(o.material)?patched:patched[0];
    });
  }
  private resolveSpawn(entry?:string):{x:number;z:number;yaw:number;heading:number}{
    if(entry==='blastdoor')return{x:BAY.seamX,z:-22.3,yaw:Math.PI,heading:0};
    const split=entry?.indexOf(':')??-1;
    if(entry&&split>0){
      const roomId=entry.slice(0,split),rec=this.deckRooms.get(roomId);
      if(rec){
        const spawn=entrySpawn(rec.floor,DECK_ROOMS[roomId],entry.slice(split+1));
        this.zone=roomId;
        return{x:spawn.x+rec.x,z:spawn.z+rec.z,yaw:spawn.camYaw,heading:spawn.heading};
      }
    }
    return{x:SPAWN.x,z:SPAWN.z,yaw:SPAWN.yaw,heading:SPAWN_HEADING};
  }
  /** Pose a door's panels for its open amount: closed offset toward
   * the opening centre, open home over the wall flank. */
  private poseDoor(door:{def:DeckConnection;a:Object3D|null;b:Object3D|null;amount:number}):void{
    const k=1-door.amount;
    if(door.a)door.a.position.set(door.def.slideLocal.x*k,0,door.def.slideLocal.z*k);
    if(door.b)door.b.position.set(-door.def.slideLocal.x*k,0,-door.def.slideLocal.z*k);
  }
  /** In a doorway's tunnel rectangle (the wall band between two
   * rooms, where neither floor plate reaches)? */
  private inTunnel(door:DeckConnection,x:number,z:number):boolean{
    return door.axis==='x'
      ? Math.abs(x-door.cx)<1.35&&Math.abs(z-door.cz)<1.7
      : Math.abs(z-door.cz)<1.35&&Math.abs(x-door.cx)<1.7;
  }
  /** Visibility culling: the zone room, plus a neighbour only while
   * its door is opening -- the room he is in stays the focus, and
   * overlapping side rooms never render together. The hangar set
   * shows from the hangar and the Checkpoint. */
  private applyVisibility():void{
    const hangarVisible=this.zone==='hangar'||this.zone==='checkpoint';
    // room group + ship toggled in render path via stored refs below
    if(this.hangarGroup)this.hangarGroup.visible=hangarVisible;
    this.ship.visible=hangarVisible;
    for(const [id,rec] of this.deckRooms){
      rec.group.visible=id===this.zone||this.deckDoors.some(d=>d.amount>0.02&&d.def.rooms.includes(id)&&d.def.rooms.includes(this.zone));
    }
  }
  /** Standable in the connected hangar+Checkpoint space: hangar floor
   * mask, or Checkpoint floor in the annex frame. The door slot is
   * solid until the bay doors have actually parted. */
  private walkable(x:number,z:number):boolean{
    // Bay slot solid until the doors part; deck door tunnels likewise.
    if(z<BAY.faceZ+0.5&&z>BAY.faceZ-2.2&&Math.abs(x-BAY.seamX)<1.7&&(!this.deckRooms.has('checkpoint')||this.bayAmount<0.7))return false;
    if(hangarWalkable(x,z))return true;
    for(const door of this.deckDoors){
      if(this.inTunnel(door.def,x,z))return !door.def.sealed&&door.amount>=0.7&&door.def.rooms.every(r=>this.deckRooms.has(r));
    }
    // Zone room first, then its neighbours (he crosses into the next
    // room's floor before the zone state flips).
    const zoneRec=this.deckRooms.get(this.zone);
    if(zoneRec&&standable(zoneRec.floor,x-zoneRec.x,z-zoneRec.z))return true;
    for(const door of this.deckDoors){
      if(!door.def.rooms.includes(this.zone))continue;
      const other=door.def.rooms.find(r=>r!==this.zone);
      const rec=other?this.deckRooms.get(other):undefined;
      if(rec&&standable(rec.floor,x-rec.x,z-rec.z))return true;
    }
    return false;
  }
  private floorY(x:number,z:number):number{
    const rec=this.deckRooms.get(this.zone);
    if(rec){
      const h=rec.floor.heightAt(x-rec.x,z-rec.z);
      // Wall bands probe as wall-top hits; only real deck heights
      // may lift him (else he pops onto the wall).
      if(h!==null&&h>=-0.35&&h<=0.62)return h;
      // In a doorway tunnel the datum is deck level both sides.
      return 0;
    }
    return floorHeightAt(x,z);
  }
  private buildUI():void{
    this.status.className='surface-status';this.hint.className='surface-hint';
    const top=document.createElement('div');top.className='surface-top';const bottom=document.createElement('div');bottom.className='surface-actions';
    const pause=document.createElement('button');pause.type='button';pause.textContent='PAUSE';bindSurfaceButton(pause,()=>{if(this.active)this.togglePause();},this.lifetime.signal);top.appendChild(pause);
    const action=(b:HTMLButtonElement,label:string,run:()=>void)=>{b.type='button';b.textContent=label;bindSurfaceButton(b,()=>{if(this.active)run();},this.lifetime.signal);bottom.appendChild(b);};
    action(this.resetButton,'PAD',()=>this.resetToSpawn());action(this.viewButton,'1ST PERSON',()=>this.toggleView());action(this.allegianceButton,'ALLEGIANCE: RED',()=>this.flipAllegiance());
    this.ui.append(this.status,this.hint,top,bottom);this.ui.hidden=true;this.host.root.appendChild(this.ui);
  }
  /** BoardingScene's peaceful walkthrough input, ported: touch the floor
   * and lead XRPMan with a finger; two fingers pinch/orbit; the mouse's
   * right button drags the camera; the wheel zooms. No virtual stick. */
  private bindInput():void{
    const canvas=this.host.renderer.domElement,signal=this.lifetime.signal;
    const pick=(e:PointerEvent)=>{
      const bounds=canvas.getBoundingClientRect();
      if(bounds.width<1||bounds.height<1)return;
      const screen=new Vector2((e.clientX-bounds.left)/bounds.width*2-1,-(e.clientY-bounds.top)/bounds.height*2+1);
      this.ray.setFromCamera(screen,this.camera);
      const hit=this.ray.ray.intersectPlane(this.ground,new Vector3());
      if(hit)this.target=hit.clone().setY(0);
      else{
        // Round 41: a finger near the middle of the screen casts a ray
        // over the horizon -- no floor hit. Run that way instead: the
        // ray flattened onto the deck, 20 m out.
        const d=this.ray.ray.direction,flat=new Vector3(d.x,0,d.z);
        if(flat.lengthSq()>.05)this.target=this.hero.position.clone().addScaledVector(flat.normalize(),20).setY(0);
      }
      if(this.host.save.testSlot)this.ui.dataset.pick=hit?`hit ${hit.x.toFixed(1)},${hit.z.toFixed(1)}`:(this.target?'fallback':'none');
      if(this.target){this.clampTarget(this.target);this.planRoute(this.target.x,this.target.z);}
    };
    canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
    canvas.addEventListener('pointerdown',e=>{
      if(!this.canAct())return;
      if(e.button===2){this.cameraPointer=e.pointerId;canvas.setPointerCapture(e.pointerId);e.preventDefault();return;}
      if(e.button!==0&&e.pointerType==='mouse')return;
      this.touches.set(e.pointerId,new Vector2(e.clientX,e.clientY));
      if(this.touches.size===1){this.movePointer=e.pointerId;this.dragStart=new Vector2(e.clientX,e.clientY);this.dragMove=0;pick(e);}
      else{this.target=null;this.movePointer=null;this.pinch=this.fingerDistance();this.pinchMid=this.fingerMidpoint();}
      canvas.setPointerCapture(e.pointerId);e.preventDefault();
    },{signal});
    canvas.addEventListener('pointermove',e=>{
      if(!this.canAct())return;
      if(this.cameraPointer===e.pointerId){
        this.lastOrbitAt=this.age;this.yaw+=(this.firstPerson?1:-1)*e.movementX*.008;
        if(this.firstPerson)this.fpPitch=Math.max(-1,Math.min(1,this.fpPitch-e.movementY*.008));
        else this.tpPitch=Math.max(TP_PITCH_MIN,Math.min(TP_PITCH_MAX,this.tpPitch-e.movementY*.008));
        e.preventDefault();return;
      }
      const previous=this.touches.get(e.pointerId);
      if(!previous)return;
      this.touches.set(e.pointerId,new Vector2(e.clientX,e.clientY));
      if(this.touches.size===2){
        const distance=this.fingerDistance();
        if(distance&&this.pinch&&this.pinch>6){
          // TP: BoardingScene's pinch verbatim (spread = closer).
          // FP: GPT's correction -- spread must zoom IN; BoardingScene's
          // FP pinch runs the other way because its FOV divides by
          // fpZoom, so the factor is inverted here on purpose.
          if(this.firstPerson)this.fpZoom=Math.max(1,Math.min(3,this.fpZoom*distance/this.pinch));
          else this.tpZoom=Math.max(.2,Math.min(2.15,this.tpZoom*this.pinch/distance));
        }
        this.pinch=distance;
        // Two-finger look: drag turns the view; dragging up raises the
        // TP camera toward overhead (GPT's vertical-orbit correction).
        // Orbit from the fingers' shared midpoint, not each finger
        // alone -- per-finger math double-counts during a pinch and
        // makes the camera twitchy (DOT audit, 2026-12-22).
        const mid=this.fingerMidpoint();
        if(mid&&this.pinchMid){
          this.lastOrbitAt=this.age;this.yaw+=(this.firstPerson?1:-1)*(mid.x-this.pinchMid.x)*.006;
          if(this.firstPerson)this.fpPitch=Math.max(-1,Math.min(1,this.fpPitch-(mid.y-this.pinchMid.y)*.005));
          else this.tpPitch=Math.max(TP_PITCH_MIN,Math.min(TP_PITCH_MAX,this.tpPitch-(mid.y-this.pinchMid.y)*.005));
        }
        this.pinchMid=mid;
      }else if(this.movePointer===e.pointerId){
        // Hold and steer: the run target follows the finger, the way
        // it controlled before (Michael, 2026-12-22). Drag-to-move
        // backing-up made it wonky and is gone.
        pick(e);
      }
      e.preventDefault();
    },{signal});
    const stop=(e:PointerEvent)=>{
      if(this.cameraPointer===e.pointerId)this.cameraPointer=null;
      // Capture can drop mid-hold WITHOUT the finger lifting (browser
      // chrome gestures, notification shade, headless rigs): the first
      // build treated that as a lift and wiped the target before the
      // first frame -- taps that "did nothing" on the test rig. A real
      // lift still ends the run through pointerup/pointercancel.
      if(e.type==='lostpointercapture')return;
      this.touches.delete(e.pointerId);
      if(this.movePointer===e.pointerId){this.movePointer=null;this.dragStart=null;this.dragMove=0;}
      if(this.touches.size<2){this.pinch=null;this.pinchMid=null;}
      // A pinch must end before the next movement gesture can start;
      // a lifted finger stops the run (acceptance gate).
      if(this.touches.size!==1||this.movePointer===null){this.target=null;this.route=[];}
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(type,stop,{signal});
    canvas.addEventListener('wheel',e=>{if(!this.canAct())return;
      if(this.firstPerson)this.fpZoom=Math.max(1,Math.min(3,this.fpZoom*Math.exp(-e.deltaY*.0015)));
      else this.tpZoom=Math.max(.2,Math.min(2.15,this.tpZoom*Math.exp(e.deltaY*.0015)));
      e.preventDefault();
    },{signal,passive:false});
    window.addEventListener('keydown',e=>{
      if(!this.canAct())return;
      if(e.code==='KeyV'&&!e.repeat){this.toggleView();e.preventDefault();return;}
      if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
      this.keys.add(e.code);
    },{signal});
    window.addEventListener('keyup',e=>this.keys.delete(e.code),{signal});
  }
  private fingerDistance():number|null{
    const pair=[...this.touches.values()];
    return pair.length===2?pair[0].distanceTo(pair[1]):null;
  }
  private fingerMidpoint():Vector2|null{
    const pair=[...this.touches.values()];
    return pair.length===2?pair[0].clone().add(pair[1]).multiplyScalar(.5):null;
  }
  /** Inside the fighter's footprint (hero radius applied)? */
  private hitsShip(x:number,z:number):boolean{
    const b=this.shipBox;if(!b)return false;
    return x>b.minX-HERO_RADIUS&&x<b.maxX+HERO_RADIUS&&z>b.minZ-HERO_RADIUS&&z<b.maxZ+HERO_RADIUS;
  }
  /** Does the straight walk from hero to (tx, tz) cross the fighter?
   * If so, route around her -- one corner when a single turn clears
   * her, or along her nose/tail side with two corners when it takes
   * both. The first build's straight-line slide (and a one-corner
   * router whose legs rarely both cleared) is what made third person
   * feel fenced in on the pad. */
  private planRoute(tx:number,tz:number):void{
    this.route=[];
    const b=this.shipBox;if(!b)return;
    const hx=this.hero.position.x,hz=this.hero.position.z,m=HERO_RADIUS+.35;
    const segHits=(ax:number,az:number,bx:number,bz:number)=>{
      // Sample the segment; the box is big and the deck is open.
      for(let i=1;i<14;i++){const t=i/14;if(this.hitsShip(ax+(bx-ax)*t,az+(bz-az)*t))return true;}
      return false;
    };
    if(!segHits(hx,hz,tx,tz))return;
    const C={
      ne:{x:b.maxX+m,z:b.minZ-m},nw:{x:b.minX-m,z:b.minZ-m},
      se:{x:b.maxX+m,z:b.maxZ+m},sw:{x:b.minX-m,z:b.maxZ+m},
    };
    const ok=(c:{x:number,z:number})=>this.walkable(c.x,c.z)&&!this.hitsShip(c.x,c.z);
    const corners=[C.ne,C.nw,C.se,C.sw].filter(ok);
    corners.sort((a,c)=>(Math.hypot(a.x-hx,a.z-hz)+Math.hypot(a.x-tx,a.z-tz))-(Math.hypot(c.x-hx,c.z-hz)+Math.hypot(c.x-tx,c.z-tz)));
    for(const c of corners)if(!segHits(hx,hz,c.x,c.z)&&!segHits(c.x,c.z,tx,tz)){this.route=[new Vector3(c.x,0,c.z)];return;}
    // Two corners along one end of her: past the tail (south pair) or
    // past the nose (north pair), whichever total walk is shorter.
    const sides=[[C.se,C.sw],[C.ne,C.nw]].filter(([a,c])=>ok(a)&&ok(c)&&!segHits(hx,hz,a.x,a.z)&&!segHits(a.x,a.z,c.x,c.z)&&!segHits(c.x,c.z,tx,tz));
    sides.sort(([a,c],[d,e])=>(Math.hypot(a.x-hx,a.z-hz)+Math.hypot(a.x-c.x,a.z-c.z)+Math.hypot(c.x-tx,c.z-tz))-(Math.hypot(d.x-hx,d.z-hz)+Math.hypot(d.x-e.x,d.z-e.z)+Math.hypot(e.x-tx,e.z-tz)));
    if(sides.length){const [a,c]=sides[0];this.route=[new Vector3(a.x,0,a.z),new Vector3(c.x,0,c.z)];return;}
    if(corners.length)this.route=[new Vector3(corners[0].x,0,corners[0].z)];
  }
  /** Pull a tapped target back to ground he can actually stand on:
   * walk the line from the hero and keep the last walkable point, so
   * a tap on a wall walks him UP TO it instead of leaving him pressed
   * against it forever. The FLOOR MASK only -- the fighter is not a
   * wall to clamp against; planRoute takes him around her. A tap that
   * lands on the fighter herself is pushed out to her nearest flank,
   * so he walks up to her and stops. */
  private clampTarget(t:Vector3):void{
    const hx=this.hero.position.x,hz=this.hero.position.z;
    let lx=hx,lz=hz;
    for(let i=1;i<=24;i++){
      const f=i/24,x=hx+(t.x-hx)*f,z=hz+(t.z-hz)*f;
      if(this.walkable(x,z)){lx=x;lz=z;}else break;
    }
    t.set(lx,0,lz);
    const b=this.shipBox;
    if(b&&this.hitsShip(t.x,t.z)){
      const dxl=t.x-(b.minX-HERO_RADIUS),dxr=(b.maxX+HERO_RADIUS)-t.x,dzl=t.z-(b.minZ-HERO_RADIUS),dzr=(b.maxZ+HERO_RADIUS)-t.z;
      const m=Math.min(dxl,dxr,dzl,dzr);
      if(m===dxl)t.x=b.minX-HERO_RADIUS;else if(m===dxr)t.x=b.maxX+HERO_RADIUS;
      else if(m===dzl)t.z=b.minZ-HERO_RADIUS;else t.z=b.maxZ+HERO_RADIUS;
    }
  }
  private clearInput():void{
    this.target=null;this.route=[];this.movePointer=null;this.cameraPointer=null;
    this.touches.clear();this.pinch=null;this.keys.clear();this.dragStart=null;this.dragMove=0;
  }
  private canAct():boolean{return this.active&&!this.paused;}
  setActive(value:boolean):void{this.active=value;this.ui.hidden=!value;window.dispatchEvent(new CustomEvent('coded:music-cue',{detail:{cue:value?'warship_home':'silence'}}));}
  private readonly pause=():void=>{if(this.active){this.paused=true;this.clearInput();this.paint();}};
  private togglePause():void{if(!this.active)return;this.paused=!this.paused;this.clearInput();this.paint();}
  private flipAllegiance():void{if(!this.canAct())return;this.allegiance=this.allegiance==='red'?'green':'red';this.applyAllegiance();this.paint();}
  private applyAllegiance():void{
    const emissive=ALLEGIANCE_EMISSIVE[this.allegiance];
    for(const m of this.allegianceMats){m.emissive.copy(emissive);if(m.emissiveIntensity<1)m.emissiveIntensity=1.6;}
    this.padGlow.color.set(PAD_GLOW[this.allegiance]);
    this.allegianceButton.textContent=`ALLEGIANCE: ${this.allegiance.toUpperCase()}`;
  }
  private toggleView():void{
    if(!this.canAct())return;this.firstPerson=!this.firstPerson;
    this.clearInput();
    this.hero.visible=!this.firstPerson;this.viewButton.textContent=this.firstPerson?'3RD PERSON':'1ST PERSON';this.updateCamera(0,true);this.paint();
  }
  private resetToSpawn():void{if(!this.canAct())return;this.clearInput();this.hero.position.set(this.spawnAt.x,this.floorY(this.spawnAt.x,this.spawnAt.z),this.spawnAt.z);this.yaw=this.spawnAt.yaw;this.fpPitch=0;this.tpPitch=TP_PITCH_DEFAULT;this.tpZoom=1;this.fpZoom=1;this.hero.rotation.y=this.spawnAt.heading;this.updateCamera(0,true);this.paint();}
  private play(name:string):void{
    if(name===this.clip)return;
    const clips=this.host.hero.animations;
    const clip=clips.find(a=>a.name===name)??clips.find(a=>a.name.toLowerCase().includes(name.toLowerCase()));
    if(!clip)return;
    const next=this.mixer.clipAction(clip).reset().play(),old=clips.find(a=>a.name===this.clip);
    if(old)this.mixer.clipAction(old).crossFadeTo(next,.15,false);
    this.clip=clip.name;
  }
  update(dt:number):void{
    if(!this.active)return;
    // Paused means frozen: hover, mixer and movement all hold (GPT P2).
    if(this.paused){this.paint();return;}
    this.age+=dt;
    // Movement, ported from BoardingScene's walkthrough update: a floor
    // target outranks the keys; FP keys are Round 41's literal 2D scheme
    // (A/D turn, W/S walk the facing, Shift runs) and yield to a target.
    const kx=Number(this.keys.has('KeyD')||this.keys.has('ArrowRight'))-Number(this.keys.has('KeyA')||this.keys.has('ArrowLeft'));
    const kz=Number(this.keys.has('KeyW')||this.keys.has('ArrowUp'))-Number(this.keys.has('KeyS')||this.keys.has('ArrowDown'));
    let keyboard=new Vector3(kx,0,kz).clampLength(0,1);
    let fpRun=false;
    if(this.firstPerson&&!this.target&&keyboard.lengthSq()>0){
      if(keyboard.x!==0){
        this.yaw-=keyboard.x*2.3*dt;
        if(keyboard.z===0){
          const facing=-this.yaw;
          this.hero.rotation.y+=Math.atan2(Math.sin(facing-this.hero.rotation.y),Math.cos(facing-this.hero.rotation.y))*Math.min(1,dt*10);
        }
      }
      if(keyboard.z!==0){
        fpRun=this.keys.has('ShiftLeft')||this.keys.has('ShiftRight');
        keyboard.copy(new Vector3(-Math.sin(this.yaw),0,Math.cos(this.yaw)).multiplyScalar(keyboard.z));
      }else keyboard.set(0,0,0);
    }
    // One run speed everywhere (Michael, 2026-12-22: third person
    // felt like slow motion / barely moving while first person was
    // fine -- TP tap-run was 4.2 and drag only 3.4 against FP's 5.5).
    const speed=this.firstPerson&&!this.target?(fpRun?7.6:4.2):5.5;
    // Arrivals are settled BEFORE the movement deadband: the first
    // build stopped him dead up to 0.2 m short of a tap with the
    // target still set -- one of the "stops in a bunch of places"
    // Michael felt on his phone.
    if(this.route.length&&this.hero.position.distanceTo(this.route[0])<.45)this.route.shift();
    if(this.target&&!this.route.length&&this.hero.position.distanceTo(this.target)<.35)this.target=null;
    // A routed corner (around the fighter) outranks the raw target.
    const goal=this.route[0]??this.target;
    const toward=goal?goal.clone().sub(this.hero.position).setY(0):keyboard;
    const walking=toward.lengthSq()>.0001;
    if(walking){
      const direction=toward.clone().normalize();
      const distance=Math.min(dt*speed,goal?this.hero.position.distanceTo(goal):Infinity);
      // Axis-separated resolve against the floor mask and the fighter:
      // try x, then z, so he glances off her flank and the walls
      // instead of sticking -- and anywhere the set has floor, he can
      // go: off the pad, across the bays, up to every wall.
      const px=this.hero.position.x,pz=this.hero.position.z;
      const nx=px+direction.x*distance;
      if(this.walkable(nx,pz)&&!this.hitsShip(nx,pz))this.hero.position.x=nx;
      const nz=pz+direction.z*distance;
      if(this.walkable(this.hero.position.x,nz)&&!this.hitsShip(this.hero.position.x,nz))this.hero.position.z=nz;
      // Slide assist (2026-12-22, solid consoles/machinery): pure
      // axis resolve sticks him flat against a wide console when the
      // run direction is straight at it. If he barely moved, try
      // angled steps either side so he slips around the obstruction.
      if(Math.hypot(this.hero.position.x-px,this.hero.position.z-pz)<distance*0.35){
        for(const deg of [35,-35,65,-65]){
          const a=deg*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a);
          const dx=(direction.x*ca-direction.z*sa)*distance,dz=(direction.x*sa+direction.z*ca)*distance;
          if(this.walkable(px+dx,pz+dz)&&!this.hitsShip(px+dx,pz+dz)){
            this.hero.position.x=px+dx;this.hero.position.z=pz+dz;break;
          }
        }
      }
      // Loose ellipse as a leak-catcher, then stand on the probed
      // floor (pad step, deck rolls and all).
      this.hero.position.x=Math.max(WALK.minX,Math.min(WALK.maxX,this.hero.position.x));
      this.hero.position.z=Math.max(WALK.minZ,Math.min(WALK.maxZ,this.hero.position.z));
      this.hero.position.y=this.floorY(this.hero.position.x,this.hero.position.z);
      const angle=Math.atan2(direction.x,direction.z);
      this.hero.rotation.y+=Math.atan2(Math.sin(angle-this.hero.rotation.y),Math.cos(angle-this.hero.rotation.y))*Math.min(1,dt*10);
      // Camera comes around behind him as he runs (Michael,
      // 2026-12-22: see him and the room in third person) -- unless
      // he orbited it himself in the last couple of seconds.
      // Auto-follow yaw removed (Michael 2026-12-22: controls wonky,
      // refer back to how it controlled before). Camera stays where
      // he puts it.
    }
    // Bay doors: part as he approaches, close behind him -- animated,
    // never a tripwire switch (Michael, 2026-12-21). Beyond them the
    // whole Deck 01 is the same connected space (2026-12-22).
    const doorDist=Math.hypot(this.hero.position.x-BAY.seamX,this.hero.position.z-BAY.faceZ);
    const bayTarget=this.deckRooms.has('checkpoint')&&doorDist<BAY.openRadius?1:0;
    if(this.bayAmount!==bayTarget){
      this.bayAmount=Math.max(0,Math.min(1,this.bayAmount+Math.sign(bayTarget-this.bayAmount)*dt*0.55));
      const slide=BAY.slide*this.bayAmount/HANGAR_SCALE;
      if(this.bayLeft)this.bayLeft.position.x=-slide;
      if(this.bayRight)this.bayRight.position.x=slide;
    }
    // Deck doors part as he approaches, close behind him (Michael,
    // 2026-12-22). Open radius 3.6 m: the Checkpoint's west doors sit
    // 7.9 m apart and must never open together (Repair/Cargo overlap
    // behind that wall). A door to a room that failed to load stays
    // shut -- a sealed hatch, never a hole into nothing.
    let doorsMoved=false;
    for(const door of this.deckDoors){
      const d=Math.hypot(this.hero.position.x-door.def.cx,this.hero.position.z-door.def.cz);
      const target=d<3.6&&door.def.rooms.every(r=>this.deckRooms.has(r))?1:0;
      if(door.amount!==target){
        door.amount=Math.max(0,Math.min(1,door.amount+Math.sign(target-door.amount)*dt*0.9));
        this.poseDoor(door);doorsMoved=true;
      }
    }
    // Zone follows the floor under his boots: standable in a
    // neighbour and no longer in the zone room (and not mid-tunnel)
    // means he has crossed. Hangar<->Checkpoint flips at the bay slot.
    const hx=this.hero.position.x,hz=this.hero.position.z;
    if(this.zone==='hangar'&&hz<-24.2&&this.deckRooms.has('checkpoint'))this.zone='checkpoint';
    else if(this.zone==='checkpoint'&&hz>=-24.2&&hangarWalkable(hx,hz))this.zone='hangar';
    else if(this.zone!=='hangar'){
      const zoneRec=this.deckRooms.get(this.zone);
      const inZone=zoneRec?standable(zoneRec.floor,hx-zoneRec.x,hz-zoneRec.z):false;
      const inAnyTunnel=this.deckDoors.some(d=>this.inTunnel(d.def,hx,hz));
      if(!inZone&&!inAnyTunnel){
        for(const door of this.deckDoors){
          if(!door.def.rooms.includes(this.zone))continue;
          const other=door.def.rooms.find(r=>r!==this.zone);
          const rec=other?this.deckRooms.get(other):undefined;
          if(other&&rec&&standable(rec.floor,hx-rec.x,hz-rec.z)){this.zone=other;break;}
        }
      }
    }
    if(doorsMoved||this.zone!==this.lastZone)this.applyVisibility();
    // The Nov-08 Meshy Sentinel's real Running clip while moving; the
    // neutral idle (Round 31 swap above) the moment movement stops.
    this.play(walking?'Running':'Idle');this.mixer.update(dt);this.updateCamera(dt);
    if((this.hudClock+=dt)>.1){this.hudClock=0;this.paint();}
  }
  private updateCamera(dt:number,snap=false):void{
    const width=this.host.root.clientWidth,height=this.host.root.clientHeight;this.camera.aspect=width/Math.max(1,height);
    this.camera.fov=this.firstPerson?46/this.fpZoom:46;
    if(this.firstPerson){
      // Round 41: running to a finger target, the view comes around to
      // face the run -- you're inside him, you look where he goes.
      if(this.target){
        const d=this.target.clone().sub(this.hero.position).setY(0);
        if(d.lengthSq()>.04){
          const ty=Math.atan2(-d.x,d.z);
          const dy=Math.atan2(Math.sin(ty-this.yaw),Math.cos(ty-this.yaw));
          this.yaw+=Math.max(-2.2*dt,Math.min(2.2*dt,dy*Math.min(1,dt*5)));
        }
      }
      const eye=new Vector3(this.hero.position.x,this.hero.position.y+EYE,this.hero.position.z);
      const cp=Math.cos(this.fpPitch);
      this.camera.position.copy(eye);
      this.camera.lookAt(eye.clone().add(new Vector3(-Math.sin(this.yaw)*cp,Math.sin(this.fpPitch),Math.cos(this.yaw)*cp)));
      this.bubble.uBubble.value=0;
    }else{
      // Focus rises as he zooms in so max zoom frames his face, not
      // his crotch (Michael, 2026-12-22; DOT audit same day): 1.05m
      // wide, 1.70m at the ~2m closest zoom.
      const focus=new Vector3(this.hero.position.x,this.hero.position.y+1.05+Math.max(0,1-this.tpZoom)*.81,this.hero.position.z);
      // Room-fit in the Checkpoint annex (Michael, 2026-12-22): same
      // rule as DeckRoomScene -- shorten the orbit until the camera
      // is over the annex floor, pitch lifting toward overhead, so
      // he is visible from above the moment he crosses the bay
      // doors. The open hangar keeps the full orbit.
      // Deck rooms frame tighter and higher than the open hangar
      // (Michael, 2026-12-22: in third person you have to see him
      // AND the room): pitch floor toward overhead, shorter orbit.
      const inDeck=this.zone!=='hangar';
      let radius=TP_RADIUS*this.tpZoom,pitch=this.tpPitch; void inDeck;
      let goal=focus.clone();
      const zoneRec=this.deckRooms.get(this.zone);
      for(let i=0;i<14;i++){
        const horizontal=radius*Math.cos(pitch);
        goal=focus.clone().add(new Vector3(Math.sin(this.yaw)*horizontal,radius*Math.sin(pitch),-Math.cos(this.yaw)*horizontal));
        if(!zoneRec||radius<=2.6)break;
        if(zoneRec.floor.heightAt(goal.x-zoneRec.x,goal.z-zoneRec.z)!==null)break;
        radius*=.82; // shorten only, never raise his pitch (DOT audit)
      }
      // Camera protection (GPT gate): never rest inside the room's
      // solid footprints or outside the shell -- shorten toward the
      // hero until the resting point is clear, then clamp.
      for(let i=0;i<6&&this.hitsShip(goal.x,goal.z);i++)goal.lerp(focus,.3);
      // The set is open-topped and open-fronted (a diorama), so the
      // camera may leave the shell on those sides freely -- the clamp
      // is only a sanity box now, not a room wall.
      goal.x=Math.max(-34,Math.min(44,goal.x));goal.z=Math.max(-98,Math.min(34,goal.z));goal.y=Math.max(.5,goal.y);
      if(snap)this.camera.position.copy(goal);else this.camera.position.lerp(goal,1-Math.exp(-dt*8)); // no snap on room crossing (DOT audit)
      this.lastZone=this.zone;
      this.camera.lookAt(focus);
      this.bubble.uBubble.value=0; // bubble OFF (Michael 2026-12-22: strange bubble around him)
      this.bubble.uHeroPos.value.set(this.hero.position.x,this.hero.position.y+1,this.hero.position.z);
      this.bubble.uCamPos.value.copy(this.camera.position);
    }
    this.camera.updateProjectionMatrix();
  }
  private paint():void{
    this.status.textContent=this.zone!=='hangar'
      ?`DECK 01 · ${DECK_ROOMS[this.zone].label}\n${this.firstPerson?'1ST PERSON':'3RD PERSON'}${this.paused?' · PAUSED':''}`
      :`VENTRAL HANGAR · HERO PAD\nALLEGIANCE ${this.allegiance.toUpperCase()} · ${this.firstPerson?'1ST PERSON':'3RD PERSON'}${this.paused?' · PAUSED':''}`;
    this.hint.textContent=this.firstPerson?'TOUCH FLOOR: RUN THERE · TWO FINGERS: LOOK':'HOLD + DRAG TO RUN · TWO FINGERS: ORBIT + ZOOM';
    if(this.host.save.testSlot)Object.assign(this.ui.dataset,{room:this.zone,bayDoors:this.bayAmount.toFixed(2),deckDoors:this.deckDoors.map(d=>`${d.def.id}:${d.amount.toFixed(2)}`).join(','),position:JSON.stringify(this.hero.position.toArray()),allegiance:this.allegiance,view:this.firstPerson?'fp':'tp',paused:String(this.paused),yaw:this.yaw.toFixed(2),pitch:(this.firstPerson?this.fpPitch:this.tpPitch).toFixed(2),zoom:(this.firstPerson?this.fpZoom:this.tpZoom).toFixed(2),target:this.target?JSON.stringify(this.target.toArray()):'null',waypoint:this.route[0]?JSON.stringify(this.route[0].toArray()):'null',shipbox:this.shipBox?JSON.stringify(this.shipBox):'null'});
  }
  render():void{this.camera.aspect=this.host.root.clientWidth/Math.max(1,this.host.root.clientHeight);this.camera.updateProjectionMatrix();this.host.renderer.render(this.scene,this.camera);if(this.host.save.testSlot)Object.assign(this.ui.dataset,{triangles:String(this.host.renderer.info.render.triangles),calls:String(this.host.renderer.info.render.calls)});}
  dispose():void{this.active=false;this.clearInput();this.lifetime.abort();this.mixer.stopAllAction();this.mixer.uncacheRoot(this.hero);
    if(this.host.borrowed){this.scene.remove(this.host.room.scene);this.scene.remove(this.ship);this.scene.remove(this.hero);for(const rec of this.deckRooms.values())this.scene.remove(rec.group);}
    else disposeObject(this.scene);
    this.ui.remove();}
}
