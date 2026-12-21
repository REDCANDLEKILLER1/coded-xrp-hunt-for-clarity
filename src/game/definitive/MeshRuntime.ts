import { isGameMenuOpen } from '../ui/GameMenu';
import { ACESFilmicToneMapping, AmbientLight, AnimationMixer, Box3, Color, DirectionalLight, GridHelper, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PointLight, Scene, SphereGeometry, SRGBColorSpace, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, PMREMGenerator, PCFSoftShadowMap } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { disposeObject, loadModel, loadModels } from './ModelAssets';
import { loadAssetCatalog } from '../core/AssetCatalog';
import { SceneController, type ManagedScene } from './SceneController';
import { BoardingScene } from './BoardingScene';
import {CivicScene} from './CivicScene';
import {DistrictConnectorScene} from './DistrictConnectorScene';
import { LandingScene } from './LandingScene';
import {loadSpaceBackdrop,disposeSpaceBackdrop} from './SpaceBackdrop';
import { SpaceScene } from './SpaceScene';
import {MarsSurfaceScene} from './MarsSurfaceScene';
import {beginMarsRelief} from './MarsRelief';
import {MarsExcavationScene} from './MarsExcavationScene';
import {beginMarsExcavation,excavationCheckpoint,returnMarsRelief} from './MarsExcavation';
import type {GroundPosition} from './MarginWarden';
import {spaceModels,startTransit,fogVoyageCheckpoint,beginFogVoyage,bullionVoyageCheckpoint,beginBullionVoyage} from './SpaceProgress';
import {BullionReachScene} from './BullionReachScene';
import {beginBullionLanding} from './BullionLanding';
import {FogMoonScene} from './FogMoonScene';
import {HangarScene} from './HangarScene';
import {DeckRoomScene} from './DeckRoomScene';
import {DECK_ROOMS,type DeckFloorData} from './DeckRooms';
import {beginFogLanding} from './FogMoon';
import {initialSpaceCheckpoint} from './SpaceCheckpoint';
import {beginRevisit,revisitCheckpoint} from './RevisitTravel';
import type {RevisitWorld} from './CampaignNavigation';
import { fighterModel, landingFighterModel, LANDING_WARSHIP } from './LandingPlan';
import { BoardingQuest } from './BoardingQuest';
import { VESSEL_EMPTY } from './BoardingLayout';
import type { CampaignSave } from './CampaignSave';
import {applyGraphicsQuality,GRAPHICS_QUALITY_KEY,type GraphicsQuality} from './GraphicsQuality';

export const WARSHIP_ATTACHMENTS = ['Ship_Origin', 'Muzzle_FL', 'Muzzle_FR', 'Muzzle_L', 'Muzzle_R', 'Engine_L', 'Engine_R', 'Camera_Chase', 'Camera_Cockpit_Forward'] as const;

/** A single renderer/context survives scene changes inside the definitive 3D runtime. */
export class MeshRuntime {
  private readonly root = document.createElement('section');
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  private readonly controller = new SceneController();
  private readonly hud = document.createElement('div');
  private readonly status = document.createElement('p');
  private readonly controls = document.createElement('div');
  private readonly qualityButton=document.createElement('button');
  private quality:GraphicsQuality='full';
  /** Whole-ship preload cache (Michael, 2026-12-21): the hangar set,
   * the hero and every Deck 01 room stay resident for the session so
   * door transitions never wait on a load. Scenes borrow these assets
   * (dispose detaches); only runtime dispose destroys them. Deck 02
   * loads later, when it exists. */
  private shipCache:{room:GLTF;fighter:GLTF}|null=null;
  private heroCache:GLTF|null=null;
  private heroPending:Promise<GLTF>|null=null;
  private deckCache=new Map<string,{room:GLTF;floor:DeckFloorData}>();
  private deckPending=new Map<string,Promise<{room:GLTF;floor:DeckFloorData}|null>>();
  private deckFailedAt=new Map<string,number>();
  private deckPreloadStarted=false;
  private preloadChip:HTMLDivElement|null=null;
  private frameId = 0;
  private previousTime = 0;
  private readonly environment;

  constructor(parent: HTMLElement) {
    this.root.className = 'mesh-runtime';
    this.root.hidden = true;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled=true; this.renderer.shadowMap.type=PCFSoftShadowMap;
    try{if(localStorage.getItem(GRAPHICS_QUALITY_KEY)==='low')this.quality='low';}catch{/* A display preference must not block play. */}
    this.qualityButton.type='button';this.qualityButton.className='mesh-quality';this.qualityButton.title='Low detail reduces shadows and pixel density for smoother play';
    this.qualityButton.addEventListener('click',()=>{this.quality=this.quality==='full'?'low':'full';try{localStorage.setItem(GRAPHICS_QUALITY_KEY,this.quality);}catch{/* Session preference remains usable. */}this.applyQuality();this.resize();});this.applyQuality();
    const generator = new PMREMGenerator(this.renderer);
    const studio = new RoomEnvironment();
    this.environment = generator.fromScene(studio, .04);
    studio.dispose();
    generator.dispose();
    this.hud.className = 'mesh-hud';
    this.controls.className = 'mesh-controls';
    this.hud.append(this.status, this.controls);
    this.root.append(this.renderer.domElement, this.hud,this.qualityButton);
    parent.appendChild(this.root);
    window.addEventListener('resize', this.resize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLost);
    this.resize();
  }

