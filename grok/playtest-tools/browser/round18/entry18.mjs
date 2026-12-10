import { open14 } from '../pw/common14.mjs'; import fs from 'fs';
const OUT = '/workspace/pw18/out18-stage'; fs.mkdirSync(OUT, { recursive: true });
const { browser, page } = await open14({ w: 1280, h: 800, url: 'http://127.0.0.1:5181/' });
await page.waitForTimeout(3000); await page.getByText('BEGIN DEFENSE').click();
const res = {};
for (let i = 0; i < 400; i++) { await page.waitForTimeout(150); for (const nm of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name: nm, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => {}); } const s = await page.evaluate(() => { const g = window.__game; g.playerHitClock = 9; if (g.talkScene) g.advanceTalkScene(); return !!g.wingman && g.launchClock === 0 && !g.talkScene; }); if (s) break; }
await page.waitForTimeout(2000);
await page.evaluate(() => { const g = window.__game; g.drones = []; g.hostileShots = []; g.wingman.body.hp = g.wingman.maxHp; g.wingman.mode = 'formation'; g.beginEarthEntry(); });
const t0 = Date.now(); const pos = [];
for (const at of [1000, 2500, 4000, 5500]) { await page.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await page.screenshot({ path: `${OUT}/r18-earth-entry-${at}ms.png` }); pos.push(await page.evaluate(() => { const g = window.__game; return { entry: !!g.earthEntry, wm: g.wingman?.mode, wx: Math.round(g.wingman?.body.x), wy: Math.round(g.wingman?.body.y), px: Math.round(g.player.x), py: Math.round(g.player.y) }; })); }
await page.waitForFunction(() => window.__game.cloudDescent !== null && window.__game.cloudDescent > 3, null, { timeout: 20000 }).catch(() => {});
await page.screenshot({ path: `${OUT}/r18-cloud-descent-3s.png` }); pos.push(await page.evaluate(() => { const g = window.__game; return { d: g.cloudDescent, wm: g.wingman?.mode, wx: Math.round(g.wingman?.body.x), wy: Math.round(g.wingman?.body.y) }; }));
res.pos = pos;
// strafe blast
const mk = () => page.evaluate(() => { const g = window.__game; const mk = (x, y) => ({ x, y, w: 15, h: 24, vx: 0, vy: 0, hp: 2, enemyKey: 'regulator_drone', age: 0, anchorX: x, phase: 0, direction: 1, fireClock: 99, stance: 'holding', stationX: x, stationY: y, stanceClock: 0, patience: 99, dodgeCooldown: 0, atRest: true, escort: false }); for (let i = 0; i < 8; i++) g.drones.push(mk(g.w / 2 - 350 + i * 100, 200 + (i % 2) * 70)); if (g.wingman) { g.wingman.strafeCooldown = 0; g.wingman.strafeMeter = 1; g.wingman.body.hp = g.wingman.maxHp; g.wingman.mode = 'formation'; } });
await page.waitForTimeout(9000);
await mk(); let n = 0;
for (let i = 0; i < 80 && n < 4; i++) { await page.waitForTimeout(60); const s = await page.evaluate(() => { const g = window.__game; return { m: g.wingman?.mode, big: g.rings.filter(r => r.life > 0.45).length, rings: g.rings.length }; }); if (s.m === 'strafe' && s.rings >= 2) { n++; await page.screenshot({ path: `${OUT}/r18-strafe-blast-${n}.png` }); } }
res.blast = n;
fs.writeFileSync(`${OUT}/entry-log.json`, JSON.stringify(res, null, 1)); console.log(JSON.stringify(res));
await browser.close();
