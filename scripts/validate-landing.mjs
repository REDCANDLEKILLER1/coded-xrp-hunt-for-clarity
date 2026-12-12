import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {Box3,BufferAttribute,BufferGeometry,DoubleSide,Mesh,MeshBasicMaterial,PerspectiveCamera,Raycaster,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const load=async path=>{const result=await build({entryPoints:[path],bundle:true,write:false,format:'esm',logLevel:'silent'});return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);};
const {FIGHTER_MODELS,landingFighterModel,LANDING_WARSHIP,landingPose,LANDING_DURATION,PARKED_HEIGHT,dockFighter,BEHEMOTH_SCALE,BEHEMOTH_OFFSET_Z,BAY_DOOR,bayDoorOpen}=await load('src/game/definitive/LandingPlan.ts');
const {CampaignSave}=await load('src/game/definitive/CampaignSave.ts');
const catalog=JSON.parse(readFileSync('public/assets/manifest.json','utf8'));
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const BUDGET={regulatory_behemoth:8_000_000,regulatory_warship_open:1_500_000,fighter_neon_starblade:5_000_000,fighter_player:600_000,fighter_xrpl_striker:600_000,fighter_ledger_warden:600_000};
const parse=async id=>{
  const entry=catalog.models[id];const bytes=readFileSync(`public${entry.src}`);
  assert.equal(entry.bytes,bytes.length);assert.equal(entry.sha256,createHash('sha256').update(bytes).digest('hex'));
  const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));assert.ok((doc.images??[]).every(image=>!image.uri&&Number.isInteger(image.bufferView)));
  assert.ok(bytes.length<BUDGET[id],`${id} over budget: ${bytes.length}`);
  assert.ok(!doc.extensionsRequired?.includes('KHR_draco_mesh_compression'),'no Draco dependency');
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
};
const ray=new Raycaster();let samples=0;
const frameCheck=(meshes,label)=>{
  for(const aspect of [390/844,844/390]){
    const pose=landingPose(0,aspect),camera=new PerspectiveCamera(aspect<1?67:48,aspect,.1,2000);
    camera.position.copy(pose.camera);camera.lookAt(pose.target);camera.updateMatrixWorld(true);
    let maxX=0,maxY=0;
    for(const mesh of meshes){const vertices=mesh.geometry.getAttribute('position');for(let i=0;i<vertices.count;i++){
      const point=new Vector3().fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld).project(camera);
      maxX=Math.max(maxX,Math.abs(point.x));maxY=Math.max(maxY,Math.abs(point.y));
    }}
    assert.ok(maxX<.95&&maxY<.95,`${label} opening shot fits the full hull at aspect ${aspect}: ${maxX},${maxY}`);
    assert.ok(landingPose(10,aspect).fighter.distanceTo(landingPose(10).fighter)<1e-9,'camera framing cannot move the fighter trajectory');
    console.log(`  ${label} frame ${aspect.toFixed(3)}: full-hull NDC ${maxX.toFixed(3)} / ${maxY.toFixed(3)}`);
  }
};
const sweepCheck=(box,size,meshes,label)=>{
  for(const [a,b] of [[0,10],[10,17]]){
    const from=landingPose(a).fighter,to=landingPose(b).fighter,delta=to.clone().sub(from);
    for(let i=0;i<=8;i++)for(let j=0;j<=8;j++)for(let k=0;k<=2;k++){
      const local=new Vector3(box.min.x+size.x*i/8,box.min.y+size.y*k/2,box.min.z+size.z*j/8);
      ray.set(from.clone().add(local),delta.clone().normalize());ray.far=delta.length();
      const hits=ray.intersectObjects(meshes,false);
      assert.equal(hits.length,0,`${label} swept sample (${i},${j},${k}) intersects recovery hull on ${a}-${b}`);samples++;
    }
  }
};
// Round 35: the recovery bay flies the Meshy Behemoth (true Meshy metres) and
// the Meshy Neon Starblade for the default key. The flagship is scaled to the
// measured landing pose and shifted so its ventral bay sits over the dock
// point; the legacy stand-in stays as a proven load-failure fallback. The
// Meshy ships carry no pilot/canopy sockets, so the node checks below stay
// legacy-only.
const ship=(await parse(LANDING_WARSHIP)).scene;
ship.scale.setScalar(BEHEMOTH_SCALE);ship.position.z=BEHEMOTH_OFFSET_Z;ship.updateMatrixWorld(true);
const shipBox=new Box3().setFromObject(ship),shipSize=shipBox.getSize(new Vector3());
assert.ok(shipSize.x>115&&shipSize.x<125,`behemoth landing width ${shipSize.x}`);
assert.ok(shipSize.z>115&&shipSize.z<125,`behemoth landing length ${shipSize.z}`);
assert.ok(shipSize.y>28&&shipSize.y<33,`behemoth landing height ${shipSize.y}`);
const hull=[];ship.traverse(o=>{if(o.isMesh){o.material.side=DoubleSide;hull.push(o);}});
assert.equal(hull.length,1,'one real flagship mesh');
// The ventral bay the door covers, measured from the Meshy geometry: the open
// shaft is ~24 x 38 m around z +8, the glowing frame ~47 x 59 around z +10.
// The 48 x 60 door centred on the frame covers the shaft with margin.
assert.ok(BAY_DOOR.width/2>12+6&&BAY_DOOR.length/2>19+6,'door covers the measured shaft with margin');
assert.ok(Math.abs(BAY_DOOR.centerZ-10)<1,'door centred on the measured frame');
// Door beats (Round 36): shut at approach start, fully open before the
// fighter crosses the mouth plane (~t 12.7), still open at close start,
// and sealed shut again before the scene ends — no platform, the doors
// close the whole hole behind the scout.
assert.equal(bayDoorOpen(0),0);assert.equal(bayDoorOpen(6),0);assert.equal(bayDoorOpen(10),1);assert.equal(bayDoorOpen(BAY_DOOR.closeStart),1);assert.equal(bayDoorOpen(BAY_DOOR.closeEnd),0);assert.equal(bayDoorOpen(LANDING_DURATION),0);
const doorWorldY=BAY_DOOR.y*BEHEMOTH_SCALE;
// The fighter is fully above the door plane before the doors start closing:
// at closeStart her centre is metres past the plane (half height < 1.1).
assert.ok(landingPose(BAY_DOOR.closeStart).fighter.y-1.1>doorWorldY,'fighter through the mouth before the doors close');
frameCheck(hull,'behemoth');
// Corridor-filtered hull: only triangles near the swept approach corridor can
// intersect it, so the sweep raycasts a small filtered mesh instead of all
// 830,530 triangles per ray. The geometry is quantized (positions are int16
// under a node scale), so vertices are tested in WORLD space after the
// runtime transform, and the filtered mesh is built in world coords.
const corridor=new Box3(new Vector3(-5,-20,-96),new Vector3(5,-2,-22));
const filtered=new BufferGeometry();const positions=[];
for(const mesh of hull){
  const pos=mesh.geometry.getAttribute('position'),idx=mesh.geometry.index;
  const tri=(a,b,c)=>{const pa=new Vector3().fromBufferAttribute(pos,a).applyMatrix4(mesh.matrixWorld),pb=new Vector3().fromBufferAttribute(pos,b).applyMatrix4(mesh.matrixWorld),pc=new Vector3().fromBufferAttribute(pos,c).applyMatrix4(mesh.matrixWorld);
    if(corridor.containsPoint(pa)||corridor.containsPoint(pb)||corridor.containsPoint(pc)){positions.push(pa.x,pa.y,pa.z,pb.x,pb.y,pb.z,pc.x,pc.y,pc.z);}};
  if(idx)for(let i=0;i<idx.count;i+=3)tri(idx.getX(i),idx.getX(i+1),idx.getX(i+2));
  else for(let i=0;i<pos.count;i+=3)tri(i,i+1,i+2);
}
filtered.setAttribute('position',new BufferAttribute(new Float32Array(positions),3));
const filteredMesh=new Mesh(filtered,new MeshBasicMaterial());filteredMesh.updateMatrixWorld(true);
assert.ok(positions.length/9>1000,`corridor hull must hold the bay and keel: ${positions.length/9} triangles`);
console.log(`  corridor hull: ${positions.length/9} triangles of 830530`);
// Legacy fallback: the stand-in the cutscene falls back to if the Behemoth
// fails to load. It was built for the pose, so it flies as-is; the framing
// and the sweep are proved for it here too.
const fallback=(await parse('regulatory_warship_open')).scene;fallback.updateMatrixWorld(true);
const fallbackBox=new Box3().setFromObject(fallback),fallbackSize=fallbackBox.getSize(new Vector3());
assert.ok(fallbackSize.x>75&&fallbackSize.x<85&&fallbackSize.y>20&&fallbackSize.y<30&&fallbackSize.z>115&&fallbackSize.z<125,`stand-in envelope ${fallbackSize.toArray()}`);
const fallbackHull=[];fallback.traverse(o=>{if(o.isMesh){o.material.side=DoubleSide;fallbackHull.push(o);}});
frameCheck(fallbackHull,'stand-in');
const LANDING_FIGHTERS={player:landingFighterModel('player'),xrpl_striker:landingFighterModel('xrpl_striker'),ledger_warden:landingFighterModel('ledger_warden')};
for(const [key,id] of Object.entries(LANDING_FIGHTERS)){
  const fighter=(await parse(id)).scene;fighter.updateMatrixWorld(true);
  const box=new Box3().setFromObject(fighter),size=box.getSize(new Vector3());
  assert.ok(size.x<7.2&&size.z<9&&size.y<2.1,`${id} fits the measured lift: ${size.toArray()}`);
  assert.ok(Math.abs(box.min.y+PARKED_HEIGHT)<.03,`${id} parked landing feet meet the deck: ${box.min.y}`);
  // The closed door is a slab at doorWorldY; the fighter flies under it at
  // y -18 until the lift, so the approach leg clears it by metres.
  assert.ok(-18+size.y<doorWorldY-1,`${id} approach clears the closed bay door`);
  if(id==='fighter_neon_starblade'){
    // No sockets on the Meshy scout: nose +Z and the green X / blue canopy
    // are the readable marks, and the bounds above are the fit proof.
    assert.ok(box.max.z>4&&box.min.z<-4,'starblade nose +Z, 8.8 m long');
  }else{
    for(const name of ['Fighter_Origin','Canopy_Hinge','Pilot_Seat','Pilot_Exit','Engine_L','Engine_R','Muzzle_L','Muzzle_R'])assert.ok(fighter.getObjectByName(name),`${id} ${name}`);
    const exit=fighter.getObjectByName('Pilot_Exit').getWorldPosition(new Vector3());
    assert.ok(exit.x>1.5&&exit.z>2&&Math.abs(exit.y+PARKED_HEIGHT)<.03,'pilot exits in front of the wings on the floor');
    const hinge=fighter.getObjectByName('Canopy_Hinge');const canopy=hinge.children.find(c=>c.isMesh);assert.ok(canopy,'actual opening canopy geometry');
    const before=new Box3().setFromObject(canopy).getCenter(new Vector3());hinge.rotation.x=-1.15;fighter.updateMatrixWorld(true);
    assert.ok(new Box3().setFromObject(canopy).getCenter(new Vector3()).y>before.y+.3,'canopy opens upward');
  }
  sweepCheck(box,size,[filteredMesh],`${id} vs behemoth`);
  sweepCheck(box,size,fallbackHull,`${id} vs stand-in`);
}
assert.equal(landingPose(LANDING_DURATION).stage,'docked');
const data=new Map();let fail=false;const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');data.set(k,v);}};
let save=new CampaignSave(storage,'test:landing');save.update(d=>{d.fighterShipKey='ledger_warden';d.credits=200;});
const before=save.snapshot;fail=true;assert.equal(dockFighter(save).ok,false);assert.deepEqual(save.snapshot,before);
fail=false;assert.ok(dockFighter(save).ok);assert.equal(save.snapshot.warshipOwned,false);assert.equal(save.snapshot.credits,200);assert.equal(save.snapshot.fighterShipKey,'ledger_warden');
const revision=save.snapshot.revision;assert.ok(dockFighter(save).ok);assert.equal(save.snapshot.revision,revision,'repeat docking has no duplicate write or reward');
save=new CampaignSave(storage,'test:landing');assert.ok(save.snapshot.quests.includes('boarding.landed'));assert.equal(save.snapshot.location.checkpoint,'boarding.hangar');
assert.ok(!data.has('coded-xrp-definitive-v1:campaign'));
console.log(`landing: OK — Behemoth + Starblade cutscene, stand-in fallback proved, ${samples} swept hull-clearance samples, bay door beats, atomic docking failure/retry/reload and isolated save.`);
