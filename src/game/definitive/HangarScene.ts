import {AmbientLight,AnimationMixer,Box3,Color,DirectionalLight,Fog,Group,HemisphereLight,Mesh,MeshStandardMaterial,PerspectiveCamera,PointLight,Scene,Vector3,type Texture,type WebGLRenderer} from 'three';
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js';
import type {CampaignSave} from './CampaignSave';
import type {ManagedScene} from './SceneController';
import {disposeObject} from './ModelAssets';
import {SurfaceInput,bindSurfaceButton} from './SurfaceInput';
import {bindFocusPolicy} from './FocusPolicy';
import './surface.css';
interface Host{renderer:WebGLRenderer;environment:Texture;root:HTMLElement;save:CampaignSave;room:GLTF;fighter:GLTF;hero:GLTF}
/** Deck bounds in three.js space (Blender +Y -> -Z): the room is 180 x 360 m. */
const BOUNDS={x:86,z:172};
const EYE=1.68;
/**
 * Shared anchor contract (GPT's HG_* empties from the Blender master,
 * converted Blender (x, y, z) -> three.js (x, z, -y)). Gameplay and the
 * landing cinematic read positions from HERE, never from local constants,
 * so the two can never drift apart.
 */
export const HANGAR_ANCHORS={
  arrivalEntry:{x:0,y:-18,z:144},
  arrivalClear:{x:0,y:3,z:144},
  approach:{x:0,y:12,z:110},
  heroPad:{x:0,y:.5,z:72},
  parkedFighter:{x:0,y:3.4,z:72},
  playerSpawn:{x:0,y:0,z:144},
  playerCamera:{x:0,y:1.7,z:152},
  exitRoute:{x:16,y:.5,z:72},
  booth:{x:-72,y:17,z:72},
} as const;
/** Spawn beside the parked fighter on the hero pad (pad centre z +72),
 * a few metres clear of her starboard wingtip, facing her and the room. */
const SPAWN={x:25,z:72,yaw:Math.PI/2};
/** Deck obstacles (three.js x/z AABBs, hero radius applied at resolve):
 * the parked ship's plan footprint, the four pad machines, the booth's
 * legs (the deck under the raised booth stays walkable to the stairs),
 * and the lift corner towers. Walls are the room bounds above. */
const OBSTACLES:{minX:number;maxX:number;minZ:number;maxZ:number}[]=[
  {minX:-18,maxX:18,minZ:45,maxZ:99},
  ...[-31,31].flatMap(x=>[-104,-40].map(y=>({minX:x-3.4,maxX:x+3.4,minZ:-y-3,maxZ:-y+3}))),
  ...[-82.5,-61.5].flatMap(x=>[65.8,78.2].map(z=>({minX:x-1.1,maxX:x+1.1,minZ:z-1.1,maxZ:z+1.1}))),
  ...[-28,28].flatMap(x=>[118,170].map(z=>({minX:x-3.1,maxX:x+3.1,minZ:z-3.1,maxZ:z+3.1}))),
];
const HERO_RADIUS=.5;
function hitsObstacle(x:number,z:number):boolean{
  return OBSTACLES.some(o=>x>o.minX-HERO_RADIUS&&x<o.maxX+HERO_RADIUS&&z>o.minZ-HERO_RADIUS&&z<o.maxZ+HERO_RADIUS);
}
/** The hero model faces local +Z; -PI/2 turns him to face -X, at the ship.
 * (Camera yaw PI/2 faces -X too -- the two conventions differ by sign.) */
const SPAWN_HEADING=-Math.PI/2;
const ALLEGIANCE_EMISSIVE={red:new Color(1,.05,.01),green:new Color(0,1,0)};
const PAD_GLOW={red:0xffb0a6,green:0xa8ffc0};
/**
 * The ventral hangar set as the game's opening scene (Michael, 2026-12-19):
 * the dressed Blender room, the Neon Starblade parked on the hero pad, and
 * the player on foot beside her. Foundation only -- no quests, combat or
 * campaign writes; GPT's landing cinematic (CINE-01..06) builds on this.
 *
 * Lighting, ship fit and the allegiance flip are ported from the Hangar
 * Walkthrough Space, the reference implementation for this room. Movement
 * uses the shared SurfaceInput; BoardingScene's FP/TP controller is embedded
 * in its quest/combat state and cannot be reused unmodified, so the FP/TP
 * camera lives here with BoardingScene's semantics (hero hidden in FP,
 * 1.68 m eye, trailing TP camera, drag look).
 */
