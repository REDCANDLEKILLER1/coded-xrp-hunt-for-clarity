import { assetUrl } from '../core/assetPath';
import { AmbientLight, BoxGeometry, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Points, PointsMaterial, Scene, Texture, WebGLRenderer } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { CampaignSave } from './CampaignSave';
import type { ManagedScene } from './SceneController';
import { disposeObject } from './ModelAssets';
import { LANDING_DURATION, landingPose, dockFighter, BEHEMOTH_SCALE, BEHEMOTH_OFFSET_Z, BAY_DOOR, bayDoorOpen } from './LandingPlan';
import {bindFocusPolicy} from './FocusPolicy';

interface Host {renderer:WebGLRenderer;environment:Texture;root:HTMLElement;save:CampaignSave;warship:GLTF;fighter:GLTF;legacyWarship?:boolean;onDock:()=>void}

/** Guided recovery keeps the same fighter and real bay coordinates into boarding. */
export class LandingScene implements ManagedScene {
  private readonly scene=new Scene();
  private readonly camera=new PerspectiveCamera(48,1,.1,2000);
  private readonly ui=document.createElement('section');
  private readonly text=document.createElement('p');
  private readonly button=document.createElement('button');
  private readonly lifetime=new AbortController();
  private readonly bayDoor=new Group();
  private readonly doorLeaves:Mesh[]=[];
  private readonly doorClosedX:number[]=[];
  private readonly heads=document.createElement('div');
  private spokeXrpman=false;
  private spokeRck=false;
  private active=false;
  private paused=true;
  private elapsed=0;
  private finishing=false;
  constructor(private readonly host:Host){
    this.paused=host.save.testSlot;
    this.scene.background=new Color(0x02060c);this.scene.environment=host.environment;this.scene.environmentIntensity=.4;
    // Round 35: the Meshy Behemoth is true Meshy metres; scale her to the
    // measured landing pose and shift the ventral bay over the dock point.
    // The legacy stand-in was built for the pose, so it flies as-is with no
    // door (its bay is already open).
    if(!host.legacyWarship){
      host.warship.scene.scale.setScalar(BEHEMOTH_SCALE);
      host.warship.scene.position.set(0,0,BEHEMOTH_OFFSET_Z);
    }
    this.scene.add(host.warship.scene,host.fighter.scene,new AmbientLight(0x6c89a3,.7));
    // Ventral bay door: two leaves over the measured mouth, shut during the
    // fight, parting as the scout nears. Child of the warship scene, so the
    // measurements are ship-local true metres (pre-scale).
    if(!host.legacyWarship){
      const hull=new MeshStandardMaterial({color:0x141a20,metalness:.7,roughness:.5});
      const seam=new MeshBasicMaterial({color:0xff2a18,toneMapped:false});
      for(const side of [-1,1]){
        const leaf=new Mesh(new BoxGeometry(BAY_DOOR.width/2,1.5,BAY_DOOR.length),hull);
        const strip=new Mesh(new BoxGeometry(.18,.25,BAY_DOOR.length),seam);
        strip.position.set(-side*(BAY_DOOR.width/4-.1),-.8,0);
        leaf.add(strip);
        const closedX=side*BAY_DOOR.width/4;
        leaf.position.set(closedX,BAY_DOOR.y,BAY_DOOR.centerZ);
        this.doorLeaves.push(leaf);this.doorClosedX.push(closedX);this.bayDoor.add(leaf);
      }
      host.warship.scene.add(this.bayDoor);
    }
    const earthLight=new DirectionalLight(0xb0d1ff,3.5);earthLight.position.set(-50,-90,50);this.scene.add(earthLight);
    const rim=new DirectionalLight(0xff5635,2);rim.position.set(60,30,-50);this.scene.add(rim);
    host.fighter.scene.traverse(o=>{if(o instanceof Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.name.startsWith('Liquidity'))m.toneMapped=false;});
    const stars=[];let seed=902;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<600;i++){const z=random()*2-1,a=random()*Math.PI*2,r=600;stars.push(r*Math.sqrt(1-z*z)*Math.cos(a),r*z,r*Math.sqrt(1-z*z)*Math.sin(a));}
    const geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute(stars,3));
    this.scene.add(new Points(geometry,new PointsMaterial({color:0xd4e4ff,size:1.1,sizeAttenuation:true})));
    // Round 36 (Michael 2026-12-11): no recovery platform under the scout —
    // she flies in on her own power and the bay doors seal the hole behind her.
    this.ui.className='landing-ui';const heading=document.createElement('strong');heading.textContent='REGULATORY WARSHIP · RECOVERY BAY';
    this.button.type='button';this.button.addEventListener('click',()=>{if(!this.active||this.finishing)return;this.paused=!this.paused;this.paint();},{signal:this.lifetime.signal});
    // Round 36 (Michael 2026-12-11): once the approach begins, ALL the
    // writing leaves the screen — the panel fades out and stays out. If a
    // focus loss pauses the scene mid-flight, a tap anywhere resumes it;
    // no words needed.
    host.root.addEventListener('click',event=>{if(this.active&&this.paused&&this.elapsed>0&&!this.finishing&&!(event.target as HTMLElement).closest('button')){this.paused=false;this.paint();}},{signal:this.lifetime.signal});
    this.ui.append(heading,this.text,this.button);host.root.appendChild(this.ui);
    // Round 36 dialogue staging (Michael 2026-12-11): the heads are their
    // own layer, separate from the animation and the audio — two faces in
    // the corner that pop up only AFTER the bay doors seal. No text.
    this.heads.className='landing-heads';this.heads.hidden=true;
    for(const src of [assetUrl('/assets/avatars/xrpman.jpg'),assetUrl('/assets/avatars/rck.png')]){const img=document.createElement('img');img.src=src;img.alt='';this.heads.appendChild(img);}
    host.root.appendChild(this.heads);
    bindFocusPolicy(this.lifetime.signal,()=>{},this.pause);
    this.applyPose();this.paint();
  }
  private readonly pause=():void=>{if(this.active){this.paused=true;this.paint();}};
  setActive(value:boolean):void{this.active=value;this.ui.hidden=!value;window.dispatchEvent(new CustomEvent('coded:music-cue',{detail:{cue:value?'warship_disabled':'silence'}}));}
  private paint():void{
    this.ui.classList.toggle('is-begun',this.elapsed>0);
    this.heads.hidden=this.elapsed<17.5;
    this.button.textContent=this.paused?(this.elapsed===0?'BEGIN APPROACH':'RESUME'):'PAUSE';
    this.text.textContent=this.elapsed<10?'The capital ship is disabled. Your fighter approaches its ventral recovery bay.':this.elapsed<14?'The bay doors part. Your fighter rises into the ship.':'Bay doors sealed. XRPMan is aboard.';
    if(this.host.save.testSlot){this.ui.dataset.seconds=this.elapsed.toFixed(3);this.ui.dataset.stage=landingPose(this.elapsed).stage;this.ui.dataset.fighter=this.host.save.snapshot.fighterShipKey;this.ui.dataset.paused=String(this.paused);this.ui.dataset.door=(this.doorLeaves.length?bayDoorOpen(this.elapsed):1).toFixed(3);this.ui.dataset.heads=String(!this.heads.hidden);this.ui.dataset.spoke=`${this.spokeXrpman?'x':''}${this.spokeRck?'r':''}`;}
  }
  private applyPose():void{
    const pose=landingPose(this.elapsed,this.host.root.clientWidth/Math.max(1,this.host.root.clientHeight));this.host.fighter.scene.position.copy(pose.fighter);
    this.camera.position.copy(pose.camera);this.camera.lookAt(pose.target);
    const open=bayDoorOpen(this.elapsed);
    for(let i=0;i<this.doorLeaves.length;i++){
      const side=this.doorClosedX[i]<0?-1:1;
      this.doorLeaves[i].position.x=this.doorClosedX[i]+side*(BAY_DOOR.width/2)*open;
    }
  }
  update(dt:number):void{
    if(!this.active||this.paused||this.finishing)return;
    this.elapsed=Math.min(LANDING_DURATION,this.elapsed+dt);this.applyPose();this.paint();
    // The two lines are audio only — nothing pops up while she flies.
    // XRPMan as she crosses the mouth; RCK answers as the doors begin
    // to close. The VoiceDirector plays the pre-generated clips (Harry
    // for XRPMan, Hades CB for RCK) and stays silent until they exist.
    if(!this.spokeXrpman&&this.elapsed>=10.6){this.spokeXrpman=true;window.dispatchEvent(new CustomEvent('coded:voice-line',{detail:{speaker:'xrpman',text:"Okay, I'm going in. I'm entering the ship.",cut:false}}));}
    if(!this.spokeRck&&this.elapsed>=13.4){this.spokeRck=true;window.dispatchEvent(new CustomEvent('coded:voice-line',{detail:{speaker:'wingman',text:"Okay, I'll guard the perimeter.",cut:false}}));}
    if(this.elapsed<LANDING_DURATION)return;
    const result=dockFighter(this.host.save);
    if(!result.ok){this.paused=true;this.paint();this.text.textContent='Docking is safe, but the checkpoint could not be saved. Resume to retry.';return;}
    this.finishing=true;this.host.onDock();
  }
  render():void{this.camera.aspect=this.host.root.clientWidth/Math.max(1,this.host.root.clientHeight);this.camera.fov=this.camera.aspect<1?67:48;this.camera.updateProjectionMatrix();this.applyPose();this.host.renderer.render(this.scene,this.camera);}
  dispose():void{this.active=false;this.lifetime.abort();this.ui.remove();this.heads.remove();disposeObject(this.scene);}
}
