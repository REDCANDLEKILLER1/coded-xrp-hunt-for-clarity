// Stage checks: Earth entry/descent visuals, downed wingman landing mid-descent, strafe-kill blast crop.
import { open14 } from '../pw/common14.mjs'; import { HOOKS18 } from './hooks18.mjs'; import fs from 'fs';
const OUT = '/workspace/pw18/out18-stage'; fs.mkdirSync(OUT, { recursive: true });
const { browser, page, consoleMsgs } = await open14({ w: 1280, h: 800, url: 'http://127.0.0.1:5181/' });
await page.waitForTimeout(3000); await page.getByText('BEGIN DEFENSE').click(); await page.waitForTimeout(1500);
await page.evaluate(() => { window.__log = { events: [], hits: [] }; window.__ev = () => {}; });
await page.evaluate(HOOKS18);
const skip = async (n = 200) => { for (let i = 0; i < n; i++) { await page.waitForTimeout(150); for (const nm of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name: nm, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => {}); } if (await page.evaluate(() => window.__game.launchClock === 0 && window.__game.mode === 'play' && !window.__game.talkScene)) break; if (await page.evaluate(() => !!window.__game.talkScene)) await page.evaluate(() => window.__game.advanceTalkScene()); } };
await page.evaluate(() => { const g = window.__game; const tick = () => { g.playerHitClock = Math.max(g.playerHitClock, 0.5); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
const res = {};
async function toEntry(tag, killWingman) {
  await page.evaluate((act) => { const g = window.__game; g.deployFromMap('ledger_prime', 'EARTH', { planetKey: 'ledger_prime', missionKey: 'earth_ledger_prime', checkpointKey: 'x', checkpointLabel: 'T', resumeActKey: act, shipKey: g.selectedShipKey, weaponTier: 1, bombs: 3, score: 0, savedAt: Date.now(), xpLevel: 1, barrels: 0 }); }, 'regulatory_behemoth');
  await skip();
  await page.waitForFunction(() => window.__game.wingman, null, { timeout: 40000 }).catch(() => {});
  await page.waitForTimeout(3000);
  await page.evaluate(() => { const g = window.__game; if (g.talkScene) g.talkScene = null; g.drones = []; g.hostileShots = []; g.boss = null; g.beginEarthEntry(); });
  if (killWingman) await page.evaluate(() => { const g = window.__game; if (g.wingman) { g.wingman = null; g.wingmanDown = true; g.wingmanReinforceClock = 25; window.__killedAt = window.__V.now(); } });
  const t0 = Date.now();
  for (const at of [1500, 3500, 5500]) { await page.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await page.screenshot({ path: `${OUT}/r18-${tag}-entry-${at}.png` }); }
  await page.waitForFunction(() => window.__game.cloudDescent !== null, null, { timeout: 20000 }).catch(() => {});
  const t1 = Date.now();
  for (const at of [3000, 15000, 30000, 38000]) { await page.waitForTimeout(Math.max(0, at - (Date.now() - t1))); await page.screenshot({ path: `${OUT}/r18-${tag}-descent-${at / 1000}s.png` }); }
  await page.waitForTimeout(6000);
  return await page.evaluate(() => ({ wm: window.__r18.wmEvents.slice(-8), killedAt: window.__killedAt ?? null, descent: window.__r18.descent.slice(-42), draws: window.__r18.draws, phaseLog: window.__r18.phaseLog.slice(-6) }));
}
res.normal = await toEntry('normal', false);
res.downed = await toEntry('downed', true);
// strafe-kill blast: line up drones, force a charged meter
await page.evaluate(() => { const g = window.__game; g.drones = []; g.hostileShots = []; });
const mk = () => page.evaluate(() => { const g = window.__game; const mk = (x, y) => ({ x, y, w: 15, h: 24, vx: 0, vy: 0, hp: 3, enemyKey: 'regulator_drone', age: 0, anchorX: x, phase: 0, direction: 1, fireClock: 99, stance: 'holding', stationX: x, stationY: y, stanceClock: 0, patience: 99, dodgeCooldown: 0, atRest: true, escort: false }); for (let i = 0; i < 6; i++) g.drones.push(mk(g.w / 2 - 250 + i * 100, 220 + (i % 2) * 60)); if (g.wingman) { g.wingman.strafeCooldown = 0; g.wingman.strafeMeter = 1; g.wingman.body.hp = g.wingman.maxHp; } });
await page.waitForFunction(() => window.__game.wingman, null, { timeout: 40000 }).catch(() => {});
await mk();
let blastShots = 0; const origRings = await page.evaluate(() => window.__game.rings.length);
for (let i = 0; i < 60 && blastShots < 3; i++) { await page.waitForTimeout(80); const s = await page.evaluate(() => { const g = window.__game; return { m: g.wingman?.mode, rings: g.rings.length, big: g.rings.filter(r => r.life > 0.5).map(r => [Math.round(r.x), Math.round(r.y)]) }; }); if (s.m === 'strafe' && s.rings > 0) { blastShots++; await page.screenshot({ path: `${OUT}/r18-strafe-blast-${blastShots}.png` }); } }
res.blastShots = blastShots;
res.console = consoleMsgs.filter(m => !['log', 'debug', 'info'].includes(m.type)).map(m => m.type + ':' + m.text.slice(0, 160));
fs.writeFileSync(`${OUT}/stage-log.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ normalWm: res.normal.wm, downedWm: res.downed.wm, killedAt: res.downed.killedAt, draws: res.downed.draws, blastShots, console: res.console }));
await browser.close();
