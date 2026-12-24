import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';

/**
 * Single heavy district residency, enforced at the routing level.
 *
 * A warship district GLB is the largest thing the phone holds. SceneController loads
 * the arriving scene before releasing the departing one, so any route that asks for
 * two district models inside one change() puts both on the device at once - which the
 * live-byte budget in validate-boarding-architecture.mjs does not cover, because that
 * sum assumes exactly one resident district.
 *
 * This drives the real MeshRuntime routes with the model loader stubbed, so every GLB
 * a route actually requests is recorded without needing a GPU. The scene constructors
 * cannot run headlessly, but they do not need to: the loads happen inside prepare()
 * before construction, which is the whole residency question.
 */

const DISTRICT_REGISTRY = 'src/game/definitive/warship-districts.json';
const DISTRICT_SCENE_TAG = 'warship_district';
/** Used only when neither the registry nor a manifest tag exists yet on this branch. */
const DEFAULT_DISTRICTS = ['boarding_deck'];

function registeredDistricts() {
  if (existsSync(DISTRICT_REGISTRY)) {
    const models = JSON.parse(readFileSync(DISTRICT_REGISTRY, 'utf8')).map(district => district.model);
    return { models, source: DISTRICT_REGISTRY };
  }
  const catalog = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8'));
  const tagged = Object.entries(catalog.models).filter(([, entry]) => entry.scenes?.includes(DISTRICT_SCENE_TAG)).map(([id]) => id);
  if (tagged.length) return { models: tagged, source: `manifest ${DISTRICT_SCENE_TAG} tags` };
  return { models: DEFAULT_DISTRICTS, source: 'branch default (no registry or manifest tag on this branch yet)' };
}

/** Records every model id the real routing code asks for, per change() call. */
const recordLoads = {
  name: 'record-model-loads',
  setup(builder) {
    builder.onResolve({ filter: /ModelAssets$/ }, () => ({ path: 'virtual:model-loads', namespace: 'record' }));
    builder.onLoad({ filter: /.*/, namespace: 'record' }, () => ({
      loader: 'js',
      contents: `
        export const REQUESTS=[];
        const stand=id=>{REQUESTS.push(id);return {id,scene:{name:id},animations:[{name:'Walk'},{name:'Run'}],getObjectByName:()=>({})};};
        export async function loadModel(id){return stand(id);}
        export async function loadModels(ids){return ids.map(stand);}
        export function disposeObject(){}
      `,
    }));
  },
};

const bundled = await build({
  entryPoints: ['src/game/definitive/MeshRuntime.ts'],
  bundle: true, write: false, format: 'esm', logLevel: 'silent',
  loader: { '.css': 'empty' }, plugins: [recordLoads],
});
const runtime = await import(`data:text/javascript;base64,${Buffer.from(
  bundled.outputFiles[0].text.replace(/export\s*\{/, 'export {\n  REQUESTS,')).toString('base64')}`);

const stubElement = () => ({
  dataset: {}, hidden: true, textContent: '', className: '', style: {},
  appendChild() {}, append() {}, replaceChildren() {}, addEventListener() {}, removeEventListener() {},
  querySelector: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }),
});
globalThis.document = { createElement: stubElement, body: stubElement() };
globalThis.window = { addEventListener() {}, removeEventListener() {}, devicePixelRatio: 3, innerWidth: 390, innerHeight: 844 };
globalThis.localStorage = { getItem: () => null, setItem() {} };

const { CampaignSave } = await import(`data:text/javascript;base64,${Buffer.from((await build({
  entryPoints: ['src/game/definitive/CampaignSave.ts'], bundle: true, write: false, format: 'esm', logLevel: 'silent',
})).outputFiles[0].text).toString('base64')}`);

// Three.js complains to the console when a stub stands in for an Object3D during the
// failed headless construction. The loads are already recorded by then; keep the
// validator's own output readable.
const consoleError = console.error, consoleWarn = console.warn;
const quiet = () => { console.error = () => {}; console.warn = () => {}; };
const loud = () => { console.error = consoleError; console.warn = consoleWarn; };

/** One recorded change(): the models the route asked for before the scene was built. */
const handoffs = [];
const host = {
  root: stubElement(), hud: stubElement(), status: stubElement(), controls: stubElement(), qualityButton: stubElement(),
  renderer: { domElement: stubElement(), setSize() {}, setPixelRatio() {}, render() {}, dispose() {}, shadowMap: {} },
  environment: { texture: {} }, quality: 'full',
  resize() {}, startLoop() {}, applyQuality() {}, hide() {},
  controller: {
    lastError: null, loading: false, frame() {}, clear() {}, saveBeforeLeave: () => true,
    async change(prepare) {
      const before = runtime.REQUESTS.length;
      // The scene constructors need a real WebGL context; the loads we care about have
      // already happened by the time they fail.
      quiet();
      try { await prepare(new AbortController().signal); } catch { /* headless scene construction */ }
      finally { loud(); }
      handoffs.push(runtime.REQUESTS.slice(before));
      return true;
    },
  },
};
for (const name of Object.getOwnPropertyNames(runtime.MeshRuntime.prototype)) {
  if (name !== 'constructor' && typeof runtime.MeshRuntime.prototype[name] === 'function' && !(name in host)) {
    host[name] = runtime.MeshRuntime.prototype[name].bind(host);
  }
}

