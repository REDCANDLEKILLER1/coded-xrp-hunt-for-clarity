import {AmbientLight,AnimationMixer,Color,DirectionalLight,Fog,Group,HemisphereLight,Mesh,MeshStandardMaterial,PerspectiveCamera,Plane,PointLight,Raycaster,Scene,Vector2,Vector3,type Texture,type WebGLRenderer} from 'three';
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js';
import type {CampaignSave} from './CampaignSave';
import type {ManagedScene} from './SceneController';
import {disposeObject} from './ModelAssets';
import {bindSurfaceButton} from './SurfaceInput';
import {bindFocusPolicy} from './FocusPolicy';
import {ensureNeutralXRPManIdle} from './CharacterNeutralIdle';
import {DeckFloor,doorTrigger,entrySpawn,standable,type DeckFloorData,type DeckRoomDef} from './DeckRooms';
import './surface.css';

interface Host{
  renderer:WebGLRenderer;environment:Texture;root:HTMLElement;save:CampaignSave;
  room:GLTF;hero:GLTF;def:DeckRoomDef;floor:DeckFloorData;entryDoorId:string;
  /** True when room+hero come from the Deck 01 preload cache: the
   * cache owns them for the session, so dispose detaches instead of
   * destroying (Michael's whole-level preload, 2026-12-21). */
  borrowed?:boolean;
  /** Returns true when the door actually starts a transition (a door
   * whose target room does not exist yet stays shut and unlatched). */
  onDoor:(doorId:string)=>boolean;
}
const EYE=1.68;
const HERO_RADIUS=.5;
/** A probed cell is standable when it has floor no higher than this
 * above the room datum: thresholds and low platforms yes, consoles
 * and machinery no. (The hangar pad at 0.6 m set the precedent.) */
const MAX_STAND=0.62;
const TP_PITCH_DEFAULT=Math.atan2(5.4,8.3),TP_PITCH_MIN=.1,TP_PITCH_MAX=1.35,TP_RADIUS=Math.hypot(8.3,5.4);

/**
 * One Deck 01 room as a walkable scene (Remy, 2026-12-20): Michael's
 * Meshy room exactly as generated -- no built walls, no added
 * geometry. Movement is HangarScene's HGR-CTRL-01 walkthrough port
 * (floor-target touch, WASD, pinch/wheel zoom, two-finger orbit, FP
 * turn scheme) driven by the room's own probed floor heightfield.
 * Stepping into a live door anchor calls host.onDoor; the runtime
 * fades to black and swaps the room (Michael's transition design).
 */