export class HangarScene implements ManagedScene{
  private readonly scene=new Scene();private readonly camera=new PerspectiveCamera(46,1,.1,1200);
  private readonly ui=document.createElement('section');private readonly status=document.createElement('p');private readonly hint=document.createElement('p');
  private readonly allegianceButton=document.createElement('button');private readonly viewButton=document.createElement('button');private readonly resetButton=document.createElement('button');
  private readonly lifetime=new AbortController();private readonly input:SurfaceInput;private readonly hero:Group;private readonly mixer:AnimationMixer;
  private readonly allegianceMats:MeshStandardMaterial[]=[];private readonly padGlow=new PointLight(0xbfd9ff,5000,110,1.8);
  private readonly ship:Group;private readonly shipBaseY:number;
  private active=false;private paused=false;private allegiance:'red'|'green'='red';private firstPerson=false;
  private yaw=SPAWN.yaw;private pitch=-.03;private camYaw=SPAWN.yaw;private camPitch=.06;private age=0;private hudClock=0;private clip='';
  private lookPointer:number|null=null;private lookLast={x:0,y:0};private readonly pointers=new Set<number>();
  constructor(private readonly host:Host){
    this.hero=host.hero.scene;this.mixer=new AnimationMixer(this.hero);
    // Same hero, same scale BoardingScene uses: native Meshy 1.70 m
    // brought to the Sentinel's canonical 1.9304 m.
    this.hero.scale.setScalar(1.9304/1.70);
    this.scene.background=new Color(0x04060a);this.scene.fog=new Fog(0x04060a,260,950);
    this.scene.environment=host.environment;this.scene.environmentIntensity=.7;
    // Walkthrough lighting recipe (v0.2 values). No shadow-casting lights and
    // no castShadow flags on the room: the merged v06 export is 28 meshes,
    // and shadow maps remain the difference between playable and a slideshow
    // on a phone.
    this.scene.add(new HemisphereLight(0xdfeaff,0x2a332a,1.7),new AmbientLight(0x404850,.8));
    const key=new DirectionalLight(0xffffff,1.6);key.position.set(60,90,120);
    const fill=new DirectionalLight(0xbfd0ff,.55);fill.position.set(-50,40,-80);
    this.padGlow.position.set(HANGAR_ANCHORS.heroPad.x,3,HANGAR_ANCHORS.heroPad.z);
    this.scene.add(key,fill,this.padGlow);
    const room=host.room.scene;this.scene.add(room);
    room.traverse(o=>{if(o instanceof Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof MeshStandardMaterial&&(m.name==='ALLEGIANCE'||m.name==='AllegGlowLow')&&!this.allegianceMats.includes(m))this.allegianceMats.push(m);});
    // Park the Starblade exactly as the walkthrough does: measure her,
    // scale the longest axis to 55 m, bow to -Z (the blast doors), belly
    // 3.4 m over the deck at the HG_PARKED_FIGHTER anchor (0, 3.4, 72).
    this.ship=new Group();this.ship.add(host.fighter.scene);
    const raw=new Box3().setFromObject(this.ship).getSize(new Vector3());
    this.ship.scale.setScalar(55/Math.max(raw.x,raw.y,raw.z));this.ship.rotation.y=Math.PI;this.ship.updateMatrixWorld(true);
    const parked=new Box3().setFromObject(this.ship);const centre=parked.getCenter(new Vector3());
    this.ship.position.x+=HANGAR_ANCHORS.parkedFighter.x-centre.x;this.ship.position.z+=HANGAR_ANCHORS.parkedFighter.z-centre.z;this.ship.position.y+=HANGAR_ANCHORS.parkedFighter.y-parked.min.y;
    this.shipBaseY=this.ship.position.y;this.scene.add(this.ship);
    this.hero.position.set(SPAWN.x,0,SPAWN.z);this.hero.rotation.y=SPAWN_HEADING;this.hero.visible=true;this.scene.add(this.hero);
    this.ui.className='surface-ui hangar-ui';this.buildUI();
    this.input=new SurfaceInput(host.renderer.domElement,this.allegianceButton,()=>this.canAct(),{interact:()=>this.flipAllegiance(),pause:()=>this.togglePause(),repair:()=>this.resetToSpawn(),shield:()=>this.toggleView()});
    bindFocusPolicy(this.lifetime.signal,()=>this.input.clear(),this.pause);
    this.bindLook();this.applyAllegiance();this.updateCamera(true);this.paint();
  }
  private buildUI():void{
    this.status.className='surface-status';this.hint.className='surface-hint';
    const top=document.createElement('div');top.className='surface-top';const bottom=document.createElement('div');bottom.className='surface-actions';
    const pause=document.createElement('button');pause.type='button';pause.textContent='PAUSE';bindSurfaceButton(pause,()=>{if(this.active)this.togglePause();},this.lifetime.signal);top.appendChild(pause);
    const action=(b:HTMLButtonElement,label:string,run:()=>void)=>{b.type='button';b.textContent=label;bindSurfaceButton(b,()=>{if(this.active)run();},this.lifetime.signal);bottom.appendChild(b);};
    action(this.resetButton,'PAD',()=>this.resetToSpawn());action(this.viewButton,'1ST PERSON',()=>this.toggleView());action(this.allegianceButton,'ALLEGIANCE: RED',()=>this.flipAllegiance());
    this.ui.append(this.status,this.hint,top,bottom);this.ui.hidden=true;this.host.root.appendChild(this.ui);
  }
  private bindLook():void{
    const canvas=this.host.renderer.domElement,options={signal:this.lifetime.signal};
    canvas.addEventListener('pointerdown',event=>{
      this.pointers.add(event.pointerId);
      // The first touch pointer belongs to SurfaceInput's movement stick;
      // the mouse and any later simultaneous pointer steer the look.
      if(event.pointerType==='mouse'||this.pointers.size>1){this.lookPointer=event.pointerId;this.lookLast={x:event.clientX,y:event.clientY};}
    },options);
    canvas.addEventListener('pointermove',event=>{
      if(event.pointerId!==this.lookPointer||!this.canAct())return;
      const dx=event.clientX-this.lookLast.x,dy=event.clientY-this.lookLast.y;this.lookLast={x:event.clientX,y:event.clientY};
      if(this.firstPerson){this.yaw-=dx*.0026;this.pitch=Math.max(-1.35,Math.min(1.35,this.pitch-dy*.0026));}
      else{this.camYaw-=dx*.0042;this.camPitch=Math.max(-.3,Math.min(1.05,this.camPitch+dy*.0035));}
    },options);
    const release=(event:PointerEvent)=>{this.pointers.delete(event.pointerId);if(event.pointerId===this.lookPointer)this.lookPointer=null;};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release as EventListener,options);
  }
  private canAct():boolean{return this.active&&!this.paused;}
  setActive(value:boolean):void{this.active=value;this.ui.hidden=!value;this.input.setActive(value);window.dispatchEvent(new CustomEvent('coded:music-cue',{detail:{cue:value?'warship_home':'silence'}}));}
  private readonly pause=():void=>{if(this.active){this.paused=true;this.input.clear();this.paint();}};
  private togglePause():void{if(!this.active)return;this.paused=!this.paused;this.input.clear();this.paint();}
  private flipAllegiance():void{if(!this.canAct())return;this.allegiance=this.allegiance==='red'?'green':'red';this.applyAllegiance();this.paint();}
  private applyAllegiance():void{
    const emissive=ALLEGIANCE_EMISSIVE[this.allegiance];
    for(const m of this.allegianceMats){m.emissive.copy(emissive);if(m.emissiveIntensity<1)m.emissiveIntensity=1.6;}
    this.padGlow.color.set(PAD_GLOW[this.allegiance]);
    this.allegianceButton.textContent=`ALLEGIANCE: ${this.allegiance.toUpperCase()}`;
  }
  private toggleView():void{
    if(!this.canAct())return;this.firstPerson=!this.firstPerson;
    if(this.firstPerson){this.yaw=this.camYaw;this.pitch=-.03;}
    else{this.camYaw=this.yaw;this.camPitch=.06;}
    this.hero.visible=!this.firstPerson;this.viewButton.textContent=this.firstPerson?'3RD PERSON':'1ST PERSON';this.updateCamera(true);this.paint();
  }
  private resetToSpawn():void{if(!this.canAct())return;this.hero.position.set(SPAWN.x,0,SPAWN.z);this.yaw=SPAWN.yaw;this.camYaw=SPAWN.yaw;this.pitch=-.03;this.camPitch=.06;this.hero.rotation.y=SPAWN_HEADING;this.updateCamera(true);this.paint();}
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
    this.age+=dt;this.ship.position.y=this.shipBaseY+Math.sin(this.age*.7)*.35;
    const move=this.input.move,moving=Math.hypot(move.x,move.y)>.1,heading=this.firstPerson?this.yaw:this.camYaw;
    if(moving){
      const sin=Math.sin(heading),cos=Math.cos(heading);
      const mx=-sin*-move.y+cos*move.x,mz=-cos*-move.y-sin*move.x,speed=5.5;
      // Axis-separated slide: try x, then z, so the hero glances off
      // obstacles instead of sticking to them.
      const nx=Math.max(-BOUNDS.x,Math.min(BOUNDS.x,this.hero.position.x+mx*speed*dt));
      if(!hitsObstacle(nx,this.hero.position.z))this.hero.position.x=nx;
      const nz=Math.max(-BOUNDS.z,Math.min(BOUNDS.z,this.hero.position.z+mz*speed*dt));
      if(!hitsObstacle(this.hero.position.x,nz))this.hero.position.z=nz;
      const target=Math.atan2(mx,mz);let delta=(target-this.hero.rotation.y)%(Math.PI*2);
      if(delta>Math.PI)delta-=Math.PI*2;if(delta<-Math.PI)delta+=Math.PI*2;
      this.hero.rotation.y+=delta*Math.min(1,dt*11);
    }
    this.play(moving?'Running':'Idle');this.mixer.update(dt);this.updateCamera();
    if((this.hudClock+=dt)>.1){this.hudClock=0;this.paint();}
  }
  private updateCamera(snap=false):void{
    const width=this.host.root.clientWidth,height=this.host.root.clientHeight;this.camera.aspect=width/Math.max(1,height);
    if(this.firstPerson){
      this.camera.position.set(this.hero.position.x,EYE,this.hero.position.z);
      this.camera.rotation.order='YXZ';this.camera.rotation.set(this.pitch,this.yaw,0);
    }else{
      const hd=6*Math.cos(this.camPitch*.65);
      const goal=new Vector3(this.hero.position.x+Math.sin(this.camYaw)*hd,Math.max(.7,2.5+5.2*Math.sin(this.camPitch)),this.hero.position.z+Math.cos(this.camYaw)*hd);
      if(snap)this.camera.position.copy(goal);else this.camera.position.lerp(goal,.35);
      this.camera.lookAt(this.hero.position.x,1.45,this.hero.position.z);
    }
    this.camera.updateProjectionMatrix();
  }
  private paint():void{
    this.status.textContent=`VENTRAL HANGAR · HERO PAD\nALLEGIANCE ${this.allegiance.toUpperCase()} · ${this.firstPerson?'1ST PERSON':'3RD PERSON'}${this.paused?' · PAUSED':''}`;
    this.hint.textContent=this.firstPerson?'Drag to look. WASD or the touch stick walks.':'Drag to orbit. WASD or the touch stick walks.';
    if(this.host.save.testSlot)Object.assign(this.ui.dataset,{position:JSON.stringify(this.hero.position.toArray()),allegiance:this.allegiance,view:this.firstPerson?'fp':'tp',paused:String(this.paused)});
  }
  render():void{this.camera.aspect=this.host.root.clientWidth/Math.max(1,this.host.root.clientHeight);this.camera.updateProjectionMatrix();this.host.renderer.render(this.scene,this.camera);if(this.host.save.testSlot)Object.assign(this.ui.dataset,{triangles:String(this.host.renderer.info.render.triangles),calls:String(this.host.renderer.info.render.calls)});}
  dispose():void{this.active=false;this.input.dispose();this.lifetime.abort();this.mixer.stopAllAction();this.mixer.uncacheRoot(this.hero);disposeObject(this.scene);this.ui.remove();}
}