const ROUTES = ['showLanding', 'showBoarding', 'showDistrictConnector', 'showCivic', 'showSpace', 'showBullionReach', 'showFogMoon', 'showMars', 'showExcavation', 'preloadDeck01', 'showHangar', 'showDeckRoom'];
const observed = [];
for (const route of ROUTES) {
  const stored = new Map();
  const save = new CampaignSave({ getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) }, `routing:${route}`);
  if (route !== 'showLanding') save.update(draft => { draft.warshipOwned = true; });
  handoffs.length = 0;
  const args = route === 'showDistrictConnector' ? ['civic'] : route === 'showDeckRoom' ? ['checkpoint', 'S'] : [];
  const requestsBefore = runtime.REQUESTS.length;
  try { await runtime.MeshRuntime.prototype[route].call(host, save, ...args); } catch { /* a route that cannot finish headlessly still recorded its loads */ }
  // Residency accounting uses every model the route requested, not
  // only those inside a change() handoff: preloadDeck01 loads outside
  // change() by design (background, 2026-12-21) and must not hide
  // from the payload ceiling.
  observed.push({ route, handoffs: handoffs.map(models => [...models]), requests: runtime.REQUESTS.slice(requestsBefore) });
}

assert.ok(observed.some(entry => entry.handoffs.some(models => models.length)),
  'the routing drive recorded no model requests at all, so it is not exercising MeshRuntime');

const { models: districts, source } = registeredDistricts();
assert.ok(districts.length, 'no warship district models could be resolved from registry, manifest or default');

/** The rule: one change() may bring at most one heavy district onto the device. */
const overloaded = (districtModels, entries) => entries.flatMap(entry =>
  entry.handoffs
    .map(models => models.filter(model => districtModels.includes(model)))
    .filter(resident => resident.length > 1)
    .map(resident => `${entry.route} requests ${resident.join(' + ')} in one handoff`));

assert.deepEqual(overloaded(districts, observed), [],
  'no route may bring two warship districts onto the device in a single handoff');

/**
 * Per-handoff counting is insufficient on its own: a connector that quietly starts
 * loading a district while Boarding is still resident still requests only one model.
 * Read the production callbacks and reject every direct edge between two routes that
 * load districts. Self-edges are recovery retries after a failed load and retain the
 * previous safe scene, so they are deliberately excluded.
 */
