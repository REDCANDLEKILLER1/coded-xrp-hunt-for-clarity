import { build } from 'esbuild';
const root='/workspace/coded-xrp-hunt-for-clarity/';
const load = async (entry) => { const b = await build({ entryPoints: [entry], bundle: true, format: 'esm', write: false, logLevel: 'silent' }); return import(`data:text/javascript;base64,${Buffer.from(b.outputFiles[0].text).toString('base64')}`); };
const store=new Map(); globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>void store.set(k,String(v)),removeItem:k=>void store.delete(k)};
const { ENEMIES } = await load('src/game/content/registry.ts');
const { buildShipBook, createDirector, directorDecide } = await load('src/game/core/RckDirector.ts');
const { availableEnemyKeys } = await load('src/game/content/WaveDirector.ts');
const book = buildShipBook(ENEMIES);
console.log('SHIP BOOK');
for (const [k,s] of Object.entries(book)) console.log(k, JSON.stringify({hull:s.hull,flight:s.flight,hp:s.hp,speed:s.speed,fireRate:s.fireRate,doctrine:s.doctrine,minWave:s.minWave,threat:+s.threat.toFixed(2)}), 'spawnWeight', ENEMIES[k].spawnWeight, 'spawnRate', ENEMIES[k].spawnRate);
const SLOTS={light:1,medium:2,heavy:4};
globalThis.SLOTS=SLOTS;
function run(label, wave, hullFn, wingman, kills, n=40, room=()=>10){
  const st=createDirector(); const avail=availableEnemyKeys(ENEMIES,wave);
  const cost=k=>{const h=book[k].hull; let c=SLOTS[h]; if(h==='heavy') c+=2*SLOTS[book[avail.find(x=>book[x].hull==='light')].hull]; return c;};
  const seq=[]; const says=[]; let cadences=[];
  for(let i=0;i<n;i++){
    const d=directorDecide(st,book,{wave,playerHull:hullFn(i),killsThisWave:kills(i),escapedThisWave:0,wingmanAlive:wingman(i),fieldCount:5},room(i),cost,avail);
    seq.push(`${d.key?.slice(0,4)}/${d.strategy[0]}`); cadences.push(d.cadence); if(d.say) says.push(`#${i} [${d.strategy}] ${d.say}`);
  }
  const counts={}; seq.forEach(s=>{const k=s.split('/')[0]; counts[k]=(counts[k]||0)+1});
  console.log('\n==',label,'wave',wave,'avail',avail.join(','));
  console.log(seq.join(' ')); console.log('counts',JSON.stringify(counts),'avg cadence',(cadences.reduce((a,b)=>a+b,0)/n).toFixed(2));
  console.log('taunts:',says.length?'\n  '+says.join('\n  '):'none');
}
for (const w of [1,2,3,4,6,10]) {
 console.log('\n##### WAVE',w,'avail',availableEnemyKeys(ENEMIES,w).join(','));
 run('cruising hp1.0 kills8 wingman alive',w,()=>1,()=>true,()=>8);
 run('mid hp0.6 kills3 wingman alive',w,()=>0.6,()=>true,()=>3);
 run('hurt hp0.2 wingman alive',w,()=>0.2,()=>true,()=>3);
 run('cruising hp1.0 kills8 WINGMAN DEAD',w,()=>1,()=>false,()=>8);
 run('hurt hp0.2 WINGMAN DEAD',w,()=>0.2,()=>false,()=>3);
}