  async showModel(assetId: 'regulatory_warship' | 'xrpman' | 'mr_zamn' = 'regulatory_warship'): Promise<void> {
    this.hud.hidden = false;
    const character = assetId !== 'regulatory_warship';
    const characterName=assetId==='mr_zamn'?'MR ZAMN':'XRPMAN';
    this.root.dataset.review = character ? 'character' : 'warship';
    this.root.hidden = false;
    this.resize();
    this.status.textContent = character ? `Loading ${characterName}…` : 'Loading Warship model…';
    this.controls.replaceChildren();
    this.startLoop();
    const loaded = await this.controller.change(async (signal) => {
      const gltf = await loadModel(assetId, signal);
      const ship = gltf.scene;
      const attachments = character ? ['Hero_Origin', 'Hand_R', 'Hand_L'] : WARSHIP_ATTACHMENTS;
      for (const name of attachments) if (!ship.getObjectByName(name)) { disposeObject(ship); throw new Error(`Missing attachment: ${name}`); }
      if (character && !gltf.animations.length) { disposeObject(ship); throw new Error('XRPMan has no animation clips'); }
      const scene = new Scene();
      scene.background = new Color('#050b12');
      scene.environment = this.environment.texture;
      scene.environmentIntensity = .7;
      scene.add(ship, new AmbientLight(0x68839f, .3));
      const key = new DirectionalLight(0xc2d8ff, 3.2);
      key.position.set(-80, 110, 80);
      const rim = new DirectionalLight(0xff6535, 2.5);
      rim.position.set(100, 40, -80);
      scene.add(key, rim);
      const grid = new GridHelper(character ? 6 : 240, 24, 0x294456, 0x101e2c);
      grid.position.y = character ? -.015 : -15;
      scene.add(grid);
      const markers = new Group();
      const markerGeometry = new SphereGeometry(1.2, 10, 8);
      const markerMaterial = new MeshBasicMaterial({ color: '#00FF00', toneMapped: false });
      for (const name of attachments.filter((name) => name.startsWith('Muzzle_'))) {
        const marker = new Mesh(markerGeometry, markerMaterial);
        ship.getObjectByName(name)!.getWorldPosition(marker.position);
        markers.add(marker);
      }
      markers.visible = false;
      scene.add(markers);
      const camera = new PerspectiveCamera(42, 1, .1, 2000);
      camera.position.set(character ? 1.1 : 125, character ? 1.5 : 100, character ? 4 : 155);
      const orbit = new OrbitControls(camera, this.renderer.domElement);
      orbit.enableDamping = true;
      orbit.minDistance = character ? .4 : 45;
      orbit.maxDistance = character ? 12 : 1000;
      orbit.target.set(0, character ? .98 : 0, 0);
      orbit.update();
      let active = false;
      let clock = 0;
      const box = new Box3().setFromObject(ship).getSize(new Vector3());
      let previousAspect = 0;
      const fitCamera = (): void => {
        const aspect = this.root.clientWidth / Math.max(1, this.root.clientHeight);
        const verticalHalfAngle = camera.fov * Math.PI / 360;
        const halfAngle = Math.min(verticalHalfAngle, Math.atan(Math.tan(verticalHalfAngle) * aspect));
        const distance = character
          ? Math.max(box.y * .5 / Math.tan(verticalHalfAngle) * this.root.clientHeight / Math.max(150, this.root.clientHeight - (aspect > 1 ? 90 : 260)), box.x * .65 / (Math.tan(verticalHalfAngle) * aspect)) * 1.08
          : box.length() * .5 / Math.sin(halfAngle) * 1.12;
        camera.position.sub(orbit.target).normalize().multiplyScalar(distance).add(orbit.target);
        orbit.update();
      };
      const buttons = document.createElement('div');
      const action = (label: string, run: () => void) => {
        const button = document.createElement('button');
        button.type = 'button'; button.textContent = label; button.addEventListener('click', run); buttons.appendChild(button);
        return button;
      };
      action('Front', () => { orbit.target.set(0, character ? .98 : 0, 0); camera.position.set(0, character ? 1.05 : 40, character ? 4 : 190); fitCamera(); });
      action('Rear', () => { orbit.target.set(0, character ? .98 : 0, 0); camera.position.set(0, character ? 1.05 : 45, character ? -4 : -190); fitCamera(); });
      action(character ? 'Face' : 'Top', () => {
        if (character) { orbit.target.set(0, 1.75, 0); camera.position.set(.12, 1.79, 1.1); orbit.update(); }
        else { camera.position.set(0, 230, .1); fitCamera(); }
      });
      const nodes = action('Show muzzles', () => { markers.visible = !markers.visible; nodes.textContent = markers.visible ? 'Hide muzzles' : 'Show muzzles'; });
      nodes.hidden = character;
      let captured = false;
      const hostileMaterials: { material: MeshStandardMaterial; color: Color; emissive: Color; intensity: number; toneMapped: boolean }[] = [];
      ship.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (material instanceof MeshStandardMaterial && /Hostile|Engine/.test(material.name) && !hostileMaterials.some((entry) => entry.material === material)) hostileMaterials.push({ material, color: material.color.clone(), emissive: material.emissive.clone(), intensity: material.emissiveIntensity, toneMapped: material.toneMapped });
        }
      });
      const faction = action('Captured lights', () => {
        captured = !captured;
        for (const { material, color, emissive, intensity, toneMapped } of hostileMaterials) {
          material.color.copy(captured ? new Color('#002800') : color);
          material.emissive.copy(captured ? new Color('#00FF00') : emissive);
          material.emissiveIntensity = captured ? 1 : intensity;
          material.toneMapped = captured ? false : toneMapped;
          material.needsUpdate = true;
        }
        faction.textContent = captured ? 'Hostile lights' : 'Captured lights';
      });
      faction.hidden = character;
      const mixer = character ? new AnimationMixer(ship) : null;
      let playing = true;
      let clipName = '';
      const play = (name: string): void => {
        const clip = gltf.animations.find((entry) => entry.name === name);
        if (!clip || !mixer) return;
        mixer.stopAllAction(); mixer.clipAction(clip).reset().play(); clipName = name;
      };
      if (character) {
        ship.traverse((object) => {
          if (!(object instanceof Mesh)) return;
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
            if (material instanceof MeshStandardMaterial && /^(Liquidity|TruFi blue)/.test(material.name)) {
              material.toneMapped = false; material.needsUpdate = true;
            }
          }
        });
        const selector = document.createElement('select'); selector.setAttribute('aria-label', 'Animation');
        for (const clip of gltf.animations) { const option = document.createElement('option'); option.value = clip.name; option.textContent = clip.name; selector.appendChild(option); }
        selector.value = gltf.animations.some((clip) => clip.name === 'Idle') ? 'Idle' : gltf.animations[0].name;
        selector.addEventListener('change', () => play(selector.value)); buttons.appendChild(selector);
        play(selector.value);
        const pause = action('Pause animation', () => { playing = !playing; pause.textContent = playing ? 'Pause animation' : 'Play animation'; });
      }
      const managed: ManagedScene = {
        setActive: (value) => { active = value; orbit.enabled = value; if (value) this.controls.replaceChildren(buttons); },
        update: (dt) => { if (active) { clock += dt; orbit.update(); if (playing) mixer?.update(dt); } },
        render: () => {
          camera.aspect = this.root.clientWidth / Math.max(1, this.root.clientHeight);
          if (camera.aspect !== previousAspect) { fitCamera(); previousAspect = camera.aspect; }
          camera.updateProjectionMatrix();
          this.renderer.render(scene, camera);
          if (clock > .3) {
            const info = this.renderer.info.render;
            this.status.textContent = character
              ? `${characterName} · CHARACTER REVIEW · ${clipName}\n${box.y.toFixed(3)} m · ${gltf.animations.length} animations\n${info.triangles.toLocaleString()} visible triangles · ${info.calls} draw calls`
              : `WARSHIP · MATERIAL REVIEW\n${box.z.toFixed(1)} m long · ${box.x.toFixed(1)} m span · ${box.y.toFixed(1)} m high\n${info.triangles.toLocaleString()} visible triangles · ${info.calls} draw calls · 9 attachments`;
            clock = 0;
          }
        },
        dispose: () => { active = false; mixer?.stopAllAction(); mixer?.uncacheRoot(ship); orbit.dispose(); disposeObject(scene); buttons.remove(); },
      };
      return managed;
    });
    if (!loaded && this.controller.lastError) {
      this.hud.dataset.recovery="true";
      this.status.textContent = `The model could not load. Try again.`;
      const retry = document.createElement('button'); retry.textContent = 'Retry'; retry.addEventListener('click', () => void this.showModel(assetId)); this.controls.replaceChildren(retry);
    }
  }

  async showLanding(save: CampaignSave): Promise<void> {
    if(save.snapshot.location.mode==='space'&&save.snapshot.transit)return this.showSpace(save);
    if(save.snapshot.warshipOwned&&save.snapshot.location.checkpoint.startsWith('civic.'))return this.showCivic(save);
    if(save.snapshot.warshipOwned||save.snapshot.quests.includes('boarding.landed'))return this.showBoarding(save);
    this.root.dataset.review='landing';this.root.hidden=false;this.hud.hidden=false;
    this.status.textContent='Approaching the disabled Warship…';this.controls.replaceChildren();this.resize();this.startLoop();
    const loaded=await this.controller.change(async signal=>{
      // Round 35: the Meshy Behemoth flies the recovery; if she ever fails
      // to load, the cutscene still plays on the legacy stand-in instead of
      // stranding the player after the boss fight.
      let warship:import('three/addons/loaders/GLTFLoader.js').GLTF,fighter:import('three/addons/loaders/GLTFLoader.js').GLTF,legacy=false;
      try{[warship,fighter]=await loadModels([LANDING_WARSHIP,landingFighterModel(save.snapshot.fighterShipKey)],signal);}
      catch(error){if(signal.aborted)throw error;legacy=true;[warship,fighter]=await loadModels(['regulatory_warship_open',landingFighterModel(save.snapshot.fighterShipKey)],signal);}
      try{return new LandingScene({renderer:this.renderer,environment:this.environment.texture,root:this.root,save,warship,fighter,legacyWarship:legacy,onDock:()=>void this.showBoarding(save)});}
      catch(error){disposeObject(warship.scene);disposeObject(fighter.scene);throw error;}
    });
    if(loaded)this.hud.hidden=true;
    else if(this.controller.lastError){this.hud.dataset.recovery="true";
      this.status.textContent=`Arrival could not load: Your checkpoint is retained. Try again.`;
      const retry=document.createElement('button');retry.textContent='Retry arrival';retry.addEventListener('click',()=>void this.showLanding(save));this.controls.replaceChildren(retry);
    }
  }

  async showBoarding(save: CampaignSave, walkthrough=false): Promise<void> {
    if(walkthrough&&!save.testSlot)throw new Error('Warship walkthrough requires an isolated test save');
    this.root.dataset.review = walkthrough?'walkthrough':'boarding'; this.root.hidden = false; this.hud.hidden = false;
    this.status.textContent = 'Entering the Warship…'; this.controls.replaceChildren(); this.resize(); this.startLoop();
    const quest = new BoardingQuest(save);
    const loaded = await this.controller.change(async signal => {
      const before=save.snapshot;
      const entryRoom=before.location.mode==='boarding'||before.location.mode==='hub'?quest.checkpoint:before.warshipOwned?'bridge':'hangar';
      const playerFighter = fighterModel(save.snapshot.fighterShipKey);
      // Round 29: the peaceful ship (isolated walkthrough, or any
      // boarding while the vessel is empty) wears the Nov-08 Meshy
      // Sentinel. The legacy body returns with the combat content.
      // Round 31: the peaceful ship also berths the GPT lane's
      // optimized Meshy Striker in the capital hangar and frames
      // her doors with the Meshy blast-door frame.
      const peaceful = walkthrough||VESSEL_EMPTY;
      const [hero,crew,fighter,deck,striker] = await loadModels([peaceful ? 'xrpman_sentinel_nov08' : 'xrpman','mr_zamn',playerFighter,'boarding_deck',...(peaceful?['xrpl_striker_landed_optimized']:[])], signal);
      // Stage-only gate: use the approved Meshy frame only after its
      // immutable GLB has been added to the manifest and the exact
      // binary is present in the repo.
      const catalog=peaceful?await loadAssetCatalog().catch(()=>undefined):undefined;
      const doorFrame=peaceful&&catalog?.models?.['warship_door_frame_v2']?await loadModel('warship_door_frame_v2',signal):undefined;
      let scene:BoardingScene|undefined;
      try {
        // Round 33 (S1 fix, Grok's Dec-9 playtest finding): the revision
        // guard belongs BEFORE the scene is constructed. BoardingScene's
        // constructor writes the save itself in peaceful campaign mode
        // (enterPeacefulRoom), so the old post-construction check tripped
        // on the loader's own writes and every campaign boarding failed
        // with "Boarding could not load" — only the walkthrough shortcut,
        // which skips that write, ever got in. Checked here, the guard
        // still catches an external route change landing during the async
        // model load; construction is synchronous, so no outside write can
        // slip between this check and the scene's own.
        if(save.snapshot.revision!==before.revision)throw new Error('The saved route changed while the bridge was loading');
        scene=new BoardingScene({ renderer: this.renderer, environment: this.environment.texture, root: this.root, hud: this.hud, quest, hero, crew, fighter, deck, striker, doorFrame, walkthrough, entryRoom, onDeparture: () => void this.showSpace(save),onCivic:()=>void this.showDistrictConnector(save,'civic') });
        if(signal.aborted)throw new DOMException('Scene load cancelled','AbortError');
        if(!walkthrough&&!quest.begin(before.fighterShipKey).ok)throw new Error('The boarding checkpoint could not be saved');
        return scene;
      }
      catch (error) { if(scene)scene.dispose();else{disposeObject(hero.scene);disposeObject(crew.scene);disposeObject(fighter.scene);disposeObject(deck.scene);if(striker)disposeObject(striker.scene);if(doorFrame)disposeObject(doorFrame.scene);}throw error; }
    });
    if (loaded) this.hud.hidden = true;
    else if (this.controller.lastError) {
      this.hud.dataset.recovery="true";
      this.status.textContent = `Boarding could not load: Your checkpoint is retained. Try again.`;
      const retry=document.createElement('button');retry.textContent='Retry boarding';retry.addEventListener('click',()=>void this.showBoarding(save,walkthrough));this.controls.replaceChildren(retry);
    }
  }

  /** Cache maps, lazily (re)created so preload entry points are safe
   * on a partially constructed runtime (the routing guard drives the
   * prototype against a host double). */
  private initPreloadState():void{
    this.deckCache??=new Map();
    this.deckPending??=new Map();
    this.deckFailedAt??=new Map();
  }

  /** The shared Sentinel hero, loaded once and borrowed by the hangar
   * and every Deck 01 room. */
  private ensureHero(signal?:AbortSignal):Promise<GLTF>{
    if(this.heroCache)return Promise.resolve(this.heroCache);
    if(!this.heroPending){
      this.heroPending=loadModel('xrpman_sentinel_nov08',signal??new AbortController().signal)
        .then(hero=>{this.heroCache=hero;return hero;})
        .finally(()=>{this.heroPending=null;});
    }
    return this.heroPending;
  }

  /** Hangar set + hero, cached after first load so returning from the
   * deck is as instant as leaving it. */
  private async ensureShipSet(signal:AbortSignal):Promise<{room:GLTF;fighter:GLTF;hero:GLTF;checkpoint:{room:GLTF;floor:DeckFloorData}|null}>{
    const heroPromise=this.ensureHero(signal);
    // The Checkpoint is annexed beyond the bay doors, so it loads
    // with the hangar set (shared with the Deck 01 preload cache).
    const checkpointPromise=this.ensureDeckRoom('checkpoint');
    if(!this.shipCache){
      const [room,fighter]=await loadModels(['hangar_connected','fighter_neon_starblade'],signal);
      this.shipCache={room,fighter};
    }
    const [hero,checkpoint]=await Promise.all([heroPromise,checkpointPromise]);
    return {...this.shipCache,hero,checkpoint};
  }

  /** One Deck 01 room + its floor data, from cache or loaded now.
   * Returns null when the load fails (caller falls back to a direct
   * load); failures are remembered briefly so a door entry does not
   * double-load behind a just-failed preload attempt. */
  private ensureDeckRoom(roomId:string):Promise<{room:GLTF;floor:DeckFloorData}|null>{
    this.initPreloadState();
    const cached=this.deckCache.get(roomId);
    if(cached)return Promise.resolve(cached);
    const pending=this.deckPending.get(roomId);
    if(pending)return pending;
    const failedAt=this.deckFailedAt.get(roomId);
    if(failedAt&&Date.now()-failedAt<30000)return Promise.resolve(null);
    const def=DECK_ROOMS[roomId];
    if(!def||!def.model||!def.floorUrl)return Promise.resolve(null);
    const attempt=(async():Promise<{room:GLTF;floor:DeckFloorData}|null>=>{
      let room:GLTF|null=null;
      try{
        room=await loadModel(def.model!.id,new AbortController().signal);
        const res=await fetch(def.floorUrl!);
        if(!res.ok)throw new Error(`Floor data unavailable (${res.status})`);
        const floor=await res.json() as DeckFloorData;
        const entry={room,floor};
        this.deckCache.set(roomId,entry);
        this.warmDeckRoom(def,room);
        return entry;
      }catch{
        this.deckFailedAt.set(roomId,Date.now());
        if(room){try{disposeObject(room.scene);}catch{/* disposal must not kill preload */}}
        return null;
      }finally{
        this.deckPending.delete(roomId);
      }
    })();
    this.deckPending.set(roomId,attempt);
    return attempt;
  }

  /** Upload a preloaded room's textures and compile its programs now,
   * under the same light rig DeckRoomScene uses, so first entry does
   * not hitch on GPU upload. Best-effort: failure just moves the cost
   * back to first entry. */
  private warmDeckRoom(def:typeof DECK_ROOMS[string],room:GLTF):void{
    try{
      if(typeof this.renderer.setRenderTarget!=='function')return;
      const scene=new Scene();
      scene.environment=this.environment.texture;scene.environmentIntensity=.35;
      scene.add(new HemisphereLight(0xdfeaff,0x2a332a,.55),new AmbientLight(0x404850,.22));
      const key=new DirectionalLight(0xfff2e0,1.15);key.position.set(24,36,44);
      const fill=new DirectionalLight(0xbfd0ff,.3);fill.position.set(-20,16,-30);
      const glow=new PointLight(0xbfd9ff,500,40,1.8);glow.position.set(0,4,0);
      scene.add(key,fill,glow);
      const model=room.scene;model.scale.setScalar(10);model.rotation.y=def.yaw;scene.add(model);
      const target=new WebGLRenderTarget(64,64);
      const camera=new PerspectiveCamera(46,1,.1,1200);camera.position.set(0,3,12);camera.lookAt(0,1,0);
      const prevTarget=this.renderer.getRenderTarget();
      const prevViewport=new Vector4();this.renderer.getViewport(prevViewport);
      this.renderer.setRenderTarget(target);
      this.renderer.render(scene,camera);
      this.renderer.setRenderTarget(prevTarget);
      this.renderer.setViewport(prevViewport);
      target.dispose();
      scene.remove(model);
    }catch{/* warming is an optimisation, never a gate */}
  }

  private paintPreloadChip(done:number,total:number,finished=false):void{
    this.root.dataset.deckPreload=finished?'done':`${done}/${total}`;
    if(!this.preloadChip){
      this.preloadChip=document.createElement('div');
      this.preloadChip.style.cssText='position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:70;pointer-events:none;background:rgba(0,0,0,.55);border:1px solid rgba(0,255,0,.45);color:#00ff00;font:600 11px/1.4 monospace;letter-spacing:.14em;padding:4px 10px;border-radius:6px;transition:opacity .6s ease;';
      this.root.appendChild(this.preloadChip);
    }
    this.preloadChip.textContent=finished?'SHIP READY':`LOADING THE SHIP · ${done}/${total}`;
    if(finished){
      const chip=this.preloadChip;
      chip.style.opacity='0';
      setTimeout(()=>{if(typeof chip.remove==='function')chip.remove();if(this.preloadChip===chip)this.preloadChip=null;},700);
    }
  }

  /** Load the whole first level in the background (Michael,
   * 2026-12-21): every Deck 01 room resident before he reaches its
   * door, spine first. Kicked once the hangar is up (or on direct
   * deck entry); a door reached early awaits that room's in-flight
   * load instead of starting a second one. Skipped on low-memory
   * devices, where rooms load on demand as before. */
  async preloadDeck01():Promise<void>{
    this.initPreloadState();
    if(this.deckPreloadStarted)return;
    this.deckPreloadStarted=true;
    const deviceMemory=(navigator as {deviceMemory?:number}).deviceMemory;
    if(deviceMemory!==undefined&&deviceMemory<4){this.root.dataset.deckPreload='skipped-low-memory';return;}
    const order=['checkpoint','atrium','junction','reactor','shield','repair','crew','cargo','lobby'];
    const rooms=order.filter(id=>DECK_ROOMS[id]?.model);
    let done=0;
    this.paintPreloadChip(0,rooms.length);
    const queue=[...rooms];
    const worker=async():Promise<void>=>{
      for(;;){
        const id=queue.shift();
        if(!id)return;
        await this.ensureDeckRoom(id);
        done++;
        this.paintPreloadChip(done,rooms.length);
      }
    };
    await Promise.all([worker(),worker()]);
    this.paintPreloadChip(rooms.length,rooms.length,true);
  }

  async showHangar(save:CampaignSave,entry:string='pad'):Promise<void>{
    this.root.dataset.review='hangar';this.root.hidden=false;this.hud.hidden=false;this.status.textContent='Entering the ventral hangar…';this.controls.replaceChildren();this.resize();this.startLoop();
    const loaded=await this.controller.change(async signal=>{
      const set=await this.ensureShipSet(signal);let scene:HangarScene|undefined;
      try{scene=new HangarScene({renderer:this.renderer,environment:this.environment.texture,root:this.root,save,room:set.room,fighter:set.fighter,hero:set.hero,entry,checkpoint:set.checkpoint,borrowed:true,onDeckDoor:(doorId)=>{
            const door=DECK_ROOMS.checkpoint.doors.find(d=>d.id===doorId);
            if(!door||!door.to||door.to==='hangar')return false;
            const target=DECK_ROOMS[door.to[0]];
            if(!target||!target.model)return false;
            void this.showDeckRoom(save,door.to[0],door.to[1]);
            return true;
          }});if(signal.aborted)throw new DOMException('Scene load cancelled','AbortError');return scene;}
      catch(error){if(scene)scene.dispose();throw error;}
    });
    if(loaded){this.hud.hidden=true;void this.preloadDeck01();}
    else if(this.controller.lastError){this.hud.dataset.recovery="true";this.status.textContent=`The hangar could not load: Your checkpoint is retained. Try again.`;const retry=document.createElement('button');retry.textContent='Retry hangar';retry.addEventListener('click',()=>void this.showHangar(save));this.controls.replaceChildren(retry);}
  }

  /** The fade veil for Deck 01 room swaps (Michael's design,
   * 2026-12-20): the swap happens under full black, so no seam,
   * exterior or cutaway face is ever visible between rooms. */
  private fadeVeil:HTMLDivElement|null=null;
  private veil(show:boolean):Promise<void>{
    if(!this.fadeVeil){
      this.fadeVeil=document.createElement('div');
      this.fadeVeil.style.cssText='position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .3s ease;z-index:80;';
      this.root.appendChild(this.fadeVeil);
    }
    this.fadeVeil.style.opacity=show?'1':'0';
    return new Promise(resolve=>setTimeout(resolve,show?320:60));
  }

  /** One Deck 01 room, entered through one of its doors. Rooms are
   * Michael's Meshy models as-is, preloaded whole-level and borrowed
   * from the cache, so the fade is the only wait (2026-12-21). */
  async showDeckRoom(save:CampaignSave,roomId:string,entryDoorId:string):Promise<void>{
    // The Checkpoint is connected to the hangar through the bay
    // doors -- arriving there means entering the connected scene at
    // that door, never a fade swap (Michael, 2026-12-21).
    if(roomId==='checkpoint'){
      await this.showHangar(save,entryDoorId==='S'?'blastdoor':`checkpoint:${entryDoorId}`);
      return;
    }
    const def=DECK_ROOMS[roomId];
    if(!def||!def.model||!def.floorUrl)return;
    this.root.dataset.review='deck01';this.root.hidden=false;this.hud.hidden=false;this.status.textContent=`Entering ${def.label.toLowerCase()}…`;this.controls.replaceChildren();this.resize();this.startLoop();
    await this.veil(true);
    void this.preloadDeck01();
    let loaded=false;
    try{
      loaded=await this.controller.change(async signal=>{
        const [cached,hero]=await Promise.all([this.ensureDeckRoom(roomId),this.ensureHero(signal)]);
        let room:GLTF,floor:DeckFloorData;
        if(cached){room=cached.room;floor=cached.floor;}
        else{
          // Preload failed for this room: load direct, then cache it
          // so the next entry is instant like the rest.
          room=await loadModel(def.model!.id,signal);
          try{
            const res=await fetch(def.floorUrl!,{signal});
            if(!res.ok)throw new Error(`Floor data unavailable (${res.status})`);
            floor=await res.json() as DeckFloorData;
          }catch(error){disposeObject(room.scene);throw error;}
          this.deckCache.set(roomId,{room,floor});
          this.deckFailedAt.delete(roomId);
        }
        let scene:DeckRoomScene|undefined;
        try{
          scene=new DeckRoomScene({renderer:this.renderer,environment:this.environment.texture,root:this.root,save,room,hero,def,floor,entryDoorId,borrowed:true,onDoor:(doorId)=>{
            const door=def.doors.find(d=>d.id===doorId);
            if(!door||!door.to)return false;
            if(door.to==='hangar'){void this.showHangar(save,'blastdoor');return true;}
            const target=DECK_ROOMS[door.to[0]];
            if(!target||!target.model)return false;
            void this.showDeckRoom(save,door.to[0],door.to[1]);
            return true;
          }});
          if(signal.aborted)throw new DOMException('Scene load cancelled','AbortError');
          return scene;
        }
        catch(error){if(scene)scene.dispose();throw error;}
      });
    }finally{await this.veil(false);}
    if(loaded)this.hud.hidden=true;else if(this.controller.lastError){this.hud.dataset.recovery="true";this.status.textContent=`${def.label} could not load: Your checkpoint is retained. Try again.`;const retry=document.createElement('button');retry.textContent='Retry';retry.addEventListener('click',()=>void this.showDeckRoom(save,roomId,entryDoorId));this.controls.replaceChildren(retry);}
  }

  async showDistrictConnector(save:CampaignSave,destination:'civic'|'boarding'):Promise<void>{
    this.root.dataset.review='connector';this.root.hidden=false;this.hud.hidden=true;this.resize();this.startLoop();
    await this.controller.change(async signal=>{
      if(signal.aborted)throw new DOMException('Lift cancelled','AbortError');
      return new DistrictConnectorScene({renderer:this.renderer,root:this.root,label:destination==='civic'?'CIVIC DECK':'BOARDING DECK',onArrive:()=>void (destination==='civic'?this.showCivic(save):this.showBoarding(save))});
    });
  }

  async showCivic(save:CampaignSave):Promise<void>{
    this.root.dataset.review='civic';this.root.hidden=false;this.hud.hidden=false;this.status.textContent='Opening the captured Warship Civic Deck…';this.controls.replaceChildren();this.resize();this.startLoop();const quest=new BoardingQuest(save);
    const loaded=await this.controller.change(async signal=>{
      const before=save.snapshot;const [hero,crew,deck,vendor]=await loadModels(['xrpman','mr_zamn','civic_deck','civic_vendor'],signal);let scene:CivicScene|undefined;
      try{scene=new CivicScene({renderer:this.renderer,environment:this.environment.texture,root:this.root,quest,hero,crew,deck,vendor,onBridge:()=>void this.showDistrictConnector(save,'boarding')});if(signal.aborted)throw new DOMException('Civic Deck load cancelled','AbortError');if(save.snapshot.revision!==before.revision)throw new Error('The saved district changed while Civic Deck was loading');if(!quest.enterCivic().ok)throw new Error('Civic Deck requires the captured Warship');return scene;}
      catch(error){if(scene)scene.dispose();else{disposeObject(hero.scene);disposeObject(crew.scene);disposeObject(deck.scene);disposeObject(vendor.scene);}throw error;}
    });
    if(loaded)this.hud.hidden=true;else if(this.controller.lastError){this.hud.dataset.recovery='true';this.status.textContent='Civic Deck could not load. The transit lift remains safe; retry when ready.';const retry=document.createElement('button');retry.textContent='Retry Civic Deck';retry.addEventListener('click',()=>void this.showCivic(save));this.controls.replaceChildren(retry);}
  }

  async showSpace(save:CampaignSave,fogVoyage=false,revisit?:RevisitWorld,bullionVoyage=false):Promise<void>{
    this.root.dataset.review='space';this.root.hidden=false;this.hud.hidden=false;this.status.textContent=revisit?`Returning to ${revisit.replace(/_/g,' ')} orbit…`:'Preparing captured Warship departure…';this.controls.replaceChildren();this.resize();this.startLoop();
    const loaded=await this.controller.change(async signal=>{
      const revision=save.snapshot.revision;
      const checkpoint=revisit?revisitCheckpoint(save,revisit):bullionVoyage?bullionVoyageCheckpoint(save):fogVoyage?fogVoyageCheckpoint(save):save.snapshot.transit??initialSpaceCheckpoint();if(!checkpoint)throw new Error(revisit?'Return travel requires a previously reached orbit and a safe owned Warship':'Restore the departure world and return to its orbit before plotting the next route');
      const models=await loadModels(spaceModels(checkpoint),signal);
      let backdrop:import('three').Texture;
      try{backdrop=await loadSpaceBackdrop(checkpoint.route==='fog_bullion_reach',signal);}catch(error){for(const model of models)disposeObject(model.scene);throw error;}
      let scene:SpaceScene|undefined;
      try{
        scene=new SpaceScene({renderer:this.renderer,environment:this.environment.texture,root:this.root,save,models,backdrop,checkpoint,onHub:()=>void this.showCivic(save),onRetry:()=>void this.showSpace(save),onSurface:()=>void (save.snapshot.transit?.route==='fog_bullion_reach'?this.showBullionReach(save):save.snapshot.transit?.route==='mars_fog_moon'?this.showFogMoon(save):this.showMars(save)),onFogVoyage:()=>void this.showSpace(save,true),onBullionVoyage:()=>void this.showSpace(save,false,undefined,true)});
        if(signal.aborted)throw new DOMException('Scene load cancelled','AbortError');
        if(save.snapshot.revision!==revision)throw new Error('The saved route changed during loading');
        const started=revisit?beginRevisit(save,revisit,revision):bullionVoyage?beginBullionVoyage(save):fogVoyage?beginFogVoyage(save):startTransit(save);if(!started.ok)throw new Error('Departure requires the saved owned-ship route checkpoint');
        return scene;
      }catch(error){if(scene)scene.dispose();else {for(const model of models)disposeObject(model.scene);disposeSpaceBackdrop(backdrop);}throw error;}
    });
    if(loaded)this.hud.hidden=true;
    else if(this.controller.lastError){this.hud.dataset.recovery="true";this.status.textContent=`Departure could not load: Your checkpoint is retained. Try again.`;const retry=document.createElement('button');retry.textContent='Retry departure';retry.addEventListener('click',()=>void this.showSpace(save,fogVoyage,revisit,bullionVoyage));this.controls.replaceChildren(retry);}
  }

  async showBullionReach(save:CampaignSave):Promise<void>{
    this.root.dataset.review='bullion';this.root.hidden=false;this.hud.hidden=false;this.status.textContent='Approaching the Bullion Reach freight apron…';this.controls.replaceChildren();this.resize();this.startLoop();
    const loaded=await this.controller.change(async signal=>{
      const revision=save.snapshot.revision,models=await loadModels(['xrpman','lex',fighterModel(save.snapshot.fighterShipKey),'bullion_freight_yard','market_siege_engine','relief_hauler','space_regulator_drone'],signal);let scene:BullionReachScene|undefined;
      try{scene=new BullionReachScene({renderer:this.renderer,environment:this.environment.texture,root:this.root,save,models,arrival:!save.snapshot.quests.includes('bullion_reach.landed'),onOrbit:()=>void this.showSpace(save),onRetry:()=>void this.showBullionReach(save)});if(signal.aborted)throw new DOMException('Scene load cancelled','AbortError');if(save.snapshot.revision!==revision)throw new Error('The saved route changed during loading');if(!beginBullionLanding(save).ok)throw new Error('Follow the public freight beacon and descend within 480 m');return scene;}
      catch(error){if(scene)scene.dispose();else for(const m of models)disposeObject(m.scene);throw error;}
    });
    if(loaded)this.hud.hidden=true;else if(this.controller.lastError){this.hud.dataset.recovery='true';this.status.textContent='Bullion Reach could not load. Your checkpoint is retained. Try again.';const retry=document.createElement('button');retry.textContent='Retry Bullion Reach';retry.addEventListener('click',()=>void this.showBullionReach(save));this.controls.replaceChildren(retry);}
  }

  async showFogMoon(save:CampaignSave):Promise<void>{
    this.root.dataset.review='fog';this.root.hidden=false;this.hud.hidden=false;this.status.textContent='Approaching the Fog Moon scout shelter…';this.controls.replaceChildren();this.resize();this.startLoop();
    const loaded=await this.controller.change(async signal=>{
      const models=await loadModels(['xrpman','boo',fighterModel(save.snapshot.fighterShipKey),'fog_canyon','fog_citadel','space_regulator_drone'],signal);let scene:FogMoonScene|undefined;
      try{scene=new FogMoonScene({renderer:this.renderer,environment:this.environment.texture,root:this.root,save,models,arrival:!save.snapshot.quests.includes('fog_moon.landed'),onOrbit:()=>void this.showSpace(save),onRetry:()=>void this.showFogMoon(save)});if(signal.aborted)throw new DOMException('Scene load cancelled','AbortError');if(!beginFogLanding(save).ok)throw new Error('Follow the scout shelter beacon and descend within 480 m');return scene;}
      catch(error){if(scene)scene.dispose();else for(const m of models)disposeObject(m.scene);throw error;}
    });
    if(loaded)this.hud.hidden=true;else if(this.controller.lastError){this.hud.dataset.recovery="true";this.status.textContent=`Fog Moon could not load: Your checkpoint is retained. Try again.`;const retry=document.createElement('button');retry.textContent='Retry Fog Moon';retry.addEventListener('click',()=>void this.showFogMoon(save));this.controls.replaceChildren(retry);}
  }

  async showMars(save:CampaignSave,returning?:GroundPosition):Promise<void>{
    if(!returning&&excavationCheckpoint(save.snapshot.location.checkpoint)){await this.showExcavation(save);return;}
    this.root.dataset.review='mars';this.root.hidden=false;this.hud.hidden=false;this.status.textContent='Preparing the Mars relief landing…';this.controls.replaceChildren();this.resize();this.startLoop();
    const loaded=await this.controller.change(async signal=>{
      const models=await loadModels(['xrpman','corn',fighterModel(save.snapshot.fighterShipKey),'mars_relief','space_regulator_drone'],signal);
      let scene:MarsSurfaceScene|undefined;
      try{
        scene=new MarsSurfaceScene({renderer:this.renderer,environment:this.environment.texture,root:this.root,save,models,arrival:!save.snapshot.quests.includes('mars.relief_landed'),checkpoint:returning?'mars.north_exit':undefined,onOrbit:()=>void this.showSpace(save),onRetry:()=>void this.showMars(save),onExcavation:at=>void this.showExcavation(save,at)});
        if(signal.aborted)throw new DOMException('Scene load cancelled','AbortError');
        const started=returning?returnMarsRelief(save,returning):beginMarsRelief(save);if(!started.ok)throw new Error('The relief landing requires a saved approach checkpoint. Return near the Mars beacon or the excavation exit and retry.');
        return scene;
      }catch(error){if(scene)scene.dispose();else {for(const model of models)disposeObject(model.scene);}throw error;}
    });
    if(loaded)this.hud.hidden=true;
    else if(this.controller.lastError){this.hud.dataset.recovery="true";this.status.textContent=`Relief site could not load: Your checkpoint is retained. Try again.`;const retry=document.createElement('button');retry.textContent='Retry relief site';retry.addEventListener('click',()=>void this.showMars(save,returning));this.controls.replaceChildren(retry);}
  }
  async showExcavation(save:CampaignSave,at?:GroundPosition):Promise<void>{
    this.root.dataset.review='excavation';this.root.hidden=false;this.hud.hidden=false;this.status.textContent='Preparing the extraction route…';this.controls.replaceChildren();this.resize();this.startLoop();
    const loaded=await this.controller.change(async signal=>{
      const models=await loadModels(['xrpman','margin_warden','mars_excavation','space_regulator_drone'],signal);let scene:MarsExcavationScene|undefined;
      try{
        scene=new MarsExcavationScene({renderer:this.renderer,environment:this.environment.texture,root:this.root,save,models,onRelief:from=>void this.showMars(save,from),onRetry:()=>void this.showExcavation(save)});
        if(signal.aborted)throw new DOMException('Scene load cancelled','AbortError');const entered=beginMarsExcavation(save,at);if(!entered.ok)throw new Error('Restore Corn\'s relief site and enter through its north gate.');return scene;
      }catch(error){if(scene)scene.dispose();else {for(const model of models)disposeObject(model.scene);}throw error;}
    });
    if(loaded)this.hud.hidden=true;else if(this.controller.lastError){this.hud.dataset.recovery="true";this.status.textContent=`Extraction route could not load: Your checkpoint is retained. Try again.`;const retry=document.createElement('button');retry.textContent='Retry extraction route';retry.addEventListener('click',()=>void this.showExcavation(save,at));this.controls.replaceChildren(retry);}
  }

  hide(): boolean { if(!this.controller.saveBeforeLeave())return false;this.controller.clear(); this.root.hidden = true; cancelAnimationFrame(this.frameId); this.frameId = 0;return true; }
  dispose(): boolean {
    if (!this.hide()) return false;
    if(this.shipCache){disposeObject(this.shipCache.room.scene);disposeObject(this.shipCache.fighter.scene);this.shipCache=null;}
    if(this.deckCache){for(const entry of this.deckCache.values())disposeObject(entry.room.scene);this.deckCache.clear();}
    if(this.heroCache){disposeObject(this.heroCache.scene);this.heroCache=null;}
    window.removeEventListener('resize', this.resize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLost);
    this.environment.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.root.remove();
    return true;
  }
  private readonly contextLost = (event: Event): void => { event.preventDefault(); this.controller.clear(); this.hud.hidden=false; this.status.textContent = 'Graphics were interrupted. Reload to continue from your checkpoint.'; };
  private readonly resize = (): void => { this.renderer.setSize(this.root.clientWidth || innerWidth, this.root.clientHeight || innerHeight, false); };
  private applyQuality():void{applyGraphicsQuality(this.renderer,this.quality,devicePixelRatio||1);this.root.dataset.quality=this.quality;this.qualityButton.textContent=this.quality==='low'?'DETAIL: LOW':'DETAIL: FULL';this.qualityButton.setAttribute('aria-pressed',String(this.quality==='low'));}
  private startLoop(): void {
    this.hud.dataset.recovery="false";
    if (this.frameId) return;
    this.previousTime = performance.now();
    const frame = (time: number): void => {
      if (!isGameMenuOpen()) this.controller.frame((time - this.previousTime) / 1000);
      this.previousTime = time;
      this.frameId = requestAnimationFrame(frame);
    };
    this.frameId = requestAnimationFrame(frame);
  }
}