const meshRuntimeSource=readFileSync('src/game/definitive/MeshRuntime.ts','utf8');
const methodBodies=new Map();let current=null;
for(const line of meshRuntimeSource.split(/\r?\n/)){
  const start=line.match(/^  async ((?:show[A-Z]|preloadDeck)\w*)\s*\(/);
  if(start){current=start[1];methodBodies.set(current,line+'\n');continue;}
  if(current){
    if(/^  (?:async \w+|hide\s*\(|dispose\s*\(|private )/.test(line)){current=null;continue;}
    methodBodies.set(current,methodBodies.get(current)+line+'\n');
  }
}
for(const route of ROUTES)assert.ok(methodBodies.has(route),`driven route ${route} was not parsed out of MeshRuntime, so its transition edges are invisible to the graph guard`);
const edges=[];
for(const [from,body] of methodBodies){
  for(const match of body.matchAll(/this\.(show[A-Z]\w*)\s*\(/g))if(match[1]!==from&&!edges.some(edge=>edge.from===from&&edge.to===match[1]))edges.push({from,to:match[1]});
}
assert.ok(edges.length,'no MeshRuntime transition edges were extracted; the graph guard is not exercising production routing');
for(const edge of edges)assert.ok(ROUTES.includes(edge.from)&&ROUTES.includes(edge.to),`route graph edge ${edge.from} -> ${edge.to} must be enrolled in the driven route list`);
const unsafeEdges=(entries,routeEdges)=>{
  const counts=new Map(entries.map(entry=>[entry.route,new Set(entry.handoffs.flat().filter(model=>districts.includes(model))).size]));
  return routeEdges.filter(edge=>(counts.get(edge.from)??0)>0&&(counts.get(edge.to)??0)>0);
};
assert.deepEqual(unsafeEdges(observed,edges),[],'a district-loading route may only reach another district through a zero-district connector');

/**
 * Negative control. The registry currently holds one district on this branch, so the
 * assertion above could pass simply because a second district does not exist yet.
 * Re-resolve the same recorded requests against a registry fixture that additionally
 * registers a model showBoarding really loads, and require the rule to fail. This
 * mutates the district fixture, never the assertion.
 */
const boarding = observed.find(entry => entry.route === 'showBoarding');
const alsoLoaded = boarding?.handoffs.flat().find(model => !districts.includes(model));
assert.ok(alsoLoaded, 'showBoarding must load something beyond the district for the negative control');
assert.ok(overloaded([...districts, alsoLoaded], observed).length,
  `the rule must fail when a second district is registered (fixture: ${alsoLoaded})`);

// Negative controls mutate the route graph and route request fixtures, never the
// assertion: both regressions must become unsafe consecutive handoffs.
const civicDistrict=districts.find(model=>model!=='boarding_deck');
assert.ok(civicDistrict,'the consecutive-handoff controls require a registered Civic district');
const connectorPreload=observed.map(entry=>entry.route==='showDistrictConnector'?{...entry,handoffs:[[civicDistrict]]}:entry);
assert.ok(unsafeEdges(connectorPreload,edges).some(edge=>edge.from==='showBoarding'&&edge.to==='showDistrictConnector'),'preloading Civic in the connector must be rejected while Boarding is resident');
assert.ok(unsafeEdges(observed,[...edges,{from:'showBoarding',to:'showCivic'}]).some(edge=>edge.from==='showBoarding'&&edge.to==='showCivic'),'a direct Boarding to Civic route must be rejected');

/**
 * Resident encoded payload, per route, derived from what each route actually loads.
 *
 * What this measures: the sum of *encoded payload bytes* of the distinct model files
 * a route requests -- what the device downloads and decodes. It is NOT a measurement
 * of GPU or system memory, and it does NOT establish the transition peak: an uploaded
 * GLB costs a different, larger amount as vertex buffers and decompressed textures,
 * and two scenes briefly overlapping during a handoff is a separate question the
 * connector rule above governs. No claim here depends on either.
 *
 * Why it exists: validate-boarding-architecture computes its live-byte sum from a
 * fixed list -- ['xrpman','mr_zamn',district.model] plus the largest fighter. That list
 * is not derived from anything, so a model added to a route's load call does not move
 * the number, and the check stays green while the resident set grows. It also runs only
 * for registered districts, leaving every non-district route unbudgeted. Measured, the
 * two heaviest routes in the game were the unguarded ones.
 *
 * THRESHOLD PROVENANCE -- read this before trusting a pass.
 * `maxLiveBytes` is declared per district in warship-districts.json and was written as a
 * district budget. Applying it to every driven route is a NEW POLICY introduced by this
 * guard, not an existing rule that was being skipped. It is adopted because it is the
 * only declared payload ceiling in the repository and every current route already sits
 * under it, so it costs nothing today and catches growth tomorrow. If a route ever needs
 * a different ceiling, raise it deliberately here rather than discovering it at bake time.
 */
const catalog = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8'));
const RENDERER_ALLOWANCE = 900_000;   // counted separately from asset bytes, as in validate-boarding-architecture
const registryEntries = JSON.parse(readFileSync(DISTRICT_REGISTRY, 'utf8'));
const residentCeiling = Math.min(...registryEntries.map(entry => entry.maxLiveBytes));
// Round 29 (2026-12-04), a deliberate raise per this guard's own
// doctrine: the directed Nov-08 Sentinel body swap (3,920,284 for
// the legacy hero's 3,066,484) plus round 28's parked fleet pushed
// showBoarding's measured resident total to 13,225,656 — over the
// boarding district's original 12 MiB budget. The boarding entry in
// warship-districts.json now declares 13,500,000, and a route that
// carries a district is judged against THAT district's declared
// budget; routes carrying no district keep the strictest budget.
const districtCeilingByModel = new Map(registryEntries.map(entry => [entry.model, entry.maxLiveBytes]));
// Deck 01 enrollment (2026-12-20), a deliberate raise per this guard's doctrine.
// The hangar and the Deck 01 rooms are Michael's Meshy movie sets: one room is
// resident at a time (the fade-to-black swap releases the departing room), but
// each set is far heavier than a boarding district. Measured encoded payload:
// showHangar 34,089,328 (hangar_room + Starblade + hero), showDeckRoom with the
// heaviest room (checkpoint) 29,400,016 (room + hero); ceilings below add the
// renderer allowance and a small margin. The hangar<->checkpoint handoff
// briefly holds both sets (~63.5 MB encoded) while the veil is black -- the
// same load-then-release pattern as every route here, at movie-set scale.
// A lighter runtime cut of the rooms is the owner's call, not a silent edit.
//
// Whole-level residency (2026-12-21), the owner's explicit directive
// after his phone test: "load the whole ship especially the first
// level... the waiting between the rooms is irritating so it needs to
// be pre-loaded where you walk in it's already loaded. Even if it
// takes a little longer at the very beginning." preloadDeck01 loads
// all nine Deck 01 rooms (211,372,788 encoded bytes) into a session
// cache after the hangar is up; scenes borrow them, transitions pay
// only the fade. This deliberately supersedes single-room residency
// FOR DECK 01 ONLY -- districts above keep their rule. Total encoded
// residency with hangar set + hero is ~249 MB; decoded memory is
// several times that, which is the owner's accepted trade on his
// device, with a low-memory opt-out in the loader. Ceiling below is
// the measured room total plus the renderer allowance and margin.
// Connected hangar+Checkpoint (2026-12-21, Michael's order: "open the
// big bay doors... connect at least those two rooms"): showHangar now
// also holds the Checkpoint annex (25,479,732) beside the hangar set
// with its cut bay-door panels (hangar_connected 26,154,900 replaces
// hangar_room). Full resident set 60,599,928 encoded; the Checkpoint
// is shared with preloadDeck01, so whichever route loads first is
// where its request is counted -- ceilings cover full residency both
// ways.
// Connected Deck 01 (2026-12-22, Michael: "make all the rooms
// interconnect... give all the rooms doors that open"): showHangar
// now holds the hangar set + hero + all eight placed Deck 01 rooms
// (connected cuts with animated door panels) in one scene, visibility
// culled to zone + opening-door neighbour. showDeckRoom aliases it.
// Measured encoded residency 229,360,352 -- inside the ~249 MB the
// owner already accepted on 2026-12-21 (the unplaced Lobby dropped
// out of preload until the Ledger model exists, offsetting the
// connected cuts). Ceilings are measured totals + renderer allowance
// + small margin.
const ROUTE_CEILINGS = new Map([['showHangar', 234_000_000], ['showDeckRoom', 234_000_000], ['preloadDeck01', 200_500_000]]);
assert.ok(Number.isFinite(residentCeiling) && residentCeiling > 0, 'no resident payload ceiling could be resolved from the district registry');

/** Distinct model ids a route requests. Instances and repeat requests are the same file. */
const uniqueModels = entry => [...new Set(entry.requests ?? entry.handoffs.flat())];
const residency = observed.map(entry => {
  const models = uniqueModels(entry);
  for (const id of models) {
    assert.ok(catalog.models[id],
      `${entry.route} loads ${id}, which has no manifest entry, so it would cost nothing in this accounting`);
  }
  for(const id of models)assert.ok(Number.isSafeInteger(catalog.models[id].bytes)&&catalog.models[id].bytes>0,`${id} needs a positive encoded byte count`);
  const assetBytes = models.reduce((sum, id) => sum + catalog.models[id].bytes, 0);
  const ceiling = Math.max(residentCeiling, ROUTE_CEILINGS.get(entry.route) ?? 0, ...models.filter(id => districtCeilingByModel.has(id)).map(id => districtCeilingByModel.get(id)));
  return { route: entry.route, models, assetBytes, total: assetBytes + RENDERER_ALLOWANCE, ceiling };
});

const over = residency.filter(row => row.total > row.ceiling);
assert.deepEqual(over.map(row => `${row.route} holds ${row.total} encoded bytes of ${row.ceiling}`), [],
  'every driven route must keep its distinct loaded models plus the renderer allowance inside the resident payload ceiling');

// Growth must be visible: a route that gains a model gains its bytes here, automatically.
assert.ok(residency.some(row => row.models.length >= 5),
  'no route loads enough models for this accounting to be exercising anything');
// A duplicated actual request must leave the counted set unchanged.
const sample=observed.find(entry=>entry.requests.length>0);
assert.ok(sample);
assert.deepEqual(uniqueModels({...sample,requests:[...sample.requests,sample.requests[0]]}),uniqueModels(sample),'repeated asset request is counted once');

const tightest = residency.reduce((a, b) => (a.total >= b.total ? a : b));

const report = observed.map(entry => {
  const resident = entry.handoffs.flat().filter(model => districts.includes(model));
  return `${entry.route} ${resident.length}${resident.length ? ` [${resident.join(', ')}]` : ''}`;
}).join('; ');
console.log(`district-routing: OK — ${ROUTES.length} real MeshRuntime routes driven, ${edges.length} production transition edges checked, districts from ${source}: ${districts.join(', ')}; districts per route: ${report}; handoff and consecutive-route negative controls fire; resident encoded payload accounted for ${residency.length} routes, heaviest ${tightest.route} at ${tightest.total} of ${tightest.ceiling} bytes (encoded payload only, not GPU memory).`);