export class DeckRoomScene implements ManagedScene{
  private readonly scene=new Scene();private readonly camera=new PerspectiveCamera(46,1,.1,1200);
  private readonly ui=document.createElement('section');private readonly status=document.createElement('p');private readonly hint=document.createElement('p');
  private readonly viewButton=document.createElement('button');private readonly resetButton=document.createElement('button');
  private readonly lifetime=new AbortController();private readonly hero:Group;private readonly mixer:AnimationMixer;
  private readonly floor:DeckFloor;private readonly spawn:{x:number;z:number;heading:number;camYaw:number};
  private readonly triggers=new Map<string,{x:number;z:number}>();
  private readonly ray=new Raycaster();private readonly ground=new Plane(new Vector3(0,1,0),0);
  private active=false;private paused=false;private firstPerson=false;private doorFired=false;
  private yaw:number;private fpPitch=0;private tpPitch=TP_PITCH_DEFAULT;private tpZoom=1;private fpZoom=1;private age=0;private hudClock=0;private clip='';
  private readonly keys=new Set<string>();private target:Vector3|null=null;
  private readonly touches=new Map<number,Vector2>();private movePointer:number|null=null;private cameraPointer:number|null=null;private pinch:number|null=null;
  constructor(private readonly host:Host){
    this.hero=host.hero.scene;this.mixer=new AnimationMixer(this.hero);
    this.hero.scale.setScalar(1.9304/1.70);
    ensureNeutralXRPManIdle(host.hero);
    this.floor=new DeckFloor(host.floor,host.def.yaw);
    this.spawn=entrySpawn(this.floor,host.def,host.entryDoorId);
    for(const door of host.def.doors)if(door.to)this.triggers.set(door.id,doorTrigger(this.floor,door));
    this.yaw=this.spawn.camYaw;
    this.scene.background=new Color(0x04060a);this.scene.fog=new Fog(0x04060a,70,230);
    this.scene.environment=host.environment;this.scene.environmentIntensity=.35;
    // Same low, warm movie-set recipe as the hangar: the Meshy sets
    // are baked dark and bright light washes them to chalk.
    this.scene.add(new HemisphereLight(0xdfeaff,0x2a332a,.55),new AmbientLight(0x404850,.22));
    const key=new DirectionalLight(0xfff2e0,1.15);key.position.set(24,36,44);
    const fill=new DirectionalLight(0xbfd0ff,.3);fill.position.set(-20,16,-30);
    const glow=new PointLight(0xbfd9ff,500,40,1.8);glow.position.set(0,4,0);
    this.scene.add(key,fill,glow);
    const room=host.room.scene;room.scale.setScalar(10);room.rotation.y=host.def.yaw;this.scene.add(room);
    const sy=this.floor.heightAt(this.spawn.x,this.spawn.z)??0;
    this.hero.position.set(this.spawn.x,sy,this.spawn.z);this.hero.rotation.y=this.spawn.heading;this.hero.visible=true;this.scene.add(this.hero);
    this.ui.className='surface-ui hangar-ui';this.buildUI();
    bindFocusPolicy(this.lifetime.signal,()=>this.clearInput(),this.pause);
    this.bindInput();this.updateCamera(0,true);this.paint();
  }
  /** Standable here? Probed floor under a boot-radius cross, none of
   * it higher than a step he can take. */
  private walkable(x:number,z:number):boolean{return standable(this.floor,x,z);}
  private floorY(x:number,z:number):number{return this.floor.heightAt(x,z)??this.hero.position.y;}
  private buildUI():void{
    this.status.className='surface-status';this.hint.className='surface-hint';
    const top=document.createElement('div');top.className='surface-top';const bottom=document.createElement('div');bottom.className='surface-actions';
    const pause=document.createElement('button');pause.type='button';pause.textContent='PAUSE';bindSurfaceButton(pause,()=>{if(this.active)this.togglePause();},this.lifetime.signal);top.appendChild(pause);
    const action=(b:HTMLButtonElement,label:string,run:()=>void)=>{b.type='button';b.textContent=label;bindSurfaceButton(b,()=>{if(this.active)run();},this.lifetime.signal);bottom.appendChild(b);};
    action(this.resetButton,'ENTRY',()=>this.resetToSpawn());action(this.viewButton,'1ST PERSON',()=>this.toggleView());
    this.ui.append(this.status,this.hint,top,bottom);this.ui.hidden=true;this.host.root.appendChild(this.ui);
  }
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
        const d=this.ray.ray.direction,flat=new Vector3(d.x,0,d.z);
        if(flat.lengthSq()>.05)this.target=this.hero.position.clone().addScaledVector(flat.normalize(),20).setY(0);
      }
      if(this.host.save.testSlot)this.ui.dataset.pick=hit?`hit ${hit.x.toFixed(1)},${hit.z.toFixed(1)}`:(this.target?'fallback':'none');
      if(this.target)this.clampTarget(this.target);
    };
    canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
    canvas.addEventListener('pointerdown',e=>{
      if(!this.canAct())return;
      if(e.button===2){this.cameraPointer=e.pointerId;canvas.setPointerCapture(e.pointerId);e.preventDefault();return;}
      if(e.button!==0&&e.pointerType==='mouse')return;
      this.touches.set(e.pointerId,new Vector2(e.clientX,e.clientY));
      if(this.touches.size===1){this.movePointer=e.pointerId;pick(e);}
      else{this.target=null;this.movePointer=null;this.pinch=this.fingerDistance();}
      canvas.setPointerCapture(e.pointerId);e.preventDefault();
    },{signal});
    canvas.addEventListener('pointermove',e=>{
      if(!this.canAct())return;
      if(this.cameraPointer===e.pointerId){
        this.yaw+=(this.firstPerson?1:-1)*e.movementX*.008;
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
          if(this.firstPerson)this.fpZoom=Math.max(1,Math.min(3,this.fpZoom*distance/this.pinch));
          else this.tpZoom=Math.max(.55,Math.min(2.15,this.tpZoom*this.pinch/distance));
        }
        this.pinch=distance;
        this.yaw+=(this.firstPerson?1:-1)*(e.clientX-previous.x)*.006;
        if(this.firstPerson)this.fpPitch=Math.max(-1,Math.min(1,this.fpPitch-(e.clientY-previous.y)*.005));
        else this.tpPitch=Math.max(TP_PITCH_MIN,Math.min(TP_PITCH_MAX,this.tpPitch-(e.clientY-previous.y)*.005));
      }else if(this.movePointer===e.pointerId)pick(e);
      e.preventDefault();
    },{signal});
    const stop=(e:PointerEvent)=>{
      if(this.cameraPointer===e.pointerId)this.cameraPointer=null;
      if(e.type==='lostpointercapture')return;
      this.touches.delete(e.pointerId);
      if(this.movePointer===e.pointerId)this.movePointer=null;
      if(this.touches.size<2)this.pinch=null;
      if(this.touches.size!==1||this.movePointer===null)this.target=null;
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(type,stop,{signal});
    canvas.addEventListener('wheel',e=>{if(!this.canAct())return;
      if(this.firstPerson)this.fpZoom=Math.max(1,Math.min(3,this.fpZoom*Math.exp(-e.deltaY*.0015)));
      else this.tpZoom=Math.max(.55,Math.min(2.15,this.tpZoom*Math.exp(e.deltaY*.0015)));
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
  private clampTarget(t:Vector3):void{
    const hx=this.hero.position.x,hz=this.hero.position.z;
    let lx=hx,lz=hz;
    for(let i=1;i<=24;i++){
      const f=i/24,x=hx+(t.x-hx)*f,z=hz+(t.z-hz)*f;
      if(this.walkable(x,z)){lx=x;lz=z;}else break;
    }
    t.set(lx,0,lz);
  }
  private clearInput():void{
    this.target=null;this.movePointer=null;this.cameraPointer=null;
    this.touches.clear();this.pinch=null;this.keys.clear();
  }
  private canAct():boolean{return this.active&&!this.paused;}
  setActive(value:boolean):void{this.active=value;this.ui.hidden=!value;
    // Same cue as the hangar: the music plays through the whole ship
    // (Michael, 2026-12-21). Re-cueing the playing track is a no-op in
    // MusicDirector, so room swaps never restart it.
    window.dispatchEvent(new CustomEvent('coded:music-cue',{detail:{cue:value?'warship_home':'silence'}}));}
  private readonly pause=():void=>{if(this.active){this.paused=true;this.clearInput();this.paint();}};
  private togglePause():void{if(!this.active)return;this.paused=!this.paused;this.clearInput();this.paint();}
  private toggleView():void{
    if(!this.canAct())return;this.firstPerson=!this.firstPerson;
    this.clearInput();
    this.hero.visible=!this.firstPerson;this.viewButton.textContent=this.firstPerson?'3RD PERSON':'1ST PERSON';this.updateCamera(0,true);this.paint();
  }
  private resetToSpawn():void{if(!this.canAct())return;this.clearInput();this.hero.position.set(this.spawn.x,this.floorY(this.spawn.x,this.spawn.z),this.spawn.z);this.yaw=this.spawn.camYaw;this.fpPitch=0;this.tpPitch=TP_PITCH_DEFAULT;this.tpZoom=1;this.fpZoom=1;this.hero.rotation.y=this.spawn.heading;this.updateCamera(0,true);this.paint();}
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
    if(this.paused){this.paint();return;}
    this.age+=dt;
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
    const speed=this.firstPerson?(this.target?5.5:(fpRun?7.6:4.2)):4.2;
    if(this.target&&this.hero.position.distanceTo(this.target)<.35)this.target=null;
    const goal=this.target;
    const toward=goal?goal.clone().sub(this.hero.position).setY(0):keyboard;
    const walking=toward.lengthSq()>.0001;
    if(walking){
      const direction=toward.clone().normalize();
      const distance=Math.min(dt*speed,goal?this.hero.position.distanceTo(goal):Infinity);
      const px=this.hero.position.x,pz=this.hero.position.z;
      const nx=px+direction.x*distance;
      if(this.walkable(nx,pz))this.hero.position.x=nx;
      const nz=pz+direction.z*distance;
      if(this.walkable(this.hero.position.x,nz))this.hero.position.z=nz;
      this.hero.position.y=this.floorY(this.hero.position.x,this.hero.position.z);
      const angle=Math.atan2(direction.x,direction.z);
      this.hero.rotation.y+=Math.atan2(Math.sin(angle-this.hero.rotation.y),Math.cos(angle-this.hero.rotation.y))*Math.min(1,dt*10);
    }
    // Door anchors: stepping into a live door fires the transition
    // once; the runtime fades and swaps the room under the black.
    if(!this.doorFired){
      for(const door of this.host.def.doors){
        if(!door.to)continue;
        const t=this.triggers.get(door.id);if(!t)continue;
        const dx=this.hero.position.x-t.x,dz=this.hero.position.z-t.z;
        if(dx*dx+dz*dz<1.1&&this.host.onDoor(door.id)){this.doorFired=true;break;}
      }
    }
    this.play(walking?'Running':'Idle');this.mixer.update(dt);this.updateCamera(dt);
    if((this.hudClock+=dt)>.1){this.hudClock=0;this.paint();}
  }
  private updateCamera(dt:number,snap=false):void{
    const width=this.host.root.clientWidth,height=this.host.root.clientHeight;this.camera.aspect=width/Math.max(1,height);
    this.camera.fov=this.firstPerson?46/this.fpZoom:46;
    if(this.firstPerson){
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
    }else{
      const focus=new Vector3(this.hero.position.x,this.hero.position.y+1.05,this.hero.position.z);
      // Room-fit camera (Michael, 2026-12-22): the full 9.9 m orbit
      // puts the camera behind the wall he just came through, so he
      // enters a room he cannot see himself in. Shorten the orbit
      // until the camera is over the room's own floor and lift the
      // pitch toward overhead as it closes in -- he is always in
      // frame, from above, the moment he crosses a threshold.
      let radius=TP_RADIUS*this.tpZoom,pitch=this.tpPitch;
      let goal=focus.clone();
      for(let i=0;i<14;i++){
        const horizontal=radius*Math.cos(pitch);
        goal=focus.clone().add(new Vector3(Math.sin(this.yaw)*horizontal,radius*Math.sin(pitch),-Math.cos(this.yaw)*horizontal));
        if(radius<=2.6||this.floor.heightAt(goal.x,goal.z)!==null)break;
        radius*=.82;pitch=Math.min(1.08,pitch+.09);
      }
      goal.y=Math.max(.5,goal.y);
      if(snap)this.camera.position.copy(goal);else this.camera.position.lerp(goal,1-Math.exp(-dt*8));
      this.camera.lookAt(focus);
    }
    this.camera.updateProjectionMatrix();
  }
  private paint():void{
    this.status.textContent=`DECK 01 · ${this.host.def.label}\n${this.firstPerson?'1ST PERSON':'3RD PERSON'}${this.paused?' · PAUSED':''}`;
    this.hint.textContent=this.firstPerson?'TOUCH THE FLOOR: RUN THERE · TWO FINGERS: LOOK · PINCH: ZOOM':'HOLD + DRAG TO RUN · TWO FINGERS TO ORBIT / ZOOM';
    if(this.host.save.testSlot)Object.assign(this.ui.dataset,{room:this.host.def.id,position:JSON.stringify(this.hero.position.toArray()),view:this.firstPerson?'fp':'tp',paused:String(this.paused),target:this.target?JSON.stringify(this.target.toArray()):'null'});
  }
  render():void{this.camera.aspect=this.host.root.clientWidth/Math.max(1,this.host.root.clientHeight);this.camera.updateProjectionMatrix();this.host.renderer.render(this.scene,this.camera);if(this.host.save.testSlot)Object.assign(this.ui.dataset,{triangles:String(this.host.renderer.info.render.triangles),calls:String(this.host.renderer.info.render.calls)});}
  dispose():void{this.active=false;this.clearInput();this.lifetime.abort();this.mixer.stopAllAction();this.mixer.uncacheRoot(this.hero);
    if(this.host.borrowed){this.scene.remove(this.host.room.scene);this.scene.remove(this.hero);}
    else disposeObject(this.scene);
    this.ui.remove();}
}
